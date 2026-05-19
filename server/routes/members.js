const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { pool, generateAccountNumber } = require('../db');
const authMiddleware = require('../middleware/auth');

// GET all members with computed deposit total
router.get('/', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        m.id, m.account_number, m.name, m.phone, m.join_date, m.status,
        (COALESCE((SELECT SUM(amount) FROM deposits WHERE member_id = m.id), 0) - COALESCE((SELECT SUM(amount) FROM withdrawals WHERE member_id = m.id), 0)) AS total_deposits,
        COALESCE((
          SELECT SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0)
          FROM loans l
          LEFT JOIN repayments r ON r.loan_id = l.id
          WHERE l.member_id = m.id AND l.status = 'active'
        ), 0) AS active_loan_pending
      FROM members m
      ORDER BY m.join_date ASC, m.id ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET single member full profile
router.get('/:id', authMiddleware(), async (req, res) => {
  const { id } = req.params;
  if (req.user.role === 'member' && req.user.memberId !== parseInt(id)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const memberRes = await pool.query(
      'SELECT id, account_number, name, phone, address, join_date, status FROM members WHERE id = $1',
      [id]
    );
    if (memberRes.rows.length === 0)
      return res.status(404).json({ error: 'Member not found' });

    const member = memberRes.rows[0];

    const depositRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM deposits WHERE member_id = $1', [id]
    );

    const withdrawalRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM withdrawals WHERE member_id = $1', [id]
    );

    const depositsHistory = await pool.query(
      'SELECT id, date, amount, note FROM deposits WHERE member_id = $1 ORDER BY date DESC', [id]
    );

    const loanRes = await pool.query(`
      SELECT l.id, l.loan_amount, l.approved_date, l.due_date, l.status, l.note,
        COALESCE(SUM(r.amount), 0) AS total_repaid
      FROM loans l
      LEFT JOIN repayments r ON r.loan_id = l.id
      WHERE l.member_id = $1
      GROUP BY l.id
      ORDER BY l.approved_date DESC
    `, [id]);

    const totalDeposits = parseFloat(depositRes.rows[0].total) - parseFloat(withdrawalRes.rows[0].total);
    const activeLoan = loanRes.rows.find(l => l.status === 'active') || null;
    const pendingAmount = activeLoan
      ? parseFloat(activeLoan.loan_amount) - parseFloat(activeLoan.total_repaid)
      : 0;

    const monthsJoined = Math.floor(
      (new Date() - new Date(member.join_date)) / (1000 * 60 * 60 * 24 * 30)
    );
    const maxLoan = totalDeposits * 3;

    const liquidityRes = await pool.query(`
      SELECT
        ((SELECT COALESCE(SUM(amount), 0) FROM deposits) - (SELECT COALESCE(SUM(amount), 0) FROM withdrawals)) AS total_deposits,
        (SELECT COALESCE(SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0), 0)
         FROM loans l LEFT JOIN repayments r ON r.loan_id = l.id
         WHERE l.status = 'active') AS total_active_pending
    `);
    const availableLiquidity =
      parseFloat(liquidityRes.rows[0].total_deposits) -
      parseFloat(liquidityRes.rows[0].total_active_pending);

    const eligibility = {
      is_eligible: monthsJoined >= 6 && !activeLoan && maxLoan > 0,
      months_joined: monthsJoined,
      membership_ok: monthsJoined >= 6,
      no_active_loan: !activeLoan,
      max_loan_amount: maxLoan,
      available_liquidity: availableLiquidity,
    };

    res.json({
      member, total_deposits: totalDeposits,
      deposits_history: depositsHistory.rows,
      loans: loanRes.rows, active_loan: activeLoan,
      pending_amount: pendingAmount, eligibility,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET member monthly deposit breakdown (for detail page analytics)
router.get('/:id/monthly', authMiddleware(), async (req, res) => {
  const { id } = req.params;
  if (req.user.role === 'member' && req.user.memberId !== parseInt(id)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    // Monthly deposit totals
    const monthlyRes = await pool.query(`
      SELECT month, month_label, SUM(amount) AS total, COUNT(*) AS txn_count
      FROM (
        SELECT date, amount, TO_CHAR(date, 'YYYY-MM') AS month, TO_CHAR(date, 'Mon YYYY') AS month_label FROM deposits WHERE member_id = $1
        UNION ALL
        SELECT date, -amount as amount, TO_CHAR(date, 'YYYY-MM') AS month, TO_CHAR(date, 'Mon YYYY') AS month_label FROM withdrawals WHERE member_id = $1
      ) t
      GROUP BY month, month_label
      ORDER BY month ASC
    `, [id]);

    // All individual deposit transactions
    const txnRes = await pool.query(`
      SELECT id, date, amount, note, 'deposit' AS type,
        TO_CHAR(date, 'YYYY-MM') AS month
      FROM deposits
      WHERE member_id = $1
      UNION ALL
      SELECT id, date, amount, note, 'withdrawal' AS type,
        TO_CHAR(date, 'YYYY-MM') AS month
      FROM withdrawals
      WHERE member_id = $1
      ORDER BY date DESC
    `, [id]);

    // Repayments for each loan
    const repayRes = await pool.query(`
      SELECT r.id, r.loan_id, r.date, r.amount, r.note,
        TO_CHAR(r.date, 'YYYY-MM') AS month
      FROM repayments r
      JOIN loans l ON l.id = r.loan_id
      WHERE l.member_id = $1
      ORDER BY r.date DESC
    `, [id]);

    // Build running total
    let running = 0;
    const monthlyWithRunning = monthlyRes.rows.map(row => {
      running += parseFloat(row.total);
      return { ...row, total: parseFloat(row.total), running_total: running };
    });

    res.json({
      monthly: monthlyWithRunning,
      transactions: txnRes.rows,
      repayments: repayRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST add new member (admin only)
router.post('/', authMiddleware('admin'), async (req, res) => {
  const { name, phone, address, join_date, password } = req.body;
  if (!name || !password)
    return res.status(400).json({ error: 'Name and password are required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const account_number = await generateAccountNumber(client);
    const password_hash = await bcrypt.hash(password, 10);
    const joinDate = join_date || new Date().toISOString().split('T')[0];

    const result = await client.query(
      `INSERT INTO members (account_number, name, phone, address, join_date, password_hash)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, account_number, name, join_date, status`,
      [account_number, name, phone || null, address || null, joinDate, password_hash]
    );

    await client.query('COMMIT');
    res.status(201).json(result.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Failed to create member' });
  } finally {
    client.release();
  }
});

// PATCH update member status (admin only)
router.patch('/:id/status', authMiddleware('admin'), async (req, res) => {
  const { status } = req.body;
  if (!['active', 'exited'].includes(status))
    return res.status(400).json({ error: 'Invalid status' });

  try {
    await pool.query('UPDATE members SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE member (admin only) — blocked if member has any transactions
router.delete('/:id', authMiddleware('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    // Check if member exists
    const memberRes = await pool.query(
      'SELECT id, name, account_number FROM members WHERE id = $1',
      [id]
    );
    if (memberRes.rows.length === 0)
      return res.status(404).json({ error: 'Member not found' });

    // Block deletion if member has any deposits
    const depositRes = await pool.query(
      'SELECT COUNT(*) AS cnt FROM deposits WHERE member_id = $1',
      [id]
    );
    if (parseInt(depositRes.rows[0].cnt) > 0)
      return res.status(400).json({
        error: `Cannot delete — this member has ${depositRes.rows[0].cnt} deposit record(s). Mark them as "Exited" instead.`,
      });

    // Block deletion if member has any loans
    const loanRes = await pool.query(
      'SELECT COUNT(*) AS cnt FROM loans WHERE member_id = $1',
      [id]
    );
    if (parseInt(loanRes.rows[0].cnt) > 0)
      return res.status(400).json({
        error: `Cannot delete — this member has ${loanRes.rows[0].cnt} loan record(s). Mark them as "Exited" instead.`,
      });

    // Safe to delete
    await pool.query('DELETE FROM members WHERE id = $1', [id]);
    res.json({ message: `Member ${memberRes.rows[0].name} deleted successfully` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
