import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function Login() {
  const [tab, setTab] = useState('admin'); // 'admin' | 'member'
  const [loading, setLoading] = useState(false);

  // Admin form state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Member form state
  const [accNumber, setAccNumber] = useState('');
  const [memberPassword, setMemberPassword] = useState('');

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/admin-login', { email: adminEmail, password: adminPassword });
      login({ role: 'admin', name: res.data.name }, res.data.token);
      toast.success('Welcome back, Admin!');
      navigate('/admin/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleMemberLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/member-login', { account_number: accNumber, password: memberPassword });
      login({ role: 'member', name: res.data.name, account_number: res.data.account_number, memberId: res.data.memberId }, res.data.token);
      toast.success(`Welcome, ${res.data.name}!`);
      navigate('/member/passbook');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="icon">🏦</div>
          <h1>Kenz Financial</h1>
          <p>Support Scheme Management System</p>
        </div>

        {/* Tab switcher */}
        <div className="tab-group">
          <button
            id="tab-admin"
            className={`tab-btn ${tab === 'admin' ? 'active' : ''}`}
            onClick={() => setTab('admin')}
          >
            Admin Login
          </button>
          <button
            id="tab-member"
            className={`tab-btn ${tab === 'member' ? 'active' : ''}`}
            onClick={() => setTab('member')}
          >
            Member Login
          </button>
        </div>

        {/* Admin Login Form */}
        {tab === 'admin' && (
          <form onSubmit={handleAdminLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-email">Email Address</label>
              <input
                id="admin-email"
                type="email"
                className="form-control"
                placeholder="admin@kenz.com"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="admin-password">Password</label>
              <input
                id="admin-password"
                type="password"
                className="form-control"
                placeholder="••••••••"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <button id="btn-admin-login" type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
              {loading ? 'Signing in…' : '🔑 Sign in as Admin'}
            </button>
          </form>
        )}

        {/* Member Login Form */}
        {tab === 'member' && (
          <form onSubmit={handleMemberLogin}>
            <div className="form-group">
              <label className="form-label" htmlFor="member-acc">Account Number</label>
              <input
                id="member-acc"
                type="text"
                className="form-control"
                placeholder="KENZ-2026-0001"
                value={accNumber}
                onChange={(e) => setAccNumber(e.target.value.toUpperCase())}
                required
                autoComplete="username"
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="member-password">Password</label>
              <input
                id="member-password"
                type="password"
                className="form-control"
                placeholder="••••••••"
                value={memberPassword}
                onChange={(e) => setMemberPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </div>
            <button id="btn-member-login" type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
              {loading ? 'Signing in…' : '📒 View My Passbook'}
            </button>
          </form>
        )}

        <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '24px' }}>
          Kenz Financial Support Scheme © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
