import { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatINR, formatDate, today } from '../../utils/format';
import toast from 'react-hot-toast';
import { RefreshCcw } from 'lucide-react';

export default function Repayments() {
  const [loans, setLoans] = useState([]);
  const [repayments, setRepayments] = useState([]);
  const [selectedLoan, setSelectedLoan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ loan_id: '', amount: '', date: today(), note: '' });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get('/loans').then(r => setLoans(r.data.filter(l => l.status === 'active')));
    loadRepayments();
  }, []);

  const loadRepayments = () => api.get('/repayments').then(r => setRepayments(r.data));

  const handleLoanChange = (loanId) => {
    set('loan_id', loanId);
    const loan = loans.find(l => l.id === parseInt(loanId));
    setSelectedLoan(loan || null);
    if (loan) set('amount', Math.ceil(parseFloat(loan.pending_amount)));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.loan_id) { toast.error('Please select a loan'); return; }
    setLoading(true);
    try {
      const res = await api.post('/repayments', form);
      if (res.data.loan_closed) {
        toast.success('🎉 Loan fully repaid and closed!');
      } else {
        toast.success(`Repayment recorded! Remaining: ${formatINR(res.data.remaining)}`);
      }
      setForm(f => ({ ...f, loan_id: '', amount: '', note: '' }));
      setSelectedLoan(null);
      api.get('/loans').then(r => setLoans(r.data.filter(l => l.status === 'active')));
      loadRepayments();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record repayment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Repayments</h1>
            <p className="page-subtitle">Record loan repayments — auto-closes loan when fully paid</p>
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Entry Form */}
          <div className="card">
            <div className="section-title mb-16">
              <RefreshCcw size={18} style={{ marginRight: 8, verticalAlign: 'middle', color: 'var(--color-primary)' }} />
              New Repayment
            </div>
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Select Active Loan *</label>
                <select id="repay-loan" className="form-control" value={form.loan_id}
                  onChange={e => handleLoanChange(e.target.value)} required>
                  <option value="">— Choose loan —</option>
                  {loans.map(l => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.account_number}) — ₹{parseFloat(l.pending_amount).toLocaleString('en-IN')} pending
                    </option>
                  ))}
                </select>
              </div>

              {selectedLoan && (
                <div className="card card-sm mb-16" style={{ background: 'var(--color-surface-2)' }}>
                  <div className="flex items-center justify-between mb-8">
                    <span className="text-sm text-muted">Original Loan</span>
                    <span className="fw-700">{formatINR(selectedLoan.loan_amount)}</span>
                  </div>
                  <div className="flex items-center justify-between mb-8">
                    <span className="text-sm text-muted">Total Repaid</span>
                    <span className="fw-700 text-success">{formatINR(parseFloat(selectedLoan.loan_amount) - parseFloat(selectedLoan.pending_amount))}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted">Pending Balance</span>
                    <span className="fw-700 text-danger">{formatINR(selectedLoan.pending_amount)}</span>
                  </div>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Amount (₹) *</label>
                  <input id="repay-amount" type="number" className="form-control" placeholder="Enter amount"
                    value={form.amount} onChange={e => set('amount', e.target.value)}
                    max={selectedLoan ? parseFloat(selectedLoan.pending_amount) : undefined}
                    required min="1" step="1" />
                  {selectedLoan && (
                    <div className="text-xs text-muted mt-4">
                      Max: {formatINR(selectedLoan.pending_amount)}
                    </div>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input id="repay-date" type="date" className="form-control" value={form.date}
                    onChange={e => set('date', e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Note (Optional)</label>
                <input id="repay-note" className="form-control" placeholder="e.g. March installment"
                  value={form.note} onChange={e => set('note', e.target.value)} />
              </div>
              <button id="btn-save-repayment" type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'Processing…' : '✓ Record Repayment'}
              </button>
            </form>
          </div>

          {/* Repayment History */}
          <div className="card" style={{ padding: 0 }}>
            <div className="section-header" style={{ padding: '20px 20px 0' }}>
              <div className="section-title">Repayment History</div>
              <span className="badge badge-neutral">{repayments.length}</span>
            </div>
            <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Member</th><th>Date</th><th>Amount</th><th>Loan Total</th></tr>
                </thead>
                <tbody>
                  {repayments.length === 0
                    ? <tr><td colSpan={4}><div className="empty-state"><div className="empty-icon">🔁</div><div className="empty-title">No repayments yet</div></div></td></tr>
                    : repayments.map(r => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.name}</strong><br />
                          <span className="text-xs text-muted">{r.account_number}</span>
                        </td>
                        <td>{formatDate(r.date)}</td>
                        <td><strong className="text-success">{formatINR(r.amount)}</strong></td>
                        <td className="text-muted">{formatINR(r.loan_amount)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
