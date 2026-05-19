import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { formatINR, formatDate } from '../../utils/format';
import toast from 'react-hot-toast';
import { LogOut, BookOpen, CreditCard } from 'lucide-react';

export default function Passbook() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('thrift'); // 'thrift' | 'loans'

  useEffect(() => {
    if (!user?.memberId) {
      toast.error('Session error, please login again');
      logout();
      navigate('/login');
      return;
    }
    Promise.all([
      api.get(`/members/${user.memberId}`),
      api.get(`/members/${user.memberId}/monthly`),
    ])
      .then(([profileRes, monthlyRes]) => {
        setProfile(profileRes.data);
        setMonthly(monthlyRes.data);
      })
      .catch(() => toast.error('Failed to load passbook'))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!profile) return null;

  const { member, total_deposits, active_loan, pending_amount, loans, deposits_history } = profile;
  const repayments = monthly?.repayments || [];

  // Build thrift transaction list (deposits only)
  const thriftTxns = deposits_history
    .map(d => ({
      id: `dep-${d.id}`,
      date: d.date,
      description: `Deposit${d.note ? ` — ${d.note}` : ''}`,
      amount: parseFloat(d.amount),
    }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  // Build loan repayment rows enriched with loan info and running pending
  const loanMap = {};
  loans.forEach(l => {
    loanMap[l.id] = {
      loan_amount: parseFloat(l.loan_amount),
      approved_date: l.approved_date,
      status: l.status,
      note: l.note,
    };
  });

  // Sort repayments newest first
  const repaymentRows = [...repayments]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .map(r => {
      const loan = loanMap[r.loan_id] || {};
      const totalRepaidForLoan = repayments
        .filter(x => x.loan_id === r.loan_id)
        .reduce((s, x) => s + parseFloat(x.amount), 0);
      const pending = (loan.loan_amount || 0) - totalRepaidForLoan;
      return {
        id: r.id,
        date: r.date,
        month: r.month,
        amount: parseFloat(r.amount),
        note: r.note,
        loan_id: r.loan_id,
        loan_amount: loan.loan_amount,
        loan_note: loan.note,
        loan_status: loan.status,
        pending_after: Math.max(0, pending),
      };
    });

  const hasLoans = loans.length > 0;

  return (
    <div className="passbook-shell">
      {/* Header */}
      <div className="passbook-header">
        <div className="flex items-center gap-16">
          <div className="logo-icon" style={{ width: 36, height: 36, fontSize: 18 }}>🏦</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Kenz Financial</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>Member Passbook</div>
          </div>
        </div>
        <div className="flex items-center gap-16">
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 600 }}>{member.name}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>{member.account_number}</div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      <div className="passbook-body">
        {/* Summary Cards */}
        <div className="stat-grid mb-24">
          <div className="stat-card accent-green">
            <div className="stat-icon"><span>💰</span></div>
            <div className="stat-label">Total Deposits (Thrift)</div>
            <div className="passbook-amount-deposit">{formatINR(total_deposits)}</div>
            <div className="stat-sub">Member since {formatDate(member.join_date)}</div>
          </div>

          {active_loan ? (
            <div className="stat-card accent-orange">
              <div className="stat-icon"><span>🏦</span></div>
              <div className="stat-label">Active Loan</div>
              <div className="stat-value">{formatINR(active_loan.loan_amount)}</div>
              <div className="stat-sub">Due: {formatDate(active_loan.due_date)}</div>
            </div>
          ) : (
            <div className="stat-card accent-blue">
              <div className="stat-icon"><span>🏦</span></div>
              <div className="stat-label">Loan Status</div>
              <div className="stat-value" style={{ fontSize: 20, color: 'var(--color-success)' }}>No Active Loan</div>
              <div className="stat-sub">You are eligible to apply</div>
            </div>
          )}

          <div className="stat-card accent-red">
            <div className="stat-icon"><span>⏳</span></div>
            <div className="stat-label">Pending Repayment</div>
            <div className={pending_amount > 0 ? 'passbook-amount-pending' : 'stat-value'}
              style={pending_amount <= 0 ? { color: 'var(--color-success)', fontSize: 24 } : {}}>
              {pending_amount > 0 ? formatINR(pending_amount) : 'All Clear ✓'}
            </div>
            {active_loan && <div className="stat-sub">Out of {formatINR(active_loan.loan_amount)}</div>}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 0, borderBottom: '2px solid var(--color-border)' }}>
          <button
            id="tab-thrift"
            onClick={() => setActiveTab('thrift')}
            style={{
              padding: '10px 24px',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === 'thrift' ? '2px solid var(--color-primary)' : '2px solid transparent',
              marginBottom: -2,
              color: activeTab === 'thrift' ? 'var(--color-primary)' : 'var(--color-text-2)',
              fontWeight: activeTab === 'thrift' ? 700 : 400,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 14,
              transition: 'all 0.15s',
            }}
          >
            <BookOpen size={15} /> Thrift History
          </button>
          {hasLoans && (
            <button
              id="tab-loans"
              onClick={() => setActiveTab('loans')}
              style={{
                padding: '10px 24px',
                background: 'none',
                border: 'none',
                borderBottom: activeTab === 'loans' ? '2px solid var(--color-primary)' : '2px solid transparent',
                marginBottom: -2,
                color: activeTab === 'loans' ? 'var(--color-primary)' : 'var(--color-text-2)',
                fontWeight: activeTab === 'loans' ? 700 : 400,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 14,
                transition: 'all 0.15s',
              }}
            >
              <CreditCard size={15} /> Loan Repayments
              {repaymentRows.length > 0 && (
                <span style={{
                  background: 'var(--color-primary)',
                  color: '#fff',
                  borderRadius: 99,
                  fontSize: 11,
                  padding: '1px 7px',
                  fontWeight: 600,
                }}>
                  {repaymentRows.length}
                </span>
              )}
            </button>
          )}
        </div>

        {/* ── Thrift Tab ── */}
        {activeTab === 'thrift' && (
          <div className="card" style={{ padding: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <div className="section-header" style={{ padding: '20px 24px' }}>
              <div>
                <div className="section-title">
                  <BookOpen size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                  Transaction History
                </div>
                <div className="section-subtitle">Your complete thrift deposit record</div>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {thriftTxns.length === 0 ? (
                    <tr>
                      <td colSpan={4}>
                        <div className="empty-state">
                          <div className="empty-icon">📒</div>
                          <div className="empty-title">No transactions yet</div>
                          <div className="empty-desc">Contact the admin to get started.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    thriftTxns.map(t => (
                      <tr key={t.id}>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDate(t.date)}</td>
                        <td>{t.description}</td>
                        <td><span className="badge badge-success">⬆ Deposit</span></td>
                        <td style={{ textAlign: 'right' }}>
                          <strong className="text-success">+{formatINR(t.amount)}</strong>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Loan Repayments Tab ── */}
        {activeTab === 'loans' && hasLoans && (
          <div className="card" style={{ padding: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 }}>
            <div className="section-header" style={{ padding: '20px 24px' }}>
              <div>
                <div className="section-title">
                  <CreditCard size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                  Loan Repayment History
                </div>
                <div className="section-subtitle">Month-wise repayment record for all your loans</div>
              </div>
            </div>

            {/* Loan summary cards */}
            <div style={{ padding: '0 24px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {loans.map(l => {
                const repaid = parseFloat(l.total_repaid) || 0;
                const pending = Math.max(0, parseFloat(l.loan_amount) - repaid);
                const progress = Math.min(100, (repaid / parseFloat(l.loan_amount)) * 100);
                return (
                  <div key={l.id} style={{
                    background: 'var(--color-surface-2)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 12,
                    padding: '16px 20px',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 16 }}>{formatINR(l.loan_amount)}</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-3)', marginTop: 2 }}>
                          Approved {formatDate(l.approved_date)} · Due {formatDate(l.due_date)}
                          {l.note && ` · ${l.note}`}
                        </div>
                      </div>
                      <span className={`badge badge-${l.status === 'active' ? 'warning' : 'success'}`}>
                        {l.status === 'active' ? 'Active' : 'Closed'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 24, marginBottom: 10, fontSize: 13 }}>
                      <div><span style={{ color: 'var(--color-text-3)' }}>Repaid: </span>
                        <strong className="text-success">{formatINR(repaid)}</strong></div>
                      <div><span style={{ color: 'var(--color-text-3)' }}>Pending: </span>
                        <strong className={pending > 0 ? 'text-danger' : 'text-success'}>
                          {pending > 0 ? formatINR(pending) : 'Fully Paid ✓'}
                        </strong>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div style={{ background: 'var(--color-border)', borderRadius: 99, height: 6, overflow: 'hidden' }}>
                      <div style={{
                        width: `${progress}%`,
                        height: '100%',
                        background: progress >= 100 ? 'var(--color-success)' : 'var(--color-primary)',
                        borderRadius: 99,
                        transition: 'width 0.4s ease',
                      }} />
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--color-text-3)', marginTop: 4 }}>
                      {progress.toFixed(0)}% repaid
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Repayment transactions table */}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Date Paid</th>
                    <th>Loan</th>
                    <th>Note</th>
                    <th style={{ textAlign: 'right' }}>Amount Paid</th>
                    <th style={{ textAlign: 'right' }}>Still Pending</th>
                  </tr>
                </thead>
                <tbody>
                  {repaymentRows.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="empty-state">
                          <div className="empty-icon">🏦</div>
                          <div className="empty-title">No repayments recorded yet</div>
                          <div className="empty-desc">Repayments will appear here once recorded by admin.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    repaymentRows.map(r => (
                      <tr key={r.id}>
                        <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {r.month
                            ? new Date(r.month + '-01').toLocaleString('en', { month: 'short', year: 'numeric' })
                            : '—'}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.date)}</td>
                        <td>
                          <span style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
                            Loan #{r.loan_id} · {formatINR(r.loan_amount)}
                          </span>
                        </td>
                        <td style={{ color: 'var(--color-text-2)', fontSize: 13 }}>{r.note || '—'}</td>
                        <td style={{ textAlign: 'right' }}>
                          <strong className="text-success">+{formatINR(r.amount)}</strong>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <strong className={r.pending_after > 0 ? 'text-danger' : 'text-success'}>
                            {r.pending_after > 0 ? formatINR(r.pending_after) : 'Nil ✓'}
                          </strong>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div style={{ textAlign: 'center', marginTop: 40, color: 'var(--color-text-3)', fontSize: 12 }}>
          Kenz Financial Support Scheme — This is an official digital passbook. © {new Date().getFullYear()}
        </div>
      </div>
    </div>
  );
}
