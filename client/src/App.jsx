import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import MemberLogin from './pages/MemberLogin';
import AdminLogin from './pages/AdminLogin';
import Dashboard from './pages/admin/Dashboard';
import Members from './pages/admin/Members';
import MemberDetail from './pages/admin/MemberDetail';
import Deposits from './pages/admin/Deposits';
import Loans from './pages/admin/Loans';
import Repayments from './pages/admin/Repayments';
import Reports from './pages/admin/Reports';
import AuditLogs from './pages/admin/AuditLogs';
import ImportData from './pages/admin/ImportData';
import Passbook from './pages/member/Passbook';
import AdminLayout from './components/AdminLayout';

function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (!user) {
    // Redirect to appropriate login based on required role
    return <Navigate to={role === 'admin' ? '/admin/login' : '/'} replace />;
  }
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1a2744',
              color: '#e8f0fe',
              border: '1px solid rgba(0, 200, 150, 0.2)',
              borderRadius: '12px',
              fontFamily: 'Inter, sans-serif',
            },
          }}
        />
        <Routes>
          {/* Member login — default landing page */}
          <Route path="/" element={<MemberLogin />} />

          {/* Admin login — separate, discrete URL */}
          <Route path="/admin/login" element={<AdminLogin />} />

          {/* Admin panel — protected */}
          <Route path="/admin" element={
            <ProtectedRoute role="admin">
              <AdminLayout />
            </ProtectedRoute>
          }>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="members" element={<Members />} />
            <Route path="members/:id" element={<MemberDetail />} />
            <Route path="deposits" element={<Deposits />} />
            <Route path="loans" element={<Loans />} />
            <Route path="repayments" element={<Repayments />} />
            <Route path="reports" element={<Reports />} />
            <Route path="logs" element={<AuditLogs />} />
            <Route path="import" element={<ImportData />} />
          </Route>

          {/* Member passbook — protected */}
          <Route path="/member/passbook" element={
            <ProtectedRoute role="member">
              <Passbook />
            </ProtectedRoute>
          } />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;

