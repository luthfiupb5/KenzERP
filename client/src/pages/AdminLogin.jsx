import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { ShieldCheck } from 'lucide-react';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/admin-login', { email, password });
      login({ role: 'admin', name: res.data.name }, res.data.token);
      toast.success('Welcome back, Admin!');
      navigate('/admin/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      {/* Subtle background glow tinted slightly differently for admin */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 70% 20%, rgba(58,142,255,0.07) 0%, transparent 60%), radial-gradient(circle at 20% 80%, rgba(0,200,150,0.05) 0%, transparent 60%)',
          pointerEvents: 'none',
        }}
      />

      <div className="login-card">
        {/* Logo */}
        <div className="login-logo">
          <div
            className="icon"
            style={{
              background: 'var(--color-primary)',
              boxShadow: '0 8px 24px rgba(14,121,105,0.3)',
            }}
          >
            <ShieldCheck size={30} color="white" />
          </div>
          <h1>Admin Panel</h1>
          <p>Kenz Financial — Administrator Access</p>
        </div>

        {/* Restricted access banner */}
        <div
          style={{
            background: 'rgba(14,121,105,0.08)',
            border: '1px solid rgba(14,121,105,0.2)',
            borderRadius: '10px',
            padding: '10px 14px',
            marginBottom: '24px',
            fontSize: '12px',
            color: 'var(--color-primary)',
            textAlign: 'center',
          }}
        >
          🔒 Restricted — Authorized Personnel Only
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              className="form-control"
              placeholder="admin@kenz.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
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
            id="btn-admin-login"
            type="submit"
            className="btn btn-primary btn-lg w-full"
            disabled={loading}
          >
            {loading ? 'Verifying…' : '🔑 Sign in as Admin'}
          </button>
        </form>

        <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '28px' }}>
          Kenz Financial Support Scheme © {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
