const router = require('express').Router();
const { pool } = require('../db');
const authMiddleware = require('../middleware/auth');

// GET complete month-wise financial ledger
router.get('/monthly-ledger', authMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      WITH all_months AS (
        SELECT TO_CHAR(date, 'YYYY-MM') AS month FROM deposits
        UNION
        SELECT TO_CHAR(approved_date, 'YYYY-MM') FROM loans
        UNION
        SELECT TO_CHAR(date, 'YYYY-MM') FROM repayments
      ),
      deposit_by_month AS (
        SELECT TO_CHAR(date, 'YYYY-MM') AS month, SUM(amount) AS total, COUNT(*) AS cnt
        FROM deposits
        GROUP BY TO_CHAR(date, 'YYYY-MM')
      ),
      loans_by_month AS (
        SELECT TO_CHAR(approved_date, 'YYYY-MM') AS month, SUM(loan_amount) AS total, COUNT(*) AS cnt
        FROM loans
        GROUP BY TO_CHAR(approved_date, 'YYYY-MM')
      ),
      repayments_by_month AS (
        SELECT TO_CHAR(date, 'YYYY-MM') AS month, SUM(amount) AS total, COUNT(*) AS cnt
        FROM repayments
        GROUP BY TO_CHAR(date, 'YYYY-MM')
      ),
      members_by_month AS (
        SELECT TO_CHAR(join_date, 'YYYY-MM') AS month, COUNT(*) AS new_members
        FROM members
        GROUP BY TO_CHAR(join_date, 'YYYY-MM')
      )
      SELECT
        m.month,
        TO_CHAR(TO_DATE(m.month || '-01', 'YYYY-MM-DD'), 'Mon YYYY') AS month_label,
        COALESCE(d.total, 0)::NUMERIC     AS deposits,
        COALESCE(d.cnt, 0)::INT           AS deposit_count,
        COALESCE(l.total, 0)::NUMERIC     AS loans_issued,
        COALESCE(l.cnt, 0)::INT           AS loans_count,
        COALESCE(r.total, 0)::NUMERIC     AS repayments,
        COALESCE(r.cnt, 0)::INT           AS repayment_count,
        COALESCE(mb.new_members, 0)::INT  AS new_members
      FROM all_months m
      LEFT JOIN deposit_by_month d     ON d.month = m.month
      LEFT JOIN loans_by_month l       ON l.month = m.month
      LEFT JOIN repayments_by_month r  ON r.month = m.month
      LEFT JOIN members_by_month mb    ON mb.month = m.month
      ORDER BY m.month ASC
    `);

    // Build running totals in JS
    let cumDeposits = 0;
    let cumLoans = 0;
    let cumRepayments = 0;

    const ledger = result.rows.map(row => {
      cumDeposits    += parseFloat(row.deposits);
      cumLoans       += parseFloat(row.loans_issued);
      cumRepayments  += parseFloat(row.repayments);

      const activeLoanPending = cumLoans - cumRepayments;
      const availableBalance  = cumDeposits - activeLoanPending;

      return {
        month:             row.month,
        month_label:       row.month_label,
        deposits:          parseFloat(row.deposits),
        deposit_count:     row.deposit_count,
        loans_issued:      parseFloat(row.loans_issued),
        loans_count:       row.loans_count,
        repayments:        parseFloat(row.repayments),
        repayment_count:   row.repayment_count,
        new_members:       row.new_members,
        cum_deposits:      cumDeposits,
        cum_loans:         cumLoans,
        cum_repayments:    cumRepayments,
        active_loan_pending: Math.max(0, activeLoanPending),
        available_balance:   availableBalance,
      };
    });

    // Grand totals
    const totals = {
      total_deposits:    cumDeposits,
      total_loans:       cumLoans,
      total_repayments:  cumRepayments,
      active_pending:    Math.max(0, cumLoans - cumRepayments),
      available_balance: cumDeposits - Math.max(0, cumLoans - cumRepayments),
    };

    res.json({ ledger, totals });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
