import { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatINR } from '../../utils/format';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { PiggyBank, Landmark, RefreshCcw, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend, Filler);

function SummaryCard({ label, value, color, icon }) {
  return (
    <div className="stat-card" style={{ '--accent': color }}>
      <div className="stat-icon" style={{ background: `${color}18` }}>{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ fontSize: 22, color }}>{value}</div>
    </div>
  );
}

export default function Reports() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/reports/monthly-ledger')
      .then(res => setData(res.data))
      .catch(err => {
        console.error(err);
        toast.error('Failed to load ledger');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!data) return null;

  const { ledger, totals } = data;

  const chartData = {
    labels: ledger.map(m => m.month_label),
    datasets: [
      {
        label: 'Deposits',
        data: ledger.map(m => m.deposits),
        backgroundColor: 'rgba(0, 200, 150, 0.7)',
        borderRadius: 4,
      },
      {
        label: 'Loans Issued',
        data: ledger.map(m => m.loans_issued),
        backgroundColor: 'rgba(255, 165, 2, 0.7)',
        borderRadius: 4,
      },
      {
        label: 'Repayments',
        data: ledger.map(m => m.repayments),
        backgroundColor: 'rgba(58, 142, 255, 0.7)',
        borderRadius: 4,
      }
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: '#9aacc5', font: { size: 12 } } },
      tooltip: { callbacks: { label: ctx => ` ${formatINR(ctx.parsed.y)}` } },
    },
    scales: {
      x: {
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: { color: '#9aacc5', font: { size: 11 } },
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: {
          color: '#9aacc5', font: { size: 11 },
          callback: v => '₹' + Number(v).toLocaleString('en-IN'),
        },
      },
    },
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Monthly Ledger</h1>
            <p className="page-subtitle">System-wide financial summary across all months</p>
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* System Totals */}
        <div className="stat-grid mb-24">
          <SummaryCard
            label="Total Deposits"
            value={formatINR(totals.total_deposits)}
            color="var(--color-success)"
            icon={<PiggyBank size={20} color="var(--color-success)" />}
          />
          <SummaryCard
            label="Total Loans Issued"
            value={formatINR(totals.total_loans)}
            color="var(--color-warning)"
            icon={<TrendingUp size={20} color="var(--color-warning)" />}
          />
          <SummaryCard
            label="Active Loan Pending"
            value={formatINR(totals.active_pending)}
            color="var(--color-danger)"
            icon={<RefreshCcw size={20} color="var(--color-danger)" />}
          />
          <SummaryCard
            label="Available System Balance"
            value={formatINR(totals.available_balance)}
            color="var(--color-primary)"
            icon={<Landmark size={20} color="var(--color-primary)" />}
          />
        </div>

        {/* Chart */}
        <div className="card mb-24">
          <div className="section-title mb-16">Monthly Cash Flow</div>
          {ledger.length === 0 ? (
            <div className="empty-state"><div className="empty-title">No data yet</div></div>
          ) : (
            <div className="chart-container" style={{ height: 300 }}>
              <Bar data={chartData} options={chartOptions} />
            </div>
          )}
        </div>

        {/* Ledger Table */}
        <div className="card" style={{ padding: 0 }}>
          <div className="section-header" style={{ padding: '20px 24px' }}>
            <div className="section-title">Month-wise Detailed Ledger</div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th style={{ textAlign: 'right' }}>Deposits</th>
                  <th style={{ textAlign: 'right' }}>Loans Issued</th>
                  <th style={{ textAlign: 'right' }}>Repayments</th>
                  <th style={{ textAlign: 'right' }}>Cumulative Deposits</th>
                  <th style={{ textAlign: 'right' }}>Active Loan Pending</th>
                  <th style={{ textAlign: 'right' }}>Available Balance</th>
                </tr>
              </thead>
              <tbody>
                {ledger.length === 0 ? (
                  <tr><td colSpan={7}><div className="empty-state"><div className="empty-icon">📊</div><div className="empty-title">No records</div></div></td></tr>
                ) : (
                  ledger.map(row => (
                    <tr key={row.month}>
                      <td><strong>{row.month_label}</strong></td>
                      <td style={{ textAlign: 'right' }} className="text-success fw-600">
                        {row.deposits > 0 ? `+${formatINR(row.deposits)}` : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }} className="text-warning fw-600">
                        {row.loans_issued > 0 ? `-${formatINR(row.loans_issued)}` : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }} className="text-info fw-600">
                        {row.repayments > 0 ? `+${formatINR(row.repayments)}` : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatINR(row.cum_deposits)}</td>
                      <td style={{ textAlign: 'right' }} className={row.active_loan_pending > 0 ? 'text-danger fw-600' : 'text-muted'}>
                        {formatINR(row.active_loan_pending)}
                      </td>
                      <td style={{ textAlign: 'right' }} className="text-primary fw-600">
                        {formatINR(row.available_balance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </>
  );
}
