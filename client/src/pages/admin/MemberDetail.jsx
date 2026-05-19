import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement,
  LineElement, Tooltip, Legend, Filler,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import api from '../../services/api';
import { formatINR, formatDate, monthsSince } from '../../utils/format';
import toast from 'react-hot-toast';
import {
  ArrowLeft, PiggyBank, Landmark, Calendar,
  TrendingUp, CheckCircle, XCircle, AlertTriangle, Clock, Plus,
} from 'lucide-react';

import { today } from '../../utils/format';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend, Filler);

const MIN_MONTHLY = 500; // minimum monthly deposit

// ── Add Deposit Modal ───────────────────────────────────────────────────────
function AddDepositModal({ member, onClose, onAdded }) {
  const [form, setForm] = useState({ amount: MIN_MONTHLY, date: today(), note: '' });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/deposits', { member_id: member.id, ...form });
      toast.success('Deposit recorded successfully!');
      onAdded();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add deposit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Add Deposit</h2>
            <div className="text-sm text-muted">For {member.name} ({member.account_number})</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="form-group">
              <label className="form-label">Amount (₹) *</label>
              <input type="number" className="form-control" value={form.amount}
                onChange={e => set('amount', e.target.value)} required min="1" step="any" />
              {form.amount < MIN_MONTHLY && (
                <div className="text-warning text-xs mt-4">Note: Minimum recommended is ₹{MIN_MONTHLY}</div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input type="date" className="form-control" value={form.date}
                onChange={e => set('date', e.target.value)} required max={today()} />
            </div>
            <div className="form-group">
              <label className="form-label">Note</label>
              <input type="text" className="form-control" placeholder="Optional" value={form.note}
                onChange={e => set('note', e.target.value)} />
            </div>
            <div className="flex gap-16 mt-24">
              <button type="button" className="btn btn-ghost w-full" onClick={onClose} disabled={loading}>Cancel</button>
              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'Saving…' : '✓ Save Deposit'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Edit Deposit Modal ───────────────────────────────────────────────────────
function EditDepositModal({ member, deposit, onClose, onEdited }) {
  const [form, setForm] = useState({
    amount: deposit.amount,
    date: deposit.date.substring(0, 10),
    note: deposit.note || ''
  });
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }

    setLoading(true);
    try {
      await api.put(`/deposits/${deposit.id}`, form);
      toast.success('Deposit updated successfully!');
      onEdited();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update deposit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Edit Deposit</h2>
            <div className="text-sm text-muted">For {member.name} ({member.account_number})</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {step === 1 ? (
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input type="number" className="form-control" value={form.amount}
                  onChange={e => set('amount', e.target.value)} required min="1" step="any" />
              </div>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input type="date" className="form-control" value={form.date}
                  onChange={e => set('date', e.target.value)} required max={today()} />
              </div>
              <div className="form-group">
                <label className="form-label">Note</label>
                <input type="text" className="form-control" placeholder="Optional" value={form.note}
                  onChange={e => set('note', e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 24 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose} disabled={loading}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
                  Next →
                </button>
              </div>
            </form>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <AlertTriangle size={48} color="var(--color-warning)" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: 18, marginBottom: 12 }}>Are you sure you want to save these changes?</h3>
              <p className="text-muted text-sm mb-24">
                You are about to edit an existing transaction. This action will be recorded in the system audit logs.
              </p>

              <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setStep(1)} disabled={loading}>← Back to Edit</button>
                <button type="button" className="btn btn-danger" onClick={submit} disabled={loading}>
                  {loading ? 'Saving…' : '✓ Yes, Save Changes'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Add Withdrawal Modal ───────────────────────────────────────────────────────
function AddWithdrawalModal({ member, onClose, onAdded }) {
  const [form, setForm] = useState({ amount: '', date: today(), note: '' });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/withdrawals', { member_id: member.id, ...form });
      toast.success('Withdrawal recorded successfully!');
      onAdded();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add withdrawal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Withdraw Deposit</h2>
            <div className="text-sm text-muted">For {member.name} ({member.account_number})</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="form-group">
              <label className="form-label">Amount (₹) *</label>
              <input type="number" className="form-control" value={form.amount}
                onChange={e => set('amount', e.target.value)} required min="1" step="any" />
            </div>
            <div className="form-group">
              <label className="form-label">Date *</label>
              <input type="date" className="form-control" value={form.date}
                onChange={e => set('date', e.target.value)} required max={today()} />
            </div>
            <div className="form-group">
              <label className="form-label">Note</label>
              <input type="text" className="form-control" placeholder="Optional" value={form.note}
                onChange={e => set('note', e.target.value)} />
            </div>
            <div className="flex gap-16 mt-24">
              <button type="button" className="btn btn-ghost w-full" onClick={onClose} disabled={loading}>Cancel</button>
              <button type="submit" className="btn btn-danger w-full" disabled={loading}>
                {loading ? 'Saving…' : '✓ Save Withdrawal'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Edit Withdrawal Modal ───────────────────────────────────────────────────────
function EditWithdrawalModal({ member, withdrawal, onClose, onEdited }) {
  const [form, setForm] = useState({
    amount: withdrawal.amount,
    date: withdrawal.date.substring(0, 10),
    note: withdrawal.note || ''
  });
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }

    setLoading(true);
    try {
      await api.put(`/withdrawals/${withdrawal.id}`, form);
      toast.success('Withdrawal updated successfully!');
      onEdited();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update withdrawal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">Edit Withdrawal</h2>
            <div className="text-sm text-muted">For {member.name} ({member.account_number})</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {step === 1 ? (
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input type="number" className="form-control" value={form.amount}
                  onChange={e => set('amount', e.target.value)} required min="1" step="any" />
              </div>
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input type="date" className="form-control" value={form.date}
                  onChange={e => set('date', e.target.value)} required max={today()} />
              </div>
              <div className="form-group">
                <label className="form-label">Note</label>
                <input type="text" className="form-control" placeholder="Optional" value={form.note}
                  onChange={e => set('note', e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 24 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose} disabled={loading}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
                  Next →
                </button>
              </div>
            </form>
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <AlertTriangle size={48} color="var(--color-warning)" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: 18, marginBottom: 12 }}>Are you sure you want to save these changes?</h3>
              <p className="text-muted text-sm mb-24">
                You are about to edit an existing transaction. This action will be recorded in the system audit logs.
              </p>

              <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setStep(1)} disabled={loading}>← Back to Edit</button>
                <button type="button" className="btn btn-danger" onClick={submit} disabled={loading}>
                  {loading ? 'Saving…' : '✓ Yes, Save Changes'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Exit Member Modal ──────────────────────────────────────────────────────────
function ExitMemberModal({ profile, onClose, onSuccess }) {
  const { member, active_loan, total_deposits } = profile;
  const [withdrawDeposits, setWithdrawDeposits] = useState(total_deposits > 0);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.patch(`/members/${member.id}/status`, { status: 'exited' });
      if (withdrawDeposits && total_deposits > 0) {
        await api.post('/withdrawals', {
          member_id: member.id,
          amount: total_deposits,
          date: today(),
          note: 'Account Closed / Exited'
        });
      }
      toast.success('Member account exited successfully');
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to exit account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title" style={{ color: 'var(--color-danger)' }}>Exit Member Account</h2>
            <div className="text-sm text-muted">For {member.name} ({member.account_number})</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            {active_loan && (
              <div style={{ background: 'rgba(255,71,87,0.1)', border: '1px solid var(--color-danger)', padding: 16, borderRadius: 8, marginBottom: 20 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <AlertTriangle size={24} color="var(--color-danger)" />
                  <div>
                    <h4 style={{ color: 'var(--color-danger)', margin: '0 0 4px' }}>Warning: Active Loan</h4>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-2)' }}>
                      This member has an active loan. Closing the account will not automatically cancel the loan.
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            <p style={{ marginBottom: 20, fontSize: 14 }}>
              Are you sure you want to mark this member as <strong>Exited</strong>? They will no longer be active.
            </p>

            {total_deposits > 0 && (
              <div style={{ background: 'var(--color-surface-2)', padding: 16, borderRadius: 8, marginBottom: 24 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}>
                  <input type="checkbox" checked={withdrawDeposits} onChange={e => setWithdrawDeposits(e.target.checked)} style={{ width: 18, height: 18 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>Withdraw all current deposits</div>
                    <div className="text-sm text-muted">Automatically record a withdrawal of {formatINR(total_deposits)}</div>
                  </div>
                </label>
              </div>
            )}

            <div className="flex gap-16">
              <button type="button" className="btn btn-ghost w-full" onClick={onClose} disabled={loading}>Cancel</button>
              <button type="submit" className="btn btn-danger w-full" disabled={loading}>
                {loading ? 'Processing…' : '✓ Yes, Exit Account'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Add Repayment Modal ──────────────────────────────────────────────────────
function AddRepaymentModal({ member, loan, pendingAmount, onClose, onAdded }) {
  const [form, setForm] = useState({ amount: '', date: today(), note: '' });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/repayments', {
        loan_id: loan.id,
        amount: form.amount,
        date: form.date,
        note: form.note
      });
      toast.success('Repayment recorded successfully');
      onAdded();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record repayment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">New Repayment</h2>
            <div className="text-sm text-muted">For {member.name}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="form-group">
              <label className="form-label">Repayment Amount (₹)</label>
              <input type="number" className="form-control" placeholder="e.g. 500"
                value={form.amount} onChange={e => set('amount', e.target.value)}
                required min={1} max={pendingAmount} step="0.01" autoFocus />
              <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                Maximum: {formatINR(pendingAmount)}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Date</label>
              <input type="date" className="form-control"
                value={form.date} onChange={e => set('date', e.target.value)} required />
            </div>
            <div className="form-group">
              <label className="form-label">Note</label>
              <input className="form-control" placeholder="Optional notes"
                value={form.note} onChange={e => set('note', e.target.value)} />
            </div>
            <div className="flex gap-16">
              <button type="button" className="btn btn-ghost w-full" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'Saving…' : 'Save Repayment'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, sub, color, icon }) {
  return (
    <div className="stat-card" style={{ '--accent': color }}>
      <div className="stat-icon" style={{ background: `${color}18` }}>{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ fontSize: 22, color }}>{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export default function MemberDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'monthly' | 'loans'
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [showWithdrawalModal, setShowWithdrawalModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [showRepaymentModal, setShowRepaymentModal] = useState(false);
  const [editingDeposit, setEditingDeposit] = useState(null);
  const [editingWithdrawal, setEditingWithdrawal] = useState(null);

  const fetchProfileData = () => {
    setLoading(true);
    Promise.all([
      api.get(`/members/${id}`),
      api.get(`/members/${id}/monthly`),
    ]).then(([profileRes, monthlyRes]) => {
      setProfile(profileRes.data);
      setMonthly(monthlyRes.data);
    }).catch(() => {
      toast.error('Failed to load member');
      navigate('/admin/members');
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchProfileData();
  }, [id]);

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!profile || !monthly) return null;

  const { member, total_deposits, eligibility, active_loan, pending_amount, loans } = profile;
  const { monthly: monthlyData, transactions, repayments } = monthly;

  // Bar chart for monthly deposits
  const barData = {
    labels: monthlyData.map(m => m.month_label),
    datasets: [
      {
        label: 'Monthly Deposit',
        data: monthlyData.map(m => m.total),
        backgroundColor: monthlyData.map(m =>
          m.total >= MIN_MONTHLY ? 'rgba(0,200,150,0.75)' : 'rgba(255,71,87,0.65)'
        ),
        borderColor: monthlyData.map(m =>
          m.total >= MIN_MONTHLY ? '#00c896' : '#ff4757'
        ),
        borderWidth: 2,
        borderRadius: 6,
      },
      {
        label: `Minimum (₹${MIN_MONTHLY.toLocaleString('en-IN')})`,
        data: monthlyData.map(() => MIN_MONTHLY),
        type: 'line',
        borderColor: 'rgba(255,165,2,0.7)',
        borderDash: [6, 4],
        borderWidth: 2,
        pointRadius: 0,
        fill: false,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#9aacc5', font: { size: 12 } },
      },
      tooltip: {
        callbacks: {
          label: ctx => ` ${formatINR(ctx.parsed.y)}`,
        },
      },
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

  const missedMonths = monthlyData.filter(m => m.total < MIN_MONTHLY).length;
  const onTimeMonths = monthlyData.filter(m => m.total >= MIN_MONTHLY).length;
  const totalMonths = monthlyData.length;

  const tabs = [
    { key: 'overview', label: '📊 Overview' },
    { key: 'monthly', label: '📅 Deposit Ledger' },
    { key: 'loans', label: '🏦 Loans & Repayments' },
  ];

  return (
    <>
      {/* Page Header */}
      <div className="page-header">
        <div className="page-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => navigate('/admin/members')}
              style={{ gap: 6 }}
            >
              <ArrowLeft size={15} /> Back
            </button>
            <div>
              <h1 className="page-title">{member.name}</h1>
              <div style={{ display: 'flex', gap: 10, marginTop: 4, alignItems: 'center' }}>
                <span className="badge badge-neutral">{member.account_number}</span>
                <span className={`badge badge-${member.status === 'active' ? 'success' : 'neutral'}`}>
                  {member.status}
                </span>
                <span className="text-xs text-muted">
                  Member since {formatDate(member.join_date)} · {monthsSince(member.join_date)} months
                </span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {member.status === 'active' && (
              <>
                <button className="btn btn-ghost" onClick={() => setShowWithdrawalModal(true)}>
                  Withdraw
                </button>
                <button className="btn btn-primary" onClick={() => setShowDepositModal(true)}>
                  <Plus size={16} /> New Deposit
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, padding: '0 32px', borderTop: '1px solid var(--color-border)', marginTop: 16 }}>
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: `2px solid ${activeTab === t.key ? 'var(--color-primary)' : 'transparent'}`,
                color: activeTab === t.key ? 'var(--color-primary)' : 'var(--color-text-3)',
                fontFamily: 'Inter, sans-serif',
                fontWeight: 600,
                fontSize: 13,
                padding: '12px 16px',
                cursor: 'pointer',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="page-body">

        {/* ── OVERVIEW TAB ───────────────────────────────────────────── */}
        {activeTab === 'overview' && (
          <>
            {/* Summary Cards */}
            <div className="stat-grid mb-24">
              <SummaryCard
                label="Total Deposits"
                value={formatINR(total_deposits)}
                sub={`Across ${totalMonths} month${totalMonths !== 1 ? 's' : ''}`}
                color="var(--color-success)"
                icon={<PiggyBank size={20} color="var(--color-success)" />}
              />
              <SummaryCard
                label="Active Loan"
                value={active_loan ? formatINR(active_loan.loan_amount) : 'None'}
                sub={active_loan ? `Approved ${formatDate(active_loan.approved_date)}` : 'No active loan'}
                color={active_loan ? 'var(--color-warning)' : 'var(--color-success)'}
                icon={<Landmark size={20} color={active_loan ? 'var(--color-warning)' : 'var(--color-success)'} />}
              />
              <SummaryCard
                label="Active Loan Pending"
                value={pending_amount > 0 ? formatINR(pending_amount) : 'None'}
                sub={active_loan ? `Due ${formatDate(active_loan.due_date)}` : 'No active loan'}
                color={pending_amount > 0 ? 'var(--color-danger)' : 'var(--color-success)'}
                icon={<AlertTriangle size={20} color={pending_amount > 0 ? 'var(--color-danger)' : 'var(--color-success)'} />}
              />
              <SummaryCard
                label="Max Eligible Loan"
                value={formatINR(eligibility.max_loan_amount)}
                sub="3× total deposits"
                color="var(--color-info)"
                icon={<TrendingUp size={20} color="var(--color-info)" />}
              />
            </div>

            {/* Deposit Bar Chart */}
            <div className="card mb-24">
              <div className="section-header mb-16">
                <div>
                  <div className="section-title">Monthly Deposit Chart</div>
                  <div className="section-subtitle">
                    Green = met minimum (₹{MIN_MONTHLY.toLocaleString('en-IN')}+) · Red = below minimum · Orange line = minimum threshold
                  </div>
                </div>
              </div>
              {monthlyData.length === 0 ? (
                <div className="empty-state"><div className="empty-icon">📊</div><div className="empty-title">No deposits yet</div></div>
              ) : (
                <div className="chart-container" style={{ height: 260 }}>
                  <Bar data={barData} options={barOptions} />
                </div>
              )}
            </div>

            {/* Loan Eligibility */}
            <div className="card mb-24">
              <div className="section-title mb-16">Loan Eligibility Status</div>
              <div className={`rule-check ${eligibility.membership_ok ? 'pass' : 'fail'}`}>
                <span className="icon">{eligibility.membership_ok ? '✅' : '❌'}</span>
                <span className="label">Membership ≥ 6 months</span>
                <span className="value">{eligibility.months_joined} months</span>
              </div>
              <div className={`rule-check ${eligibility.no_active_loan ? 'pass' : 'fail'}`}>
                <span className="icon">{eligibility.no_active_loan ? '✅' : '❌'}</span>
                <span className="label">No active loan</span>
                <span className="value">{eligibility.no_active_loan ? 'Clear' : 'Has active loan'}</span>
              </div>
              <div className={`rule-check ${total_deposits > 0 ? 'pass' : 'fail'}`}>
                <span className="icon">{total_deposits > 0 ? '✅' : '❌'}</span>
                <span className="label">Has deposits (3× = max loan)</span>
                <span className="value">{formatINR(total_deposits)} → max {formatINR(eligibility.max_loan_amount)}</span>
              </div>
              <div className="divider" />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {eligibility.is_eligible
                  ? <><CheckCircle size={20} color="var(--color-success)" /><span className="text-success fw-600">Eligible — can apply for a loan</span></>
                  : <><XCircle size={20} color="var(--color-danger)" /><span className="text-danger fw-600">Not eligible right now</span></>
                }
              </div>
            </div>

            {/* Member Info */}
            <div className="card">
              <div className="section-header mb-16">
                <div className="section-title">Member Information</div>
                {member.status === 'active' && (
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--color-danger)' }} onClick={() => setShowExitModal(true)}>
                    Exit Account
                  </button>
                )}
              </div>
              <div className="grid-2" style={{ gap: 12 }}>
                {[
                  { label: 'Full Name', value: member.name },
                  { label: 'Account Number', value: member.account_number },
                  { label: 'Phone', value: member.phone || '—' },
                  { label: 'Join Date', value: formatDate(member.join_date) },
                  { label: 'Address', value: member.address || '—' },
                  { label: 'Status', value: member.status.toUpperCase() },
                ].map(f => (
                  <div key={f.label} style={{ padding: '10px 14px', background: 'var(--color-surface-2)', borderRadius: 8 }}>
                    <div className="text-xs text-muted mb-4">{f.label}</div>
                    <div className="fw-600">{f.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── DEPOSIT LEDGER TAB ───────────────────────────────────── */}
        {activeTab === 'monthly' && (() => {
          const sortedTxns = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
          let runTotal = 0;
          const txnsWithRunning = sortedTxns.map(t => {
            if (t.type === 'deposit') {
              runTotal += parseFloat(t.amount);
            } else {
              runTotal -= parseFloat(t.amount);
            }
            return { ...t, running_total: runTotal };
          }).reverse();

          return (
            <div className="card mb-24" style={{ padding: 0 }}>
              <div className="section-header" style={{ padding: '20px 24px 0' }}>
                <div>
                  <div className="section-title">All Ledger Transactions</div>
                  <div className="section-subtitle">
                    Minimum required per month: <strong style={{ color: 'var(--color-warning)' }}>₹{MIN_MONTHLY.toLocaleString('en-IN')}</strong>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="text-xs text-muted">Total Deposited</div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: 'var(--color-success)' }}>{formatINR(total_deposits)}</div>
                </div>
              </div>
              <div className="table-wrap" style={{ marginTop: 16 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Note</th>
                      <th style={{ textAlign: 'right' }}>Running Total</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {txnsWithRunning.length === 0 ? (
                      <tr><td colSpan={6}>
                        <div className="empty-state"><div className="empty-icon">📅</div><div className="empty-title">No deposits recorded yet</div></div>
                      </td></tr>
                    ) : (
                      txnsWithRunning.map(t => (
                        <tr key={t.id}>
                          <td><strong>{t.month}</strong></td>
                          <td className="text-muted">{formatDate(t.date)}</td>
                          <td>
                            <span className={`badge badge-${t.type === 'deposit' ? 'success' : 'danger'}`}>
                              {t.type === 'deposit' ? 'Deposit' : 'Withdrawal'}
                            </span>
                          </td>
                          <td>
                            <strong className={t.type === 'deposit' ? 'text-success' : 'text-danger'}>
                              {t.type === 'deposit' ? '+' : '-'}{formatINR(t.amount)}
                            </strong>
                          </td>
                          <td className="text-muted text-sm">{t.note || '—'}</td>
                          <td style={{ textAlign: 'right' }}>
                            <strong>{formatINR(t.running_total)}</strong>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button className="btn btn-ghost btn-sm" onClick={() => {
                              if (t.type === 'deposit') setEditingDeposit(t);
                              else setEditingWithdrawal(t);
                            }}>Edit</button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {txnsWithRunning.length > 0 && (
                    <tfoot>
                      <tr style={{ borderTop: '2px solid var(--color-border-2)', background: 'var(--color-surface-2)' }}>
                        <td colSpan={3} style={{ padding: '14px 16px', fontWeight: 700 }}>Net Available Balance</td>
                        <td style={{ padding: '14px 16px', fontWeight: 800, color: 'var(--color-success)', fontSize: 16 }}>
                          {formatINR(total_deposits)}
                        </td>
                        <td colSpan={3} style={{ padding: '14px 16px', textAlign: 'right' }}>
                          <span style={{ fontSize: 12, color: missedMonths > 0 ? 'var(--color-warning)' : 'var(--color-success)' }}>
                            {missedMonths > 0 ? `${missedMonths} month(s) missed` : 'All months on time ✓'}
                          </span>
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          );
        })()}

        {/* ── LOANS & REPAYMENTS TAB ────────────────────────────────── */}
        {activeTab === 'loans' && (
          <>
            {/* Active Loan Banner */}
            {active_loan ? (
              <div style={{
                background: 'rgba(255,165,2,0.08)',
                border: '1px solid rgba(255,165,2,0.25)',
                borderRadius: 'var(--radius-lg)',
                padding: '20px 24px',
                marginBottom: 24,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <AlertTriangle size={22} color="var(--color-warning)" />
                  <div>
                    <div style={{ fontWeight: 700 }}>Active Loan — {formatINR(active_loan.loan_amount)}</div>
                    <div className="text-sm text-muted">
                      Approved {formatDate(active_loan.approved_date)} · Due {formatDate(active_loan.due_date)}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                  <div>
                    <div className="text-xs text-muted">Pending Balance</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-danger)' }}>
                      {formatINR(pending_amount)}
                    </div>
                    <div className="text-xs text-muted">
                      Repaid: {formatINR(parseFloat(active_loan.loan_amount) - pending_amount)}
                    </div>
                  </div>
                  <button className="btn btn-primary btn-sm" onClick={() => setShowRepaymentModal(true)}>
                    + New Repayment
                  </button>
                </div>
              </div>
            ) : (
              <div style={{
                background: 'rgba(0,200,150,0.06)',
                border: '1px solid rgba(0,200,150,0.2)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 24px',
                marginBottom: 24,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}>
                <CheckCircle size={20} color="var(--color-success)" />
                <span className="text-success fw-600">No active loan — member is clear</span>
              </div>
            )}

            {/* Loan History */}
            <div className="card mb-24" style={{ padding: 0 }}>
              <div className="section-header" style={{ padding: '20px 24px' }}>
                <div className="section-title">Loan History</div>
                <span className="badge badge-neutral">{loans.length} loan{loans.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Loan Amount</th>
                      <th>Approved</th>
                      <th>Due Date</th>
                      <th>Total Repaid</th>
                      <th>Pending</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.length === 0 ? (
                      <tr><td colSpan={6}><div className="empty-state"><div className="empty-icon">🏦</div><div className="empty-title">No loans taken</div></div></td></tr>
                    ) : loans.map(l => {
                      const loanPending = parseFloat(l.loan_amount) - parseFloat(l.total_repaid);
                      return (
                        <tr key={l.id}>
                          <td><strong>{formatINR(l.loan_amount)}</strong></td>
                          <td>{formatDate(l.approved_date)}</td>
                          <td>{formatDate(l.due_date)}</td>
                          <td className="text-success">{formatINR(l.total_repaid)}</td>
                          <td className={loanPending > 0 ? 'text-danger fw-600' : 'text-success'}>
                            {formatINR(loanPending)}
                          </td>
                          <td>
                            <span className={`badge badge-${l.status === 'active' ? 'warning' : 'success'}`}>
                              {l.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Repayment History */}
            <div className="card" style={{ padding: 0 }}>
              <div className="section-header" style={{ padding: '20px 24px' }}>
                <div className="section-title">Repayment History</div>
                <span className="badge badge-neutral">{repayments.length}</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Amount</th><th>Note</th></tr>
                  </thead>
                  <tbody>
                    {repayments.length === 0 ? (
                      <tr><td colSpan={3}><div className="empty-state"><div className="empty-icon">🔁</div><div className="empty-title">No repayments yet</div></div></td></tr>
                    ) : repayments.map(r => (
                      <tr key={r.id}>
                        <td>{formatDate(r.date)}</td>
                        <td><strong className="text-success">{formatINR(r.amount)}</strong></td>
                        <td className="text-muted text-sm">{r.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {showDepositModal && (
        <AddDepositModal
          member={member}
          onClose={() => setShowDepositModal(false)}
          onAdded={fetchProfileData}
        />
      )}
      {editingDeposit && (
        <EditDepositModal
          member={member}
          deposit={editingDeposit}
          onClose={() => setEditingDeposit(null)}
          onEdited={fetchProfileData}
        />
      )}
      {showWithdrawalModal && (
        <AddWithdrawalModal
          member={member}
          onClose={() => setShowWithdrawalModal(false)}
          onAdded={fetchProfileData}
        />
      )}
      {editingWithdrawal && (
        <EditWithdrawalModal
          member={member}
          withdrawal={editingWithdrawal}
          onClose={() => setEditingWithdrawal(null)}
          onEdited={fetchProfileData}
        />
      )}
      {showExitModal && (
        <ExitMemberModal
          profile={profile}
          onClose={() => setShowExitModal(false)}
          onSuccess={fetchProfileData}
        />
      )}
      {showRepaymentModal && active_loan && (
        <AddRepaymentModal
          member={member}
          loan={active_loan}
          pendingAmount={pending_amount}
          onClose={() => setShowRepaymentModal(false)}
          onAdded={fetchProfileData}
        />
      )}
    </>
  );
}
