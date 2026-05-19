const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM audit_logs
      ORDER BY created_at DESC
      LIMIT 200
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching logs:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
