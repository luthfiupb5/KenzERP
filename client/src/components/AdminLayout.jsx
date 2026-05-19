import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
import {
  LayoutDashboard, Users, PiggyBank, Landmark, RefreshCcw, LogOut, Menu, X, Building2, BarChart2, History, UploadCloud
} from 'lucide-react';

const navItems = [
  { to: '/admin/dashboard',   label: 'Dashboard',   icon: LayoutDashboard },
  { to: '/admin/members',     label: 'Members',      icon: Users },
  { to: '/admin/deposits',    label: 'Deposits',     icon: PiggyBank },
  { to: '/admin/loans',       label: 'Loans',        icon: Landmark },
  { to: '/admin/repayments',  label: 'Repayments',   icon: RefreshCcw },
  { to: '/admin/reports',     label: 'Monthly Ledger', icon: BarChart2 },
  { to: '/admin/logs',        label: 'History Logs', icon: History },
  { to: '/admin/import',      label: 'Import Data',  icon: UploadCloud },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="admin-shell">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={closeSidebar} />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-logo">
          <div className="logo-mark">
            <div className="logo-icon">🏦</div>
            <div>
              <div className="logo-text">Kenz</div>
              <div className="logo-sub">Financial Support</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Navigation</div>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={closeSidebar}
            >
              <Icon className="nav-icon" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge">
            <div className="user-avatar">A</div>
            <div>
              <div className="user-name">{user?.name || 'Admin'}</div>
              <div className="user-role">Administrator</div>
            </div>
            <button className="btn-logout" onClick={handleLogout} title="Logout">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="main-content">
        <Outlet />
      </div>
    </div>
  );
}
