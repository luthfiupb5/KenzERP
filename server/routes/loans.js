const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

// GET loan eligibility for a member
router.get('/eligibility/:memberId', authMiddleware('admin'), async (req, res) => {
  const { memberId } = req.params;
  try {
    const memberRes = await pool.query(
      'SELECT id, name, join_date, status FROM members WHERE id = $1',
      [memberId]
    );
    if (memberRes.rows.length === 0)
      return res.status(404).json({ error: 'Member not found' });

    const member = memberRes.rows[0];

    if (member.status !== 'active')
      return res.status(400).json({ error: 'Member is not active' });

    // Check membership duration
    const joinDate = new Date(member.join_date);
    const now = new Date();
    const monthsJoined = Math.floor((now - joinDate) / (1000 * 60 * 60 * 24 * 30.44));

    // Total deposits
    const depositRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM deposits WHERE member_id = $1',
      [memberId]
    );
    const totalDeposits = parseFloat(depositRes.rows[0].total);

    // Active loan check
    const activeLoanRes = await pool.query(
      `SELECT l.id, l.loan_amount, COALESCE(SUM(r.amount), 0) AS repaid
       FROM loans l
       LEFT JOIN repayments r ON r.loan_id = l.id
       WHERE l.member_id = $1 AND l.status = 'active'
       GROUP BY l.id`,
      [memberId]
    );
    const hasActiveLoan = activeLoanRes.rows.length > 0;
    const activeLoan = hasActiveLoan ? activeLoanRes.rows[0] : null;

    // System liquidity
    const liquidityRes = await pool.query(`
      SELECT
        (SELECT COALESCE(SUM(amount), 0) FROM deposits) AS total_deposits,
        (SELECT COALESCE(SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0), 0)
         FROM loans l
         LEFT JOIN repayments r ON r.loan_id = l.id
         WHERE l.status = 'active') AS total_pending
    `);
    const sysTotal = parseFloat(liquidityRes.rows[0].total_deposits);
    const sysPending = parseFloat(liquidityRes.rows[0].total_pending);
    const availableLiquidity = sysTotal - sysPending;

    const maxLoanAmount = totalDeposits * 3;

    const rules = {
      membership_6_months: { pass: monthsJoined >= 6, value: monthsJoined, required: 6 },
      no_active_loan: { pass: !hasActiveLoan },
      has_deposits: { pass: totalDeposits > 0, value: totalDeposits },
    };

    const eligible = rules.membership_6_months.pass && rules.no_active_loan.pass && rules.has_deposits.pass;

    res.json({
      member: { id: member.id, name: member.name, join_date: member.join_date },
      total_deposits: totalDeposits,
      max_loan_amount: maxLoanAmount,
      available_liquidity: availableLiquidity,
      active_loan: activeLoan,
      months_joined: monthsJoined,
      rules,
      eligible,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET all loans
router.get('/', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        l.id, l.member_id, m.name, m.account_number,
        l.loan_amount, l.approved_date, l.due_date, l.status, l.note,
        COALESCE(SUM(r.amount), 0) AS total_repaid,
        l.loan_amount - COALESCE(SUM(r.amount), 0) AS pending_amount
      FROM loans l
      JOIN members m ON m.id = l.member_id
      LEFT JOIN repayments r ON r.loan_id = l.id
      GROUP BY l.id, m.name, m.account_number
      ORDER BY l.approved_date DESC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST approve a loan (admin only) — full rule validation
router.post('/', authMiddleware('admin'), async (req, res) => {
  const { member_id, loan_amount, approved_date, note } = req.body;
  if (!member_id || !loan_amount || !approved_date)
    return res.status(400).json({ error: 'Member, amount, and date are required' });

  const amount = parseFloat(loan_amount);
  if (amount <= 0)
    return res.status(400).json({ error: 'Loan amount must be positive' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // --- Rule 1: Member must be active ---
    const memberRes = await client.query(
      'SELECT id, name, join_date, status FROM members WHERE id = $1',
      [member_id]
    );
    if (memberRes.rows.length === 0) throw new Error('Member not found');
    const member = memberRes.rows[0];
    if (member.status !== 'active') throw new Error('Member is not active');

    // --- Rule 2: Membership ≥ 6 months ---
    const joinDate = new Date(member.join_date);
    const appDate = new Date(approved_date);
    const monthsJoined = Math.floor((appDate - joinDate) / (1000 * 60 * 60 * 24 * 30.44));
    if (monthsJoined < 6)
      throw new Error(`Member must be joined for at least 6 months (currently ${monthsJoined} months)`);

    // --- Rule 3: No active loan ---
    const activeLoanRes = await client.query(
      "SELECT id FROM loans WHERE member_id = $1 AND status = 'active'",
      [member_id]
    );
    if (activeLoanRes.rows.length > 0)
      throw new Error('Member already has an active loan');

    // --- Rule 4: Loan ≤ 3× member deposits ---
    const depositRes = await client.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM deposits WHERE member_id = $1',
      [member_id]
    );
    const totalDeposits = parseFloat(depositRes.rows[0].total);
    const maxLoan = totalDeposits * 3;
    if (amount > maxLoan)
      throw new Error(`Loan amount ₹${amount.toLocaleString('en-IN')} exceeds 3× deposits (max: ₹${maxLoan.toLocaleString('en-IN')})`);

    // --- Rule 5: System liquidity check ---
    const liquidityRes = await client.query(`
      SELECT
        (SELECT COALESCE(SUM(amount), 0) FROM deposits) AS total_deposits,
        (SELECT COALESCE(SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0), 0)
         FROM loans l
         LEFT JOIN repayments r ON r.loan_id = l.id
         WHERE l.status = 'active') AS total_pending
    `);
    const sysDeposits = parseFloat(liquidityRes.rows[0].total_deposits);
    const sysPending = parseFloat(liquidityRes.rows[0].total_pending);
    const available = sysDeposits - sysPending;
    if (amount > available)
      throw new Error(`Insufficient system liquidity. Available: ₹${available.toLocaleString('en-IN')}`);

    // --- All checks passed: create loan ---
    const dueDate = new Date(approved_date);
    dueDate.setFullYear(dueDate.getFullYear() + 1);
    const dueDateStr = dueDate.toISOString().split('T')[0];

    const loanRes = await client.query(
      `INSERT INTO loans (member_id, loan_amount, approved_date, due_date, note)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [member_id, amount, approved_date, dueDateStr, note || null]
    );

    await client.query('COMMIT');
    res.status(201).json(loanRes.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

// GET alerts for dashboard
router.get('/alerts', authMiddleware('admin'), async (req, res) => {
  try {
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const dueDateStr = thirtyDaysFromNow.toISOString().split('T')[0];
    const today = new Date().toISOString().split('T')[0];

    // Loans nearing due (within 30 days)
    const nearingDue = await pool.query(`
      SELECT l.id, m.name, m.account_number, l.loan_amount, l.due_date,
        l.loan_amount - COALESCE(SUM(r.amount), 0) AS pending
      FROM loans l
      JOIN members m ON m.id = l.member_id
      LEFT JOIN repayments r ON r.loan_id = l.id
      WHERE l.status = 'active' AND l.due_date BETWEEN $1 AND $2
      GROUP BY l.id, m.name, m.account_number
    `, [today, dueDateStr]);

    // Overdue loans
    const overdue = await pool.query(`
      SELECT l.id, m.name, m.account_number, l.loan_amount, l.due_date,
        l.loan_amount - COALESCE(SUM(r.amount), 0) AS pending
      FROM loans l
      JOIN members m ON m.id = l.member_id
      LEFT JOIN repayments r ON r.loan_id = l.id
      WHERE l.status = 'active' AND l.due_date < $1
      GROUP BY l.id, m.name, m.account_number
    `, [today]);

    // Members eligible for loan
    const eligible = await pool.query(`
      SELECT m.id, m.name, m.account_number, m.join_date,
        COALESCE(SUM(d.amount), 0) AS total_deposits
      FROM members m
      LEFT JOIN deposits d ON d.member_id = m.id
      WHERE m.status = 'active'
        AND m.join_date <= NOW() - INTERVAL '6 months'
        AND m.id NOT IN (SELECT member_id FROM loans WHERE status = 'active')
      GROUP BY m.id
      HAVING COALESCE(SUM(d.amount), 0) > 0
      ORDER BY m.name
    `);

    res.json({
      nearing_due: nearingDue.rows,
      overdue: overdue.rows,
      eligible_for_loan: eligible.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
