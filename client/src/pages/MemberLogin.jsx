import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

export default function MemberLogin() {
  const [accNumber, setAccNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/member-login', {
        account_number: accNumber,
        password,
      });
      login(
        {
          role: 'member',
          name: res.data.name,
          account_number: res.data.account_number,
          memberId: res.data.memberId,
        },
        res.data.token
      );
      toast.success(`Welcome, ${res.data.name}!`);
      navigate('/member/passbook');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Login failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <div className="icon">🏦</div>
          <h1>Kenz Financial</h1>
          <p>Support Scheme — Member Portal</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="member-acc">
              Account Number
            </label>
            <input
              id="member-acc"
              type="text"
              className="form-control"
              placeholder="KENZ-2026-0001"
              value={accNumber}
              onChange={(e) => setAccNumber(e.target.value.toUpperCase())}
              required
              autoComplete="username"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="member-password">
              Password
            </label>
            <input
              id="member-password"
              type="password"
              className="form-control"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>

          <button
            id="btn-member-login"
            type="submit"
            className="btn btn-primary btn-lg w-full"
            disabled={loading}
          >
            {loading ? 'Signing in…' : '📒 View My Passbook'}
          </button>
        </form>

        <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '28px' }}>
          Kenz Financial Support Scheme © {new Date().getFullYear()}
        </p>

        {/* Discreet admin link — small and muted at the very bottom */}
        <p style={{ textAlign: 'center', marginTop: '12px' }}>
          <Link
            to="/admin/login"
            style={{
              fontSize: '11px',
              color: 'var(--color-text-3)',
              textDecoration: 'none',
              opacity: 0.5,
              transition: 'opacity 0.2s',
            }}
            onMouseEnter={e => (e.target.style.opacity = 1)}
            onMouseLeave={e => (e.target.style.opacity = 0.5)}
          >
            Admin access
          </Link>
        </p>
      </div>
    </div>
  );
}
