const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');

// Admin login
router.post('/admin-login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: 'Email and password required' });

  if (email !== process.env.ADMIN_EMAIL || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { role: 'admin', email },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({ token, role: 'admin', name: 'Admin' });
});

// Member login
router.post('/member-login', async (req, res) => {
  const { account_number, password } = req.body;
  if (!account_number || !password)
    return res.status(400).json({ error: 'Account number and password required' });

  const result = await pool.query(
    'SELECT * FROM members WHERE account_number = $1 AND status = $2',
    [account_number.toUpperCase(), 'active']
  );

  if (result.rows.length === 0)
    return res.status(401).json({ error: 'Account not found or inactive' });

  const member = result.rows[0];
  const valid = await bcrypt.compare(password, member.password_hash);
  if (!valid)
    return res.status(401).json({ error: 'Invalid password' });

  const token = jwt.sign(
    { role: 'member', memberId: member.id, account_number: member.account_number, name: member.name },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({ token, role: 'member', name: member.name, account_number: member.account_number, memberId: member.id });
});

module.exports = router;
