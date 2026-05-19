require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // Required for Supabase & most cloud PostgreSQL providers
});

const initDB = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Members table
    await client.query(`
      CREATE TABLE IF NOT EXISTS members (
        id SERIAL PRIMARY KEY,
        account_number VARCHAR(20) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        address TEXT,
        join_date DATE NOT NULL DEFAULT CURRENT_DATE,
        status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'exited')),
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Deposits table
    await client.query(`
      CREATE TABLE IF NOT EXISTS deposits (
        id SERIAL PRIMARY KEY,
        member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
        date DATE NOT NULL,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        note TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Withdrawals table
    await client.query(`
      CREATE TABLE IF NOT EXISTS withdrawals (
        id SERIAL PRIMARY KEY,
        member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
        date DATE NOT NULL,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        note TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Loans table
    await client.query(`
      CREATE TABLE IF NOT EXISTS loans (
        id SERIAL PRIMARY KEY,
        member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
        loan_amount NUMERIC(12, 2) NOT NULL CHECK (loan_amount > 0),
        approved_date DATE NOT NULL,
        due_date DATE NOT NULL,
        status VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
        note TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Repayments table
    await client.query(`
      CREATE TABLE IF NOT EXISTS repayments (
        id SERIAL PRIMARY KEY,
        loan_id INTEGER NOT NULL REFERENCES loans(id) ON DELETE RESTRICT,
        date DATE NOT NULL,
        amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
        note TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Sequence table for account number generation
    await client.query(`
      CREATE TABLE IF NOT EXISTS account_sequence (
        year INTEGER PRIMARY KEY,
        last_seq INTEGER NOT NULL DEFAULT 0
      );
    `);

    // Audit logs table
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        action VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query('COMMIT');
    console.log('✅ Database schema initialized');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ DB init error:', err.message);
    throw err;
  } finally {
    client.release();
  }
};

// Helper: generate account number like KENZ-2026-0001
const generateAccountNumber = async (client) => {
  const year = new Date().getFullYear();
  const result = await client.query(`
    INSERT INTO account_sequence (year, last_seq) VALUES ($1, 1)
    ON CONFLICT (year) DO UPDATE SET last_seq = account_sequence.last_seq + 1
    RETURNING last_seq
  `, [year]);
  const seq = String(result.rows[0].last_seq).padStart(4, '0');
  return `KENZ-${year}-${seq}`;
};

module.exports = { pool, initDB, generateAccountNumber };
