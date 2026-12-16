import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './components/AdminLayout';
import { LoadingPanel } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { UsersPage } from './pages/UsersPage';
import { PickupsPage } from './pages/PickupsPage';
import { CollectorsPage } from './pages/CollectorsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { AuditLogsPage } from './pages/AuditLogsPage';

const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <LoadingPanel label="Verifying administrator session..." />
      </div>
    );
  }
  if (!user || user.role !== 'admin') {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const GuestOnlyLogin: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <LoadingPanel label="Checking session..." />
      </div>
    );
  }
  if (user && user.role === 'admin') {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<GuestOnlyLogin />} />
    <Route
      path="/"
      element={
        <RequireAdmin>
          <AdminLayout />
        </RequireAdmin>
      }
    >
      <Route index element={<OverviewPage />} />
      <Route path="users" element={<UsersPage />} />
      <Route path="pickups" element={<PickupsPage />} />
      <Route path="collectors" element={<CollectorsPage />} />
      <Route path="companies" element={<CompaniesPage />} />
      <Route path="audit-logs" element={<AuditLogsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

export default App;
