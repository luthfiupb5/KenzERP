const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

// GET all deposits (admin)
router.get('/', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT d.id, d.member_id, m.name, m.account_number, d.date, d.amount, d.note, d.created_at
      FROM deposits d
      JOIN members m ON m.id = d.member_id
      ORDER BY d.date DESC, d.created_at DESC
      LIMIT 200
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST add deposit (admin only)
router.post('/', authMiddleware('admin'), async (req, res) => {
  const { member_id, amount, date, note } = req.body;
  if (!member_id || !amount || !date)
    return res.status(400).json({ error: 'Member, amount, and date are required' });

  if (parseFloat(amount) <= 0)
    return res.status(400).json({ error: 'Amount must be positive' });

  try {
    // Check member exists and is active
    const memberRes = await pool.query(
      'SELECT id, name FROM members WHERE id = $1 AND status = $2',
      [member_id, 'active']
    );
    if (memberRes.rows.length === 0)
      return res.status(404).json({ error: 'Active member not found' });

    const result = await pool.query(
      `INSERT INTO deposits (member_id, date, amount, note)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [member_id, date, parseFloat(amount), note || null]
    );

    await pool.query(
      `INSERT INTO audit_logs (action, description) VALUES ($1, $2)`,
      ['DEPOSIT_ADDED', `Deposit of ₹${amount} added for member ${memberRes.rows[0].name}`]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save deposit' });
  }
});

// PUT edit deposit (admin only)
router.put('/:id', authMiddleware('admin'), async (req, res) => {
  const { id } = req.params;
  const { amount, date, note } = req.body;
  
  if (!amount || !date)
    return res.status(400).json({ error: 'Amount and date are required' });

  if (parseFloat(amount) <= 0)
    return res.status(400).json({ error: 'Amount must be positive' });

  try {
    const existing = await pool.query(
      `SELECT d.*, m.name FROM deposits d JOIN members m ON m.id = d.member_id WHERE d.id = $1`,
      [id]
    );
    
    if (existing.rows.length === 0)
      return res.status(404).json({ error: 'Deposit not found' });

    const oldAmount = parseFloat(existing.rows[0].amount);
    const newAmount = parseFloat(amount);

    const result = await pool.query(
      `UPDATE deposits SET amount = $1, date = $2, note = $3 WHERE id = $4 RETURNING *`,
      [newAmount, date, note || null, id]
    );

    await pool.query(
      `INSERT INTO audit_logs (action, description) VALUES ($1, $2)`,
      ['DEPOSIT_EDITED', `Deposit ID ${id} for ${existing.rows[0].name} edited. Amount changed from ₹${oldAmount} to ₹${newAmount}.`]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update deposit' });
  }
});

// GET dashboard summary stats
router.get('/summary', authMiddleware('admin'), async (req, res) => {
  try {
    const { month } = req.query;
    let targetMonth;
    
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      targetMonth = `${month}-01`;
    } else {
      const now = new Date();
      targetMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    }

    const result = await pool.query(`
      SELECT
        ((SELECT COALESCE(SUM(d.amount), 0) FROM deposits d JOIN members m ON m.id = d.member_id WHERE m.status = 'active') - 
         (SELECT COALESCE(SUM(w.amount), 0) FROM withdrawals w JOIN members m ON m.id = w.member_id WHERE m.status = 'active')) AS total_deposits,
         
        ((SELECT COALESCE(SUM(d.amount), 0) FROM deposits d JOIN members m ON m.id = d.member_id WHERE m.status = 'active' AND TO_CHAR(d.date, 'YYYY-MM') = TO_CHAR($1::date, 'YYYY-MM')) - 
         (SELECT COALESCE(SUM(w.amount), 0) FROM withdrawals w JOIN members m ON m.id = w.member_id WHERE m.status = 'active' AND TO_CHAR(w.date, 'YYYY-MM') = TO_CHAR($1::date, 'YYYY-MM'))) AS month_deposits,
         
        (SELECT COUNT(*) FROM members WHERE status = 'active') AS total_members,
        
        (SELECT COALESCE(SUM(l.loan_amount), 0) FROM loans l JOIN members m ON m.id = l.member_id WHERE l.status = 'active' AND m.status = 'active') AS total_active_loans,
        
        (SELECT COALESCE(SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0), 0)
         FROM loans l
         JOIN members m ON m.id = l.member_id
         LEFT JOIN repayments r ON r.loan_id = l.id
         WHERE l.status = 'active' AND m.status = 'active') AS active_loan_pending,
         
        (SELECT COALESCE(SUM(l.loan_amount), 0) FROM loans l JOIN members m ON m.id = l.member_id WHERE m.status = 'active' AND TO_CHAR(l.approved_date, 'YYYY-MM') = TO_CHAR($1::date, 'YYYY-MM')) AS month_loans,
        
        (SELECT COALESCE(SUM(r.amount), 0) FROM repayments r JOIN loans l ON l.id = r.loan_id JOIN members m ON m.id = l.member_id WHERE m.status = 'active' AND TO_CHAR(r.date, 'YYYY-MM') = TO_CHAR($1::date, 'YYYY-MM')) AS month_repayments
    `, [targetMonth]);

    const row = result.rows[0];
    const totalDeposits = parseFloat(row.total_deposits);
    const activeLoanPending = parseFloat(row.active_loan_pending);

    res.json({
      total_members: parseInt(row.total_members),
      total_deposits: totalDeposits,
      total_active_loans: parseFloat(row.total_active_loans),
      active_loan_pending: activeLoanPending,
      available_balance: totalDeposits - activeLoanPending,
      month_deposits: parseFloat(row.month_deposits),
      month_loans: parseFloat(row.month_loans),
      month_repayments: parseFloat(row.month_repayments),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET monthly deposit data for chart (last 12 months)
router.get('/chart/monthly', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        month,
        SUM(net_amount) AS total
      FROM (
        SELECT 
          TO_CHAR(d.date, 'YYYY-MM') AS month,
          d.amount AS net_amount
        FROM deposits d
        JOIN members m ON m.id = d.member_id
        WHERE m.status = 'active' AND d.date >= NOW() - INTERVAL '12 months'
        
        UNION ALL
        
        SELECT 
          TO_CHAR(w.date, 'YYYY-MM') AS month,
          -w.amount AS net_amount
        FROM withdrawals w
        JOIN members m ON m.id = w.member_id
        WHERE m.status = 'active' AND w.date >= NOW() - INTERVAL '12 months'
      ) AS monthly_net
      GROUP BY month
      ORDER BY month ASC
    `);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
