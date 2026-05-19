import { useEffect, useState } from 'react';
import api from '../../services/api';
import { formatINR, formatDate, today } from '../../utils/format';
import toast from 'react-hot-toast';
import { PiggyBank } from 'lucide-react';

export default function Deposits() {
  const [members, setMembers] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ member_id: '', amount: '', date: today(), note: '' });

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get('/members').then(r => setMembers(r.data.filter(m => m.status === 'active')));
    loadDeposits();
  }, []);

  const loadDeposits = () => {
    api.get('/deposits').then(r => setDeposits(r.data));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.member_id) { toast.error('Please select a member'); return; }
    setLoading(true);
    try {
      await api.post('/deposits', form);
      toast.success('Deposit recorded successfully!');
      setForm(f => ({ ...f, member_id: '', amount: '', note: '' }));
      loadDeposits();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save deposit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Deposits</h1>
            <p className="page-subtitle">Record member thrift deposits</p>
          </div>
        </div>
      </div>

      <div className="page-body">
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* Entry Form */}
          <div className="card">
            <div className="section-title mb-16">
              <PiggyBank size={18} style={{ marginRight: 8, verticalAlign: 'middle', color: 'var(--color-primary)' }} />
              New Deposit Entry
            </div>
            <form onSubmit={submit}>
              <div className="form-group">
                <label className="form-label">Select Member *</label>
                <select id="deposit-member" className="form-control" value={form.member_id}
                  onChange={e => set('member_id', e.target.value)} required>
                  <option value="">— Choose member —</option>
                  {members.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.account_number})</option>
                  ))}
                </select>
              </div>
              {form.member_id && (
                <div className="card card-sm mb-16" style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)' }}>
                  {(() => {
                    const m = members.find(x => x.id === parseInt(form.member_id));
                    return m ? (
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted">Current Total Deposits</span>
                        <span className="fw-700 text-success">{formatINR(m.total_deposits)}</span>
                      </div>
                    ) : null;
                  })()}
                </div>
              )}
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Amount (₹) *</label>
                  <input id="deposit-amount" type="number" className="form-control" placeholder="e.g. 1000"
                    value={form.amount} onChange={e => set('amount', e.target.value)} required min="1" step="1" />
                </div>
                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input id="deposit-date" type="date" className="form-control" value={form.date}
                    onChange={e => set('date', e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Note (Optional)</label>
                <input id="deposit-note" className="form-control" placeholder="e.g. January 2026 deposit"
                  value={form.note} onChange={e => set('note', e.target.value)} />
              </div>
              <button id="btn-save-deposit" type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'Saving…' : '✓ Record Deposit'}
              </button>
            </form>
          </div>

          {/* Recent Deposits */}
          <div className="card" style={{ padding: 0 }}>
            <div className="section-header" style={{ padding: '20px 20px 0' }}>
              <div className="section-title">Recent Deposits</div>
              <span className="badge badge-neutral">{deposits.length}</span>
            </div>
            <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
              <table>
                <thead>
                  <tr><th>Member</th><th>Date</th><th>Amount</th><th>Note</th></tr>
                </thead>
                <tbody>
                  {deposits.length === 0
                    ? <tr><td colSpan={4}><div className="empty-state"><div className="empty-icon">💰</div><div className="empty-title">No deposits yet</div></div></td></tr>
                    : deposits.map(d => (
                      <tr key={d.id}>
                        <td>
                          <strong>{d.name}</strong><br />
                          <span className="text-xs text-muted">{d.account_number}</span>
                        </td>
                        <td>{formatDate(d.date)}</td>
                        <td><strong className="text-success">{formatINR(d.amount)}</strong></td>
                        <td className="text-muted text-sm">{d.note || '—'}</td>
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
