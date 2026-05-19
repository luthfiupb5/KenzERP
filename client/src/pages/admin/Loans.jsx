import { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatINR, formatDate, today, daysUntil, loanDueStatus } from '../../utils/format';
import toast from 'react-hot-toast';
import { Landmark, CheckCircle, XCircle } from 'lucide-react';

function EligibilityPanel({ data }) {
  if (!data) return null;
  const { total_deposits, max_loan_amount, available_liquidity, rules, eligible } = data;

  return (
    <div className="card card-sm mb-16" style={{ background: 'var(--color-surface-2)' }}>
      <div className="section-title mb-8">Eligibility Check</div>
      <div className={`rule-check ${rules.membership_6_months.pass ? 'pass' : 'fail'}`}>
        <span className="icon">{rules.membership_6_months.pass ? '✅' : '❌'}</span>
        <span className="label">Membership ≥ 6 months</span>
        <span className="value">{rules.membership_6_months.value} months</span>
      </div>
      <div className={`rule-check ${rules.no_active_loan.pass ? 'pass' : 'fail'}`}>
        <span className="icon">{rules.no_active_loan.pass ? '✅' : '❌'}</span>
        <span className="label">No active loan</span>
        <span className="value">{rules.no_active_loan.pass ? 'Clear' : 'Blocked'}</span>
      </div>
      <div className={`rule-check ${rules.has_deposits.pass ? 'pass' : 'fail'}`}>
        <span className="icon">{rules.has_deposits.pass ? '✅' : '❌'}</span>
        <span className="label">Has deposits</span>
        <span className="value">{formatINR(total_deposits)}</span>
      </div>
      <div className="divider" />
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Max Loan (3× deposits)</span>
        <span className="fw-700 text-info">{formatINR(max_loan_amount)}</span>
      </div>
      <div className="flex items-center justify-between text-sm mt-8">
        <span className="text-muted">System Available Liquidity</span>
        <span className={`fw-700 ${available_liquidity >= 0 ? 'text-success' : 'text-danger'}`}>{formatINR(available_liquidity)}</span>
      </div>
      <div className="divider" />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {eligible
          ? <><CheckCircle size={18} color="var(--color-success)" /><span className="text-success fw-600">Eligible for loan</span></>
          : <><XCircle size={18} color="var(--color-danger)" /><span className="text-danger fw-600">Not eligible — see reasons above</span></>
        }
      </div>
    </div>
  );
}

export default function Loans() {
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [eligibility, setEligibility] = useState(null);
  const [eligLoading, setEligLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ member_id: '', loan_amount: '', approved_date: today(), note: '' });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get('/members').then(r => setMembers(r.data.filter(m => m.status === 'active')));
    loadLoans();
  }, []);

  const loadLoans = () => api.get('/loans').then(r => setLoans(r.data));

  const handleMemberChange = async (memberId) => {
    set('member_id', memberId);
    setEligibility(null);
    if (!memberId) return;
    setEligLoading(true);
    try {
      const res = await api.get(`/loans/eligibility/${memberId}`);
      setEligibility(res.data);
      // Pre-fill max amount
      if (res.data.eligible) {
        const max = Math.min(res.data.max_loan_amount, res.data.available_liquidity);
        set('loan_amount', Math.floor(max));
      }
    } catch {
      setEligibility(null);
    } finally {
      setEligLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!eligibility?.eligible) { toast.error('Member is not eligible for a loan'); return; }
    setLoading(true);
    try {
      await api.post('/loans', form);
      toast.success('Loan approved successfully!');
      setForm(f => ({ ...f, member_id: '', loan_amount: '', note: '' }));
      setEligibility(null);
      loadLoans();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Loan approval failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Loans</h1>
            <p className="page-subtitle">Approve loans with automatic rule validation</p>
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Approval Form */}
          <div className="card">
            <div className="section-title mb-16">
              <Landmark size={18} style={{ marginRight: 8, verticalAlign: 'middle', color: 'var(--color-primary)' }} />
              Loan Approval
            </div>
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Select Member *</label>
                <select id="loan-member" className="form-control" value={form.member_id}
                  onChange={e => handleMemberChange(e.target.value)}>
                  <option value="">— Choose member —</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.account_number})</option>
                  ))}
                </select>
              </div>

              {eligLoading && <div style={{ textAlign: 'center', padding: 20 }}><div className="spinner" style={{ margin: '0 auto' }} /></div>}

              {eligibility && <EligibilityPanel data={eligibility} />}

              {eligibility?.eligible && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Loan Amount (₹) *</label>
                      <input id="loan-amount" type="number" className="form-control"
                        placeholder="Enter amount" value={form.loan_amount}
                        onChange={e => set('loan_amount', e.target.value)}
                        max={Math.min(eligibility.max_loan_amount, eligibility.available_liquidity)}
                        required min="1" step="1" />
                      <div className="text-xs text-muted mt-4">
                        Max: {formatINR(Math.min(eligibility.max_loan_amount, eligibility.available_liquidity))}
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Approval Date *</label>
                      <input id="loan-date" type="date" className="form-control" value={form.approved_date}
                        onChange={e => set('approved_date', e.target.value)} required />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Note (Optional)</label>
                    <input id="loan-note" className="form-control" placeholder="e.g. Emergency medical"
                      value={form.note} onChange={e => set('note', e.target.value)} />
                  </div>
                  <div className="card card-sm mb-16" style={{ background: 'rgba(0,200,150,0.05)', border: '1px solid rgba(0,200,150,0.2)' }}>
                    <div className="text-sm text-muted">Due Date (auto): <strong className="text-success">1 year from approval date</strong></div>
                    <div className="text-sm text-muted mt-4">Interest: <strong className="text-success">Interest-Free</strong></div>
                  </div>
                  <button id="btn-approve-loan" type="submit" className="btn btn-primary w-full" disabled={loading}>
                    {loading ? 'Processing…' : '✓ Approve Loan'}
                  </button>
                </>
              )}
            </form>
          </div>

          {/* Active Loans */}
          <div className="card" style={{ padding: 0 }}>
            <div className="section-header" style={{ padding: '20px 20px 0' }}>
              <div className="section-title">All Loans</div>
              <span className="badge badge-neutral">{loans.length}</span>
            </div>
            <div className="table-wrap" style={{ maxHeight: 580, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Member</th><th>Amount</th><th>Approved</th><th>Due</th><th>Pending</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {loans.length === 0
                    ? <tr><td colSpan={6}><div className="empty-state"><div className="empty-icon">🏦</div><div className="empty-title">No loans yet</div></div></td></tr>
                    : loans.map(l => {
                      const ds = loanDueStatus(l.due_date);
                      return (
                        <tr key={l.id}>
                          <td>
                            <strong>{l.name}</strong><br />
                            <span className="text-xs text-muted">{l.account_number}</span>
                          </td>
                          <td><strong>{formatINR(l.loan_amount)}</strong></td>
                          <td className="text-sm">{formatDate(l.approved_date)}</td>
                          <td className={`text-sm text-${l.status === 'active' ? ds : 'muted'}`}>{formatDate(l.due_date)}</td>
                          <td className={l.status === 'active' ? 'text-danger fw-600' : 'text-muted'}>
                            {l.status === 'active' ? formatINR(l.pending_amount) : '—'}
                          </td>
                          <td><span className={`badge badge-${l.status === 'active' ? 'warning' : 'success'}`}>{l.status}</span></td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
