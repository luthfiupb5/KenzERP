const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

// POST add withdrawal (admin only)
router.post('/', authMiddleware('admin'), async (req, res) => {
  const { member_id, amount, date, note } = req.body;
  if (!member_id || !amount || !date)
    return res.status(400).json({ error: 'Member, amount, and date are required' });

  const withdrawAmount = parseFloat(amount);
  if (withdrawAmount <= 0)
    return res.status(400).json({ error: 'Amount must be positive' });

  try {
    // Check member exists and is active
    const memberRes = await pool.query(
      'SELECT id, name FROM members WHERE id = $1 AND status = $2',
      [member_id, 'active']
    );
    if (memberRes.rows.length === 0)
      return res.status(404).json({ error: 'Active member not found' });

    // Check if member has enough deposits
    const depositRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total_deposits FROM deposits WHERE member_id = $1',
      [member_id]
    );
    const withdrawalRes = await pool.query(
      'SELECT COALESCE(SUM(amount), 0) AS total_withdrawals FROM withdrawals WHERE member_id = $1',
      [member_id]
    );
    
    const availableBalance = parseFloat(depositRes.rows[0].total_deposits) - parseFloat(withdrawalRes.rows[0].total_withdrawals);
    
    if (withdrawAmount > availableBalance) {
      return res.status(400).json({ error: `Insufficient balance. Available to withdraw: ₹${availableBalance}` });
    }

    const result = await pool.query(
      `INSERT INTO withdrawals (member_id, date, amount, note)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [member_id, date, withdrawAmount, note || null]
    );

    await pool.query(
      `INSERT INTO audit_logs (action, description) VALUES ($1, $2)`,
      ['WITHDRAWAL_ADDED', `Withdrawal of ₹${withdrawAmount} processed for member ${memberRes.rows[0].name}`]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to process withdrawal' });
  }
});

// PUT edit withdrawal (admin only)
router.put('/:id', authMiddleware('admin'), async (req, res) => {
  const { id } = req.params;
  const { amount, date, note } = req.body;
  
  const withdrawAmount = parseFloat(amount);
  if (!amount || !date)
    return res.status(400).json({ error: 'Amount and date are required' });

  if (withdrawAmount <= 0)
    return res.status(400).json({ error: 'Amount must be positive' });

  try {
    const existing = await pool.query(
      `SELECT w.*, m.name, m.id as member_id FROM withdrawals w JOIN members m ON m.id = w.member_id WHERE w.id = $1`,
      [id]
    );
    
    if (existing.rows.length === 0)
      return res.status(404).json({ error: 'Withdrawal not found' });

    const member_id = existing.rows[0].member_id;
    const oldAmount = parseFloat(existing.rows[0].amount);

    // Re-check balance if amount is increased
    if (withdrawAmount > oldAmount) {
      const depositRes = await pool.query(
        'SELECT COALESCE(SUM(amount), 0) AS total_deposits FROM deposits WHERE member_id = $1',
        [member_id]
      );
      const withdrawalRes = await pool.query(
        'SELECT COALESCE(SUM(amount), 0) AS total_withdrawals FROM withdrawals WHERE member_id = $1',
        [member_id]
      );
      const availableBalance = parseFloat(depositRes.rows[0].total_deposits) - parseFloat(withdrawalRes.rows[0].total_withdrawals);
      const difference = withdrawAmount - oldAmount;
      
      if (difference > availableBalance) {
        return res.status(400).json({ error: `Insufficient balance. Available to increase by: ₹${availableBalance}` });
      }
    }

    const result = await pool.query(
      `UPDATE withdrawals SET amount = $1, date = $2, note = $3 WHERE id = $4 RETURNING *`,
      [withdrawAmount, date, note || null, id]
    );

    await pool.query(
      `INSERT INTO audit_logs (action, description) VALUES ($1, $2)`,
      ['WITHDRAWAL_EDITED', `Withdrawal ID ${id} for ${existing.rows[0].name} edited. Amount changed from ₹${oldAmount} to ₹${withdrawAmount}.`]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update withdrawal' });
  }
});

module.exports = router;
