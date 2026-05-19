import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { formatINR, formatDate, monthsSince, today } from '../../utils/format';
import toast from 'react-hot-toast';
import { UserPlus, Search, ChevronRight, Trash2, AlertTriangle } from 'lucide-react';

// ── Add Member Modal ────────────────────────────────────────────────────────
function AddMemberModal({ onClose, onAdded }) {
  const [form, setForm] = useState({ name: '', phone: '', address: '', join_date: today(), password: '' });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/members', form);
      toast.success(`Member added! Account: ${res.data.account_number}`);
      onAdded(res.data);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h2 className="modal-title">Add New Member</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <form onSubmit={submit}>
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input id="new-member-name" className="form-control" placeholder="e.g. Karthik Kumar" value={form.name}
                onChange={e => set('name', e.target.value)} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input id="new-member-phone" className="form-control" placeholder="9XXXXXXXXX" value={form.phone}
                  onChange={e => set('phone', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Join Date *</label>
                <input id="new-member-date" type="date" className="form-control" value={form.join_date}
                  onChange={e => set('join_date', e.target.value)} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Address</label>
              <textarea id="new-member-address" className="form-control" rows={2} placeholder="Optional" value={form.address}
                onChange={e => set('address', e.target.value)} style={{ resize: 'vertical' }} />
            </div>
            <div className="form-group">
              <label className="form-label">Set Password *</label>
              <input id="new-member-password" type="password" className="form-control" placeholder="Member's login password"
                value={form.password} onChange={e => set('password', e.target.value)} required minLength={4} />
            </div>
            <div className="flex gap-16">
              <button type="button" className="btn btn-ghost w-full" onClick={onClose}>Cancel</button>
              <button id="btn-save-member" type="submit" className="btn btn-primary w-full" disabled={loading}>
                {loading ? 'Saving…' : '✓ Add Member'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirmation Modal ───────────────────────────────────────────────
function DeleteConfirmModal({ member, onClose, onDeleted }) {
  const [loading, setLoading] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    try {
      await api.delete(`/members/${member.id}`);
      toast.success(`${member.name} has been deleted`);
      onDeleted();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete member');
      onClose(); // close modal even on error — show the error in toast
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-body" style={{ textAlign: 'center', padding: '36px 28px' }}>
          {/* Warning icon */}
          <div style={{
            width: 60, height: 60,
            background: 'rgba(255,71,87,0.12)',
            borderRadius: '50%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px',
          }}>
            <AlertTriangle size={28} color="var(--color-danger)" />
          </div>

          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Delete Member?</h2>
          <p className="text-muted text-sm" style={{ marginBottom: 4 }}>
            You are about to permanently delete:
          </p>
          <p style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>{member.name}</p>
          <p className="text-sm" style={{ color: 'var(--color-text-3)', marginBottom: 20 }}>
            {member.account_number}
          </p>

          {/* Warning note */}
          <div style={{
            background: 'rgba(255,71,87,0.08)',
            border: '1px solid rgba(255,71,87,0.2)',
            borderRadius: 10, padding: '12px 16px',
            fontSize: 13, color: 'var(--color-danger)',
            marginBottom: 24, textAlign: 'left',
          }}>
            ⚠️ This action <strong>cannot be undone</strong>.<br />
            If this member has deposits or loans, deletion will be <strong>blocked automatically</strong>.
          </div>

          <div className="flex gap-16">
            <button
              id="btn-cancel-delete"
              className="btn btn-ghost w-full"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              id="btn-confirm-delete"
              className="btn btn-danger w-full"
              onClick={handleDelete}
              disabled={loading}
            >
              {loading ? 'Deleting…' : '🗑 Yes, Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Member Profile Modal ───────────────────────────────────────────────────
function MemberProfileModal({ memberId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/members/${memberId}`).then(r => setProfile(r.data)).finally(() => setLoading(false));
  }, [memberId]);

  if (loading) return (
    <div className="modal-overlay">
      <div className="modal" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}>
        <div className="spinner" />
      </div>
    </div>
  );

  const { member, total_deposits, eligibility, active_loan, pending_amount, loans, deposits_history } = profile;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{member.name}</h2>
            <span className="badge badge-neutral" style={{ marginTop: 4 }}>{member.account_number}</span>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {/* Summary row */}
          <div className="grid-3 mb-24" style={{ gap: 12 }}>
            <div className="card card-sm" style={{ textAlign: 'center' }}>
              <div className="text-xs text-muted mb-4">Total Deposits</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-success)' }}>{formatINR(total_deposits)}</div>
            </div>
            <div className="card card-sm" style={{ textAlign: 'center' }}>
              <div className="text-xs text-muted mb-4">Max Eligible Loan</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-info)' }}>{formatINR(eligibility.max_loan_amount)}</div>
            </div>
            <div className="card card-sm" style={{ textAlign: 'center' }}>
              <div className="text-xs text-muted mb-4">Pending Loan</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: pending_amount > 0 ? 'var(--color-danger)' : 'var(--color-success)' }}>
                {pending_amount > 0 ? formatINR(pending_amount) : 'None'}
              </div>
            </div>
          </div>

          {/* Eligibility */}
          <div className="section-title mb-8">Loan Eligibility</div>
          <div className="mb-16">
            <div className={`rule-check ${eligibility.membership_ok ? 'pass' : 'fail'}`}>
              <span className="icon">{eligibility.membership_ok ? '✅' : '❌'}</span>
              <span className="label">6 months membership</span>
              <span className="value">{eligibility.months_joined} month{eligibility.months_joined !== 1 ? 's' : ''}</span>
            </div>
            <div className={`rule-check ${eligibility.no_active_loan ? 'pass' : 'fail'}`}>
              <span className="icon">{eligibility.no_active_loan ? '✅' : '❌'}</span>
              <span className="label">No active loan</span>
              <span className="value">{eligibility.no_active_loan ? 'Clear' : 'Has active loan'}</span>
            </div>
            <div className={`rule-check ${total_deposits > 0 ? 'pass' : 'fail'}`}>
              <span className="icon">{total_deposits > 0 ? '✅' : '❌'}</span>
              <span className="label">Has deposits</span>
              <span className="value">{formatINR(total_deposits)}</span>
            </div>
          </div>

          {/* Deposit History */}
          <div className="section-title mb-8">Deposit History</div>
          <div className="table-wrap" style={{ maxHeight: 200, overflowY: 'auto' }}>
            <table>
              <thead>
                <tr><th>Date</th><th>Amount</th><th>Note</th></tr>
              </thead>
              <tbody>
                {deposits_history.length === 0
                  ? <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--color-text-3)' }}>No deposits yet</td></tr>
                  : deposits_history.map(d => (
                    <tr key={d.id}>
                      <td>{formatDate(d.date)}</td>
                      <td><strong className="text-success">{formatINR(d.amount)}</strong></td>
                      <td className="text-muted text-sm">{d.note || '—'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {loans.length > 0 && (
            <>
              <div className="section-title mb-8 mt-16">Loan History</div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Amount</th><th>Approved</th><th>Due</th><th>Repaid</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {loans.map(l => (
                      <tr key={l.id}>
                        <td><strong>{formatINR(l.loan_amount)}</strong></td>
                        <td>{formatDate(l.approved_date)}</td>
                        <td>{formatDate(l.due_date)}</td>
                        <td className="text-success">{formatINR(l.total_repaid)}</td>
                        <td><span className={`badge badge-${l.status === 'active' ? 'warning' : 'success'}`}>{l.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main Members Page ──────────────────────────────────────────────────────
export default function Members() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const navigate = useNavigate();

  const fetchMembers = () => {
    api.get('/members').then(r => setMembers(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { fetchMembers(); }, []);

  const filtered = members.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.account_number.toLowerCase().includes(search.toLowerCase())
  );

  const handleDeleteClick = (e, member) => {
    e.stopPropagation();
    setDeleteTarget(member);
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-inner">
          <div>
            <h1 className="page-title">Members</h1>
            <p className="page-subtitle">{members.length} total members registered</p>
          </div>
          <button id="btn-add-member" className="btn btn-primary" onClick={() => setShowAdd(true)}>
            <UserPlus size={16} /> Add Member
          </button>
        </div>
      </div>

      <div className="page-body">
        {/* Search */}
        <div className="card mb-16" style={{ padding: 16 }}>
          <div className="search-wrap">
            <Search size={16} className="search-icon" />
            <input
              id="member-search"
              className="form-control search-input"
              placeholder="Search by name or account number…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            {loading ? (
              <div className="loading-screen" style={{ minHeight: 200 }}><div className="spinner" /></div>
            ) : filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">👥</div>
                <div className="empty-title">No members found</div>
                <div className="empty-desc">Try a different search or add a new member.</div>
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Account No.</th>
                    <th>Name</th>
                    <th>Join Date</th>
                    <th>Months</th>
                    <th>Total Deposits</th>
                    <th>Active Loan</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(m => (
                    <tr
                      key={m.id}
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/admin/members/${m.id}`)}
                    >
                      <td><strong>{m.account_number}</strong></td>
                      <td><strong>{m.name}</strong></td>
                      <td>{formatDate(m.join_date)}</td>
                      <td>{monthsSince(m.join_date)}</td>
                      <td>
                        {m.status === 'exited' ? (
                          <span className="text-muted">—</span>
                        ) : (
                          <span className="text-success fw-600">{formatINR(m.total_deposits)}</span>
                        )}
                      </td>
                      <td>
                        {m.status === 'exited' ? (
                          <span className="text-muted">—</span>
                        ) : parseFloat(m.active_loan_pending) > 0 ? (
                          <span className="text-danger fw-600">{formatINR(m.active_loan_pending)}</span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td>
                        <span className={`badge badge-${m.status === 'active' ? 'success' : 'neutral'}`}>
                          {m.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                          <ChevronRight size={16} color="var(--color-text-3)" />
                          <button
                            id={`btn-delete-member-${m.id}`}
                            className="btn btn-danger btn-sm"
                            style={{ padding: '5px 10px', fontSize: 12 }}
                            onClick={e => handleDeleteClick(e, m)}
                            title="Delete member"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {showAdd && (
        <AddMemberModal
          onClose={() => setShowAdd(false)}
          onAdded={() => fetchMembers()}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          member={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            fetchMembers();
            setDeleteTarget(null);
          }}
        />
      )}
    </>
  );
}
