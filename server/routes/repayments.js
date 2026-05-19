const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

// GET repayments for a loan
router.get('/:loanId', authMiddleware(), async (req, res) => {
  const { loanId } = req.params;
  try {
    // If member, verify they own this loan
    if (req.user.role === 'member') {
      const loanRes = await pool.query(
        'SELECT member_id FROM loans WHERE id = $1',
        [loanId]
      );
      if (loanRes.rows.length === 0) return res.status(404).json({ error: 'Loan not found' });
      if (loanRes.rows[0].member_id !== req.user.memberId)
        return res.status(403).json({ error: 'Access denied' });
    }

    const result = await pool.query(
      'SELECT id, loan_id, date, amount, note, created_at FROM repayments WHERE loan_id = $1 ORDER BY date DESC',
      [loanId]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// GET all repayments (admin)
router.get('/', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.id, r.loan_id, r.date, r.amount, r.note,
        m.name, m.account_number, l.loan_amount
      FROM repayments r
      JOIN loans l ON l.id = r.loan_id
      JOIN members m ON m.id = l.member_id
      ORDER BY r.date DESC
      LIMIT 200
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST add repayment (admin only)
router.post('/', authMiddleware('admin'), async (req, res) => {
  const { loan_id, amount, date, note } = req.body;
  if (!loan_id || !amount || !date)
    return res.status(400).json({ error: 'Loan ID, amount, and date are required' });

  const repayAmount = parseFloat(amount);
  if (repayAmount <= 0)
    return res.status(400).json({ error: 'Amount must be positive' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Fetch loan
    const loanRes = await client.query(
      "SELECT id, loan_amount, status FROM loans WHERE id = $1",
      [loan_id]
    );
    if (loanRes.rows.length === 0) throw new Error('Loan not found');
    const loan = loanRes.rows[0];
    if (loan.status === 'closed') throw new Error('This loan is already closed');

    // Current total repaid
    const repaidRes = await client.query(
      'SELECT COALESCE(SUM(amount), 0) AS total FROM repayments WHERE loan_id = $1',
      [loan_id]
    );
    const totalRepaid = parseFloat(repaidRes.rows[0].total);
    const pending = parseFloat(loan.loan_amount) - totalRepaid;

    if (repayAmount > pending)
      throw new Error(`Repayment ₹${repayAmount.toLocaleString('en-IN')} exceeds pending amount ₹${pending.toLocaleString('en-IN')}`);

    // Insert repayment
    const result = await client.query(
      'INSERT INTO repayments (loan_id, date, amount, note) VALUES ($1, $2, $3, $4) RETURNING *',
      [loan_id, date, repayAmount, note || null]
    );

    // Auto-close loan if fully repaid
    const newPending = pending - repayAmount;
    let loanClosed = false;
    if (newPending <= 0) {
      await client.query("UPDATE loans SET status = 'closed' WHERE id = $1", [loan_id]);
      loanClosed = true;
    }

    await client.query('COMMIT');
    res.status(201).json({ ...result.rows[0], loan_closed: loanClosed, remaining: newPending });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: err.message });
  } finally {
    client.release();
  }
});

module.exports = router;
