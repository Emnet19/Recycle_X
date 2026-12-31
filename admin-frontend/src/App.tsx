import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, homePathForRole, isWebRole, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminLayout } from './components/AdminLayout';
import { KebeleLayout } from './components/KebeleLayout';
import { CompanyLayout } from './components/CompanyLayout';
import { LoadingPanel } from './components/ui';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { UsersPage } from './pages/UsersPage';
import { PickupsPage } from './pages/PickupsPage';
import { CollectorsPage } from './pages/CollectorsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { KebeleOverviewPage } from './pages/kebele/KebeleOverviewPage';
import { KebelePickupsPage } from './pages/kebele/KebelePickupsPage';
import { KebeleHistoryPage } from './pages/kebele/KebeleHistoryPage';
import { KebeleProfilePage } from './pages/kebele/KebeleProfilePage';
import { CompanyOverviewPage } from './pages/company/CompanyOverviewPage';
import { CompanyCollectionsPage } from './pages/company/CompanyCollectionsPage';
import { CompanyProfilePage } from './pages/company/CompanyProfilePage';
import { UserRole } from './types/api';

const ScreenLoader: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
    <LoadingPanel label={label} />
  </div>
);

const RequireRole: React.FC<{ role: UserRole; children: React.ReactNode }> = ({ role, children }) => {
  const { user, loading } = useAuth();
  if (loading) return <ScreenLoader label="Verifying session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homePathForRole(user.role)} replace />;
  return <>{children}</>;
};

const GuestOnlyLogin: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <ScreenLoader label="Checking session..." />;
  if (user && isWebRole(user.role)) return <Navigate to={homePathForRole(user.role)} replace />;
  return <LoginPage />;
};

const HomeRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <ScreenLoader label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={homePathForRole(user.role)} replace />;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<GuestOnlyLogin />} />
    <Route path="/" element={<HomeRedirect />} />

    <Route path="/admin" element={<RequireRole role="admin"><AdminLayout /></RequireRole>}>
      <Route index element={<OverviewPage />} />
      <Route path="users" element={<UsersPage />} />
      <Route path="pickups" element={<PickupsPage />} />
      <Route path="collectors" element={<CollectorsPage />} />
      <Route path="companies" element={<CompaniesPage />} />
      <Route path="audit-logs" element={<AuditLogsPage />} />
    </Route>

    <Route path="/kebele" element={<RequireRole role="kebele_collector"><KebeleLayout /></RequireRole>}>
      <Route index element={<KebeleOverviewPage />} />
      <Route path="pickups" element={<KebelePickupsPage />} />
      <Route path="history" element={<KebeleHistoryPage />} />
      <Route path="profile" element={<KebeleProfilePage />} />
    </Route>

    <Route path="/company" element={<RequireRole role="company"><CompanyLayout /></RequireRole>}>
      <Route index element={<CompanyOverviewPage />} />
      <Route path="collections" element={<CompanyCollectionsPage />} />
      <Route path="profile" element={<CompanyProfilePage />} />
    </Route>

    <Route path="*" element={<HomeRedirect />} />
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
