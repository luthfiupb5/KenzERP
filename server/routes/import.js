const router = require('express').Router();
const multer = require('multer');
const XLSX = require('xlsx');
const bcrypt = require('bcryptjs');
const { pool, generateAccountNumber } = require('../db');
const authMiddleware = require('../middleware/auth');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.originalname.match(/\.(xlsx|xls)$/i)) cb(null, true);
    else cb(new Error('Only .xlsx / .xls files are allowed'));
  },
});

// ── Utilities ─────────────────────────────────────────────────────────────────

function normalise(val) {
  return val === undefined || val === null ? '' : String(val).trim();
}

/**
 * Fuzzy-match a name from a pivot sheet against the memberNameSet.
 * Returns the canonical (Members-sheet) name if found, or null.
 * Matches if either name starts with the other (handles suffixes like "M", "U P").
 */
function resolveMemberName(rawName, memberNameSet) {
  const lower = rawName.toLowerCase();
  // Exact match first
  if (memberNameSet.has(lower)) return rawName;
  // Try prefix match: raw starts with a known member name, or vice-versa
  for (const knownName of memberNameSet) {
    if (lower.startsWith(knownName) || knownName.startsWith(lower)) {
      // Return the canonical casing from the set (we stored lowercase, so
      // we need to recover it from members array — but here we just return
      // the rawName; the confirm step uses lowercase map anyway)
      return rawName;
    }
  }
  return null;
}

function parseDate(raw) {
  if (!raw) return null;
  if (typeof raw === 'number') {
    const d = XLSX.SSF.parse_date_code(raw);
    if (d) return `${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;
  }
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`;
  const d = new Date(str);
  if (!isNaN(d)) return d.toISOString().split('T')[0];
  return null;
}

function generateMonthColumns(startYear = 2023, startMonth = 1) {
  const cols = [];
  const now = new Date();
  let y = startYear, m = startMonth;
  while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth() + 1)) {
    const label = `${new Date(y, m - 1, 1).toLocaleString('en', { month: 'short' })}-${y}`;
    cols.push({ label, year: y, month: m });
    m++; if (m > 12) { m = 1; y++; }
  }
  return cols;
}

// Excel column letter from 0-based index
function col(idx) { return XLSX.utils.encode_col(idx); }

// Set a cell with a formula
function fCell(ws, addr, formula) {
  ws[addr] = { f: formula };
}

// Set a plain string cell
function sCell(ws, addr, value, bold = false) {
  ws[addr] = { t: 's', v: value };
}

// Set a number cell
function nCell(ws, addr, value) {
  ws[addr] = { t: 'n', v: value };
}

function setRange(ws, r1c1, r2c2) {
  ws['!ref'] = `${r1c1}:${r2c2}`;
}

// ── GET /api/import/template ──────────────────────────────────────────────────
router.get('/template', authMiddleware('admin'), (req, res) => {
  const wb = XLSX.utils.book_new();
  const monthCols = generateMonthColumns(2023, 1);
  const MAX_ROWS = 60; // support up to 60 members
  const lastMonthCol = col(monthCols.length); // e.g. "AD"

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 1: Members
  // ─────────────────────────────────────────────────────────────────────────
  const wsM = {};
  const mHeaders = ['name','phone','address','join_date','password','status'];
  mHeaders.forEach((h, i) => sCell(wsM, `${col(i)}1`, h));

  // Sample rows
  const mSamples = [
    ['Shaharbanu',  '9876543210', '12 MG Road, Kochi',      '2023-01-15', 'pass1234', 'active'],
    ['Fida Bisma',  '9123456780', '45 Anna Nagar, Chennai', '2023-01-15', 'pass5678', 'active'],
    ['Huda Nisma',  '',           '',                        '2023-01-15', 'huda123',  'active'],
  ];
  mSamples.forEach((row, ri) => {
    row.forEach((v, ci) => {
      const addr = `${col(ci)}${ri + 2}`;
      wsM[addr] = { t: 's', v: String(v) };
    });
  });
  wsM['!ref'] = `A1:${col(5)}${MAX_ROWS + 1}`;
  wsM['!cols'] = [{ wch:25 },{ wch:15 },{ wch:35 },{ wch:14 },{ wch:14 },{ wch:10 }];
  XLSX.utils.book_append_sheet(wb, wsM, 'Members');

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 2: Deposits (monthly pivot — names auto-linked from Members)
  // ─────────────────────────────────────────────────────────────────────────
  const wsD = {};
  sCell(wsD, 'A1', 'name');
  monthCols.forEach((mc, i) => sCell(wsD, `${col(i + 1)}1`, mc.label));

  for (let r = 2; r <= MAX_ROWS + 1; r++) {
    // Name column auto-linked from Members sheet
    fCell(wsD, `A${r}`, `IF(Members!A${r}="","",Members!A${r})`);
  }
  wsD['!ref'] = `A1:${col(monthCols.length)}${MAX_ROWS + 1}`;
  wsD['!cols'] = [{ wch:25 }, ...monthCols.map(() => ({ wch:9 }))];
  wsD['!freeze'] = { xSplit: 1, ySplit: 1 };
  XLSX.utils.book_append_sheet(wb, wsD, 'Deposits');

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 3: Withdrawals (same monthly pivot — names auto-linked)
  // ─────────────────────────────────────────────────────────────────────────
  const wsW = {};
  sCell(wsW, 'A1', 'name');
  monthCols.forEach((mc, i) => sCell(wsW, `${col(i + 1)}1`, mc.label));

  for (let r = 2; r <= MAX_ROWS + 1; r++) {
    fCell(wsW, `A${r}`, `IF(Members!A${r}="","",Members!A${r})`);
  }
  wsW['!ref'] = `A1:${col(monthCols.length)}${MAX_ROWS + 1}`;
  wsW['!cols'] = [{ wch:25 }, ...monthCols.map(() => ({ wch:9 }))];
  wsW['!freeze'] = { xSplit: 1, ySplit: 1 };
  XLSX.utils.book_append_sheet(wb, wsW, 'Withdrawals');

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 4: Loans (vertical — name must match Members)
  // ─────────────────────────────────────────────────────────────────────────
  const wsL = {};
  const lHeaders = ['member_name','loan_amount','approved_date','due_date','total_repaid','status','note'];
  lHeaders.forEach((h, i) => sCell(wsL, `${col(i)}1`, h));
  // Sample rows
  [
    ['Shaharbanu', 5000, '2023-06-01', '2024-06-01', 2500, 'active', 'Personal loan'],
    ['Fida Bisma',  3000, '2023-01-01', '2023-12-31', 3000, 'closed',  'Fully repaid'],
  ].forEach((row, ri) => {
    row.forEach((v, ci) => {
      wsL[`${col(ci)}${ri + 2}`] = typeof v === 'number' ? { t:'n', v } : { t:'s', v: String(v) };
    });
  });
  wsL['!ref'] = `A1:${col(6)}201`;
  wsL['!cols'] = [{ wch:25 },{ wch:13 },{ wch:14 },{ wch:14 },{ wch:13 },{ wch:10 },{ wch:30 }];
  XLSX.utils.book_append_sheet(wb, wsL, 'Loans');

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 5: Balance (auto-calculated summary — fully formula-driven)
  // ─────────────────────────────────────────────────────────────────────────
  const wsB = {};
  ['Member Name','Total Deposits (₹)','Total Withdrawals (₹)','Net Balance (₹)','Active Loans (₹)'].forEach((h, i) => {
    sCell(wsB, `${col(i)}1`, h);
  });

  for (let r = 2; r <= MAX_ROWS + 1; r++) {
    // A: name from Members
    fCell(wsB, `A${r}`, `IF(Members!A${r}="","",Members!A${r})`);
    // B: total deposits = sum of all month cols in Deposits row
    fCell(wsB, `B${r}`, `IF(A${r}="","",SUM(Deposits!B${r}:${lastMonthCol}${r}))`);
    // C: total withdrawals = sum of all month cols in Withdrawals row
    fCell(wsB, `C${r}`, `IF(A${r}="","",SUM(Withdrawals!B${r}:${lastMonthCol}${r}))`);
    // D: net balance
    fCell(wsB, `D${r}`, `IF(A${r}="","",B${r}-C${r})`);
    // E: active loan outstanding = SUMIF on Loans sheet where status = "active", sum loan_amount - total_repaid
    fCell(wsB, `E${r}`, `IF(A${r}="","",SUMPRODUCT((LOWER(Loans!$A$2:$A$201)=LOWER(A${r}))*(LOWER(Loans!$F$2:$F$201)="active")*(Loans!$B$2:$B$201-Loans!$E$2:$E$201)))`);
  }
  wsB['!ref'] = `A1:E${MAX_ROWS + 1}`;
  wsB['!cols'] = [{ wch:25 },{ wch:20 },{ wch:22 },{ wch:18 },{ wch:20 }];
  XLSX.utils.book_append_sheet(wb, wsB, 'Balance');

  // ─────────────────────────────────────────────────────────────────────────
  // SHEET 6: Instructions
  // ─────────────────────────────────────────────────────────────────────────
  const instructions = [
    ['KENZ ERP — Import Template Instructions'],
    [''],
    ['HOW TO USE'],
    ['1. Fill in the MEMBERS sheet first — all other sheets auto-populate the names.'],
    ['2. In the DEPOSITS sheet: enter the monthly deposit amount for each member in the matching column.'],
    ['3. In the WITHDRAWALS sheet: enter the monthly withdrawal amount (if any) in the matching column.'],
    ['4. In the LOANS sheet: add one row per loan. member_name must match the Members sheet exactly.'],
    ['5. The BALANCE sheet is fully automatic — DO NOT edit it. It calculates from all other sheets.'],
    ['6. Once done, upload this file at Admin → Import Data.'],
    [''],
    ['DEPOSITS / WITHDRAWALS SHEET'],
    ['  Each ROW = one member (auto-filled from Members sheet)'],
    ['  Each COLUMN = one month (Jan-2023 through current month)'],
    ['  Enter the AMOUNT for that month. Leave blank if none.'],
    [''],
    ['LOANS SHEET'],
    ['  member_name  → Must match Members sheet exactly (case-insensitive during import)'],
    ['  loan_amount  → Total loan amount given'],
    ['  approved_date→ Date loan was given (DD/MM/YYYY or YYYY-MM-DD)'],
    ['  due_date     → Repayment deadline'],
    ['  total_repaid → Amount already paid back (put 0 if nothing repaid yet)'],
    ['  status       → "active" (still outstanding) or "closed" (fully repaid)'],
    ['  note         → Optional'],
    [''],
    ['DATE FORMAT: DD/MM/YYYY or YYYY-MM-DD both work'],
  ];
  const wsI = XLSX.utils.aoa_to_sheet(instructions);
  wsI['!cols'] = [{ wch: 75 }];
  XLSX.utils.book_append_sheet(wb, wsI, 'Instructions');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Disposition', 'attachment; filename="kenz_import_template.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

// ── POST /api/import/preview ──────────────────────────────────────────────────
router.post('/preview', authMiddleware('admin'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const wb = XLSX.read(req.file.buffer, { type: 'buffer', cellDates: false });

    // ── Members ──
    const msName = wb.SheetNames.find(n => n.toLowerCase() === 'members');
    if (!msName) return res.status(400).json({ error: 'Excel must have a "Members" sheet' });

    const msRows = XLSX.utils.sheet_to_json(wb.Sheets[msName], { defval: '' });
    const members = [], memberErrors = [];
    const memberNameSet = new Set();

    for (let i = 0; i < msRows.length; i++) {
      const r = msRows[i];
      const row = i + 2;
      const name = normalise(r['name'] || r['Name'] || '');
      const phone = normalise(r['phone'] || r['Phone'] || '');
      const address = normalise(r['address'] || r['Address'] || '');
      const joinDateRaw = r['join_date'] || r['Join Date'] || '';
      const password = normalise(r['password'] || r['Password'] || '');
      const statusRaw = normalise(r['status'] || r['Status'] || 'active').toLowerCase();
      const status = ['active','exited'].includes(statusRaw) ? statusRaw : 'active';

      if (!name) continue; // skip completely empty rows

      const errs = [];
      if (!password) errs.push('Password is required');
      const joinDate = parseDate(joinDateRaw);
      if (!joinDate) errs.push(`Invalid join_date: "${joinDateRaw}"`);
      if (memberNameSet.has(name.toLowerCase())) errs.push(`Duplicate name: "${name}"`);

      memberNameSet.add(name.toLowerCase());

      if (errs.length) memberErrors.push({ row, name, errors: errs });
      else members.push({ name, phone, address, join_date: joinDate, password, status });
    }

    // ── Parse pivot sheet helper ──
    function parsePivotSheet(sheetName) {
      const entries = [], errors = [];
      const ws = wb.Sheets[wb.SheetNames.find(n => n.toLowerCase() === sheetName)];
      if (!ws) return { entries, errors };

      const raw = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      if (raw.length < 2) return { entries, errors };

      const headerRow = raw[0];
      const monthColIndices = [];
      for (let c = 1; c < headerRow.length; c++) {
        const lbl = normalise(headerRow[c]);
        const m = lbl.match(/^([A-Za-z]{3})[\-\s](\d{4})$/);
        if (m) {
          const monthNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
          const monthIdx = monthNames.indexOf(m[1].toLowerCase());
          if (monthIdx >= 0) {
            monthColIndices.push({ colIdx: c, label: lbl, year: parseInt(m[2]), month: monthIdx + 1 });
          }
        }
      }

      for (let r = 1; r < raw.length; r++) {
        const row = raw[r];
        const memberName = normalise(row[0]);
        if (!memberName) continue;
        const resolvedName = resolveMemberName(memberName, memberNameSet);
        if (!resolvedName) {
          errors.push({ row: r + 1, member: memberName, errors: [`"${memberName}" not found in Members sheet`] });
          continue;
        }
        for (const mc of monthColIndices) {
          const cellVal = row[mc.colIdx];
          if (cellVal === '' || cellVal === null || cellVal === undefined) continue;
          const amount = parseFloat(cellVal);
          if (isNaN(amount) || amount <= 0) continue;
          const date = `${mc.year}-${String(mc.month).padStart(2,'0')}-01`;
          entries.push({ member_name: resolvedName, date, amount, note: `${mc.label}` });
        }
      }
      return { entries, errors };
    }

    const { entries: deposits, errors: depositErrors } = parsePivotSheet('deposits');
    const { entries: withdrawals, errors: withdrawalErrors } = parsePivotSheet('withdrawals');

    // ── Loans ──
    const loans = [], loanErrors = [];
    const lsName = wb.SheetNames.find(n => n.toLowerCase() === 'loans');
    if (lsName) {
      const lsRows = XLSX.utils.sheet_to_json(wb.Sheets[lsName], { defval: '' });
      for (let i = 0; i < lsRows.length; i++) {
        const r = lsRows[i];
        const row = i + 2;
        const memberName = normalise(r['member_name'] || r['Member Name'] || '');
        if (!memberName) continue;
        const resolvedLoanName = resolveMemberName(memberName, memberNameSet);
        const errs = [];
        if (!resolvedLoanName)
          errs.push(`"${memberName}" not found in Members sheet`);
        const loanAmount = parseFloat(r['loan_amount'] || 0);
        if (isNaN(loanAmount) || loanAmount <= 0) errs.push(`Invalid loan_amount: "${r['loan_amount']}"`);
        const approvedDate = parseDate(r['approved_date'] || r['Approved Date'] || '');
        if (!approvedDate) errs.push(`Invalid approved_date`);
        const dueDate = parseDate(r['due_date'] || r['Due Date'] || '');
        if (!dueDate) errs.push(`Invalid due_date`);
        const totalRepaid = parseFloat(r['total_repaid'] || 0) || 0;
        const statusRaw = normalise(r['status'] || 'active').toLowerCase();
        const loanStatus = ['active','closed'].includes(statusRaw) ? statusRaw : 'active';
        const note = normalise(r['note'] || '');
        if (errs.length) loanErrors.push({ row, member: memberName, errors: errs });
        else loans.push({ member_name: memberName, loan_amount: loanAmount, approved_date: approvedDate, due_date: dueDate, total_repaid: totalRepaid, status: loanStatus, note });
      }
    }

    // ── Summary ──
    const summary = members.map(m => {
      const mDeps = deposits.filter(d => d.member_name.toLowerCase() === m.name.toLowerCase());
      const mWths = withdrawals.filter(w => w.member_name.toLowerCase() === m.name.toLowerCase());
      const mLoans = loans.filter(l => l.member_name.toLowerCase() === m.name.toLowerCase());
      const totalDep = mDeps.reduce((s, d) => s + d.amount, 0);
      const totalWth = mWths.reduce((s, w) => s + w.amount, 0);
      return {
        name: m.name, join_date: m.join_date, status: m.status,
        deposits_count: mDeps.length, total_deposited: totalDep,
        withdrawals_count: mWths.length, total_withdrawn: totalWth,
        net_balance: totalDep - totalWth,
        loans_count: mLoans.length,
      };
    });

    const allErrors = [...memberErrors, ...depositErrors, ...withdrawalErrors, ...loanErrors];

    res.json({
      valid: allErrors.length === 0,
      summary,
      counts: { members: members.length, deposits: deposits.length, withdrawals: withdrawals.length, loans: loans.length },
      errors: allErrors,
      data: { members, deposits, withdrawals, loans },
    });
  } catch (err) {
    console.error('Import preview error:', err);
    res.status(500).json({ error: err.message || 'Failed to parse file' });
  }
});

// ── POST /api/import/confirm ──────────────────────────────────────────────────
router.post('/confirm', authMiddleware('admin'), async (req, res) => {
  const { members, deposits, withdrawals, loans } = req.body;
  if (!members || !members.length) return res.status(400).json({ error: 'No member data' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query('SELECT LOWER(name) AS name FROM members');
    const existingNames = new Set(existingRes.rows.map(r => r.name));
    const dupes = members.filter(m => existingNames.has(m.name.toLowerCase()));
    if (dupes.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Already exist: ${dupes.map(d => d.name).join(', ')}` });
    }

    // Hash all passwords in parallel; generate account numbers sequentially
    const hashed = await Promise.all(members.map(m => bcrypt.hash(m.password, 10)));
    const accountNumbers = [];
    for (let i = 0; i < members.length; i++) accountNumbers.push(await generateAccountNumber(client));

    // Bulk-insert all members in one query
    const memberIdMap = {};
    const mRes = await client.query(
      `INSERT INTO members (account_number,name,phone,address,join_date,status,password_hash)
       SELECT * FROM unnest($1::text[],$2::text[],$3::text[],$4::text[],$5::date[],$6::text[],$7::text[])
       RETURNING id, LOWER(name) AS lname`,
      [
        accountNumbers,
        members.map(m => m.name),
        members.map(m => m.phone || null),
        members.map(m => m.address || null),
        members.map(m => m.join_date),
        members.map(m => m.status || 'active'),
        hashed,
      ]
    );
    mRes.rows.forEach(r => { memberIdMap[r.lname] = r.id; });

    // Fuzzy-resolve member_id (handles name suffixes like "M", "U P")
    function resolveMid(nameRaw) {
      const lower = nameRaw.toLowerCase();
      if (memberIdMap[lower]) return memberIdMap[lower];
      const entry = Object.entries(memberIdMap).find(([k]) => lower.startsWith(k) || k.startsWith(lower));
      return entry ? entry[1] : null;
    }

    // Bulk-insert deposits in one query
    const depRows = (deposits || []).map(d => {
      const mid = resolveMid(d.member_name);
      return mid ? { mid, date: d.date, amount: d.amount, note: d.note || null } : null;
    }).filter(Boolean);
    let depCount = 0;
    if (depRows.length > 0) {
      await client.query(
        `INSERT INTO deposits (member_id,date,amount,note)
         SELECT * FROM unnest($1::int[],$2::date[],$3::numeric[],$4::text[])`,
        [depRows.map(d => d.mid), depRows.map(d => d.date), depRows.map(d => d.amount), depRows.map(d => d.note)]
      );
      depCount = depRows.length;
    }

    // Bulk-insert withdrawals in one query
    const wthRows = (withdrawals || []).map(w => {
      const mid = resolveMid(w.member_name);
      return mid ? { mid, date: w.date, amount: w.amount, note: w.note || null } : null;
    }).filter(Boolean);
    let wthCount = 0;
    if (wthRows.length > 0) {
      await client.query(
        `INSERT INTO withdrawals (member_id,date,amount,note)
         SELECT * FROM unnest($1::int[],$2::date[],$3::numeric[],$4::text[])`,
        [wthRows.map(w => w.mid), wthRows.map(w => w.date), wthRows.map(w => w.amount), wthRows.map(w => w.note)]
      );
      wthCount = wthRows.length;
    }

    // Insert loans (sequential — each needs RETURNING id for repayments)
    let loanCount = 0, repCount = 0;
    for (const l of (loans || [])) {
      const mid = resolveMid(l.member_name);
      if (!mid) continue;
      const lr = await client.query(
        `INSERT INTO loans (member_id,loan_amount,approved_date,due_date,status,note)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
        [mid, l.loan_amount, l.approved_date, l.due_date, l.status, l.note||null]
      );
      loanCount++;
      if (l.total_repaid > 0) {
        await client.query(
          'INSERT INTO repayments (loan_id,date,amount,note) VALUES ($1,$2,$3,$4)',
          [lr.rows[0].id, l.approved_date, l.total_repaid, 'Historical repayment']
        );
        repCount++;
      }
    }

    await client.query(
      'INSERT INTO audit_logs (action,description) VALUES ($1,$2)',
      ['BULK_IMPORT', `Imported ${members.length} members, ${depCount} deposits, ${wthCount} withdrawals, ${loanCount} loans`]
    );

    await client.query('COMMIT');
    res.json({ message: 'Import successful', imported: { members: members.length, deposits: depCount, withdrawals: wthCount, loans: loanCount } });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Import confirm error:', err);
    res.status(500).json({ error: err.message || 'Import failed' });
  } finally {
    client.release();
  }
});

module.exports = router;
