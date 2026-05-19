require('dotenv').config();
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
async function run() {
  try {
    const result = await pool.query(`
      SELECT
        ((SELECT COALESCE(SUM(d.amount), 0) FROM deposits d JOIN members m ON m.id = d.member_id WHERE m.status = 'active') - 
         (SELECT COALESCE(SUM(w.amount), 0) FROM withdrawals w JOIN members m ON m.id = w.member_id WHERE m.status = 'active')) AS total_deposits,
         
        ((SELECT COALESCE(SUM(d.amount), 0) FROM deposits d JOIN members m ON m.id = d.member_id WHERE m.status = 'active' AND TO_CHAR(d.date, 'YYYY-MM') = TO_CHAR('2026-05-01'::date, 'YYYY-MM')) - 
         (SELECT COALESCE(SUM(w.amount), 0) FROM withdrawals w JOIN members m ON m.id = w.member_id WHERE m.status = 'active' AND TO_CHAR(w.date, 'YYYY-MM') = TO_CHAR('2026-05-01'::date, 'YYYY-MM'))) AS month_deposits,
         
        (SELECT COUNT(*) FROM members WHERE status = 'active') AS total_members,
        
        (SELECT COALESCE(SUM(l.loan_amount), 0) FROM loans l JOIN members m ON m.id = l.member_id WHERE l.status = 'active' AND m.status = 'active') AS total_active_loans,
        
        (SELECT COALESCE(SUM(l.loan_amount) - COALESCE(SUM(r.amount), 0), 0)
         FROM loans l
         JOIN members m ON m.id = l.member_id
         LEFT JOIN repayments r ON r.loan_id = l.id
         WHERE l.status = 'active' AND m.status = 'active') AS active_loan_pending,
         
        (SELECT COALESCE(SUM(l.loan_amount), 0) FROM loans l JOIN members m ON m.id = l.member_id WHERE m.status = 'active' AND TO_CHAR(l.approved_date, 'YYYY-MM') = TO_CHAR('2026-05-01'::date, 'YYYY-MM')) AS month_loans,
        
        (SELECT COALESCE(SUM(r.amount), 0) FROM repayments r JOIN loans l ON l.id = r.loan_id JOIN members m ON m.id = l.member_id WHERE m.status = 'active' AND TO_CHAR(r.date, 'YYYY-MM') = TO_CHAR('2026-05-01'::date, 'YYYY-MM')) AS month_repayments
    `);
    console.log(result.rows[0]);
  } catch(e) {
    console.error("ERROR", e.stack);
  } finally {
    pool.end();
  }
}
run();
