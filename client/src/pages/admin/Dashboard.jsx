import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Tooltip, Legend, Filler
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import api from '../../services/api';
import { formatINR, formatDate, today } from '../../utils/format';
import { Menu, Users, PiggyBank, Landmark, Wallet, TrendingUp, AlertTriangle, CheckCircle, Calendar as CalendarIcon } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend, Filler);

function StatCard({ label, value, sub, accent, icon }) {
  return (
    <div className={`stat-card accent-${accent}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [alerts, setAlerts] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const currentMonthValue = today().slice(0, 7); // "YYYY-MM"
  const [selectedMonth, setSelectedMonth] = useState(currentMonthValue);
  const [fetchingMonth, setFetchingMonth] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/deposits/summary'),
      api.get('/deposits/chart/monthly'),
      api.get('/loans/alerts'),
    ]).then(([sumRes, chartRes, alertRes]) => {
      setSummary(sumRes.data);
      setChartData(chartRes.data);
      setAlerts(alertRes.data);
    }).finally(() => setLoading(false));
  }, []);

  const handleMonthChange = (e) => {
    const val = e.target.value;
    setSelectedMonth(val);
    setFetchingMonth(true);
    api.get(`/deposits/summary?month=${val}`).then(res => {
      setSummary(res.data);
    }).catch(err => {
      console.error(err);
    }).finally(() => setFetchingMonth(false));
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;

  // For the dropdown, use chartData months, plus make sure the selectedMonth is in there
  const availableMonths = [...chartData.map(d => d.month)];
  if (!availableMonths.includes(selectedMonth)) {
    availableMonths.push(selectedMonth);
  }
  // sort descending
  availableMonths.sort((a, b) => b.localeCompare(a));

  const lineData = {
    labels: chartData.map(d => {
      const [y, m] = d.month.split('-');
      return new Date(y, m - 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    }),
    datasets: [{
      label: 'Monthly Deposits',
      data: chartData.map(d => parseFloat(d.total)),
      borderColor: '#00c896',
      backgroundColor: 'rgba(0,200,150,0.08)',
      tension: 0.4,
      fill: true,
      pointBackgroundColor: '#00c896',
      pointRadius: 4,
    }],
  };

  const doughnutData = {
    labels: ['Available Balance', 'Active Loans Pending'],
    datasets: [{
      data: [
        Math.max(0, summary.available_balance),
        summary.active_loan_pending,
      ],
      backgroundColor: ['rgba(0,200,150,0.8)', 'rgba(255,71,87,0.7)'],
      borderColor: ['#00c896', '#ff4757'],
      borderWidth: 2,
    }],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9aacc5', font: { size: 11 } } },
      y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9aacc5', font: { size: 11 }, callback: v => '₹' + (v/1000).toFixed(0) + 'k' } },
    },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#9aacc5', font: { size: 12 }, padding: 16 } },
      tooltip: { callbacks: { label: ctx => ' ' + formatINR(ctx.parsed) } },
    },
    cutout: '70%',
  };

  const totalAlerts = (alerts?.overdue?.length || 0) + (alerts?.nearing_due?.length || 0);

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Dashboard</h1>
            <p className="page-subtitle">Kenz Financial Support Scheme — Overview</p>
          </div>
          <div className="flex gap-16 items-center">
            {totalAlerts > 0 && (
              <span className="badge badge-danger">⚠ {totalAlerts} Alert{totalAlerts > 1 ? 's' : ''}</span>
            )}
          </div>
        </div>
      </div>

      <div className="page-body">
        {/* Stat Cards */}
        <div className="stat-grid mb-24">
          <StatCard
            label="Total Members"
            value={summary.total_members}
            sub="Active members"
            accent="blue"
            icon={<Users size={22} color="#3a8eff" />}
          />
          <StatCard
            label="Total Deposits (Thrift)"
            value={formatINR(summary.total_deposits)}
            sub={fetchingMonth ? 'Loading...' : `In ${selectedMonth}: ${formatINR(summary.month_deposits)}`}
            accent="green"
            icon={<PiggyBank size={22} color="#00c896" />}
          />
          <StatCard
            label="Total Loaned Out"
            value={formatINR(summary.total_active_loans)}
            sub={fetchingMonth ? 'Loading...' : `In ${selectedMonth}: ${formatINR(summary.month_loans)}`}
            accent="orange"
            icon={<Landmark size={22} color="#ffa502" />}
          />
          <StatCard
            label="Available Balance"
            value={formatINR(summary.available_balance)}
            sub="Deposits − Active Loan Pending"
            accent={summary.available_balance >= 0 ? 'green' : 'red'}
            icon={<Wallet size={22} color={summary.available_balance >= 0 ? '#00c896' : '#ff4757'} />}
          />
        </div>

        {/* Charts row */}
        <div className="grid-2 mb-24">
          <div className="card">
            <div className="section-header mb-16">
              <div>
                <div className="section-title">Deposit Growth</div>
                <div className="section-subtitle">Last 12 months</div>
              </div>
              <TrendingUp size={18} color="#00c896" />
            </div>
            <div className="chart-container">
              <Line data={lineData} options={chartOptions} />
            </div>
          </div>

          <div className="card">
            <div className="section-header mb-16">
              <div>
                <div className="section-title">Fund Distribution</div>
                <div className="section-subtitle">Available vs. Loaned</div>
              </div>
            </div>
            <div className="chart-container">
              <Doughnut data={doughnutData} options={doughnutOptions} />
            </div>
          </div>
        </div>

        {/* Monthly Summary + Alerts */}
        <div className="grid-2">
          {/* Monthly Summary */}
          <div className="card">
            <div className="section-header mb-16">
              <div className="section-title">📅 Monthly Activity</div>
              <select 
                className="form-control" 
                style={{ width: 'auto', padding: '6px 32px 6px 12px', fontSize: 13 }}
                value={selectedMonth}
                onChange={handleMonthChange}
                disabled={fetchingMonth}
              >
                {availableMonths.map(m => {
                  const [y, mo] = m.split('-');
                  const label = new Date(y, mo - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
                  return <option key={m} value={m}>{label}</option>;
                })}
              </select>
            </div>
            
            <div className="table-wrap" style={{ opacity: fetchingMonth ? 0.5 : 1, transition: 'opacity 0.2s' }}>
              <table>
                <tbody>
                  <tr>
                    <td>Deposits Collected</td>
                    <td style={{ textAlign: 'right' }}><strong className="text-success">{formatINR(summary.month_deposits)}</strong></td>
                  </tr>
                  <tr>
                    <td>Loans Issued</td>
                    <td style={{ textAlign: 'right' }}><strong className="text-warning">{formatINR(summary.month_loans)}</strong></td>
                  </tr>
                  <tr>
                    <td>Repayments Received</td>
                    <td style={{ textAlign: 'right' }}><strong className="text-success">{formatINR(summary.month_repayments)}</strong></td>
                  </tr>
                  <tr>
                    <td>Active Loan Pending (Overall)</td>
                    <td style={{ textAlign: 'right' }}><strong className="text-danger">{formatINR(summary.active_loan_pending)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Alerts */}
          <div className="card">
            <div className="section-title mb-16">⚠️ Alerts</div>
            {alerts?.overdue?.length > 0 && alerts.overdue.map(l => (
              <div key={l.id} className="alert-item danger">
                <span className="alert-icon">🔴</span>
                <div className="alert-text">
                  <strong>{l.name}</strong> ({l.account_number}) — Loan overdue since {formatDate(l.due_date)}.<br />
                  Pending: <strong>{formatINR(l.pending)}</strong>
                </div>
              </div>
            ))}
            {alerts?.nearing_due?.length > 0 && alerts.nearing_due.map(l => (
              <div key={l.id} className="alert-item warning">
                <span className="alert-icon">🟡</span>
                <div className="alert-text">
                  <strong>{l.name}</strong> — Loan due on {formatDate(l.due_date)}.<br />
                  Pending: <strong>{formatINR(l.pending)}</strong>
                </div>
              </div>
            ))}
            {alerts?.eligible_for_loan?.length > 0 && (
              <div className="alert-item info">
                <span className="alert-icon">✅</span>
                <div className="alert-text">
                  <strong>{alerts.eligible_for_loan.length} member{alerts.eligible_for_loan.length > 1 ? 's' : ''}</strong> eligible for a loan.{' '}
                  <Link to="/admin/loans" style={{ color: '#3a8eff' }}>Review →</Link>
                </div>
              </div>
            )}
            {totalAlerts === 0 && (!alerts?.eligible_for_loan?.length) && (
              <div className="empty-state" style={{ padding: '30px 0' }}>
                <div className="empty-icon">✅</div>
                <div className="empty-title">All Clear!</div>
                <div className="empty-desc">No pending alerts.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
