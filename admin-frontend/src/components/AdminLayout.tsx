import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Recycle,
  Search,
  ShieldCheck,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface AdminLayoutContext {
  search: string;
  setSearch: (value: string) => void;
}

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/pickups', label: 'Pickup Requests', icon: ClipboardList },
  { to: '/admin/collectors', label: 'Collectors', icon: Truck },
  { to: '/admin/companies', label: 'Companies', icon: Building2 },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
];

export const AdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');

  const adminName = user?.fullName || 'System Admin';
  const initials = adminName
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const navContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div
          className={`flex h-16 items-center border-b border-line ${
            isCollapsed ? 'justify-center px-2' : 'gap-3 px-4'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
            <Recycle className="h-5 w-5" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-[16px] font-bold leading-tight text-ink">RecycleX</p>
              <p className="truncate text-[12px] text-muted">Admin Console</p>
            </div>
          )}
        </div>

        <nav className="space-y-1.5 p-3" aria-label="Admin navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              aria-label={label}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex h-11 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-tint text-brand'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                } ${isCollapsed ? 'justify-center px-0' : ''}`
              }
            >
              <Icon className="h-5 w-5 shrink-0" />
              {!isCollapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-line p-3">
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Logout"
          title="Logout"
          className={`flex h-11 w-full items-center gap-3 rounded-md px-3 text-[15px] font-medium text-[#9A3F4C] transition-colors hover:bg-[#FDECEF] ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </button>

        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex h-10 w-full items-center gap-3 rounded-md px-3 text-[14px] text-muted transition-colors hover:bg-canvas hover:text-ink ${
            isCollapsed ? 'justify-center px-0' : ''
          }`}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4 shrink-0" />
          ) : (
            <PanelLeftClose className="h-4 w-4 shrink-0" />
          )}
          {!isCollapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas sm:flex">
      <aside
        className={`hidden shrink-0 border-r border-line bg-white transition-all sm:block ${
          collapsed ? 'w-[68px]' : 'w-[244px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(collapsed)}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex sm:hidden">
          <div className="fixed inset-0 bg-[#24222B]/30" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 w-[260px] border-r border-line bg-white">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 rounded-md p-1.5 text-muted hover:bg-canvas"
            >
              <X className="h-4 w-4" />
            </button>
            {navContent(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-line bg-white px-5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded-md p-1.5 text-muted hover:bg-canvas sm:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative w-[200px] max-w-[45vw] sm:w-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search"
                placeholder="Search users, pickups..."
                className="rx-input h-9 w-full pl-9 text-[14px]"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Bell className="h-5 w-5 text-muted" aria-label="Notifications" />
            <div className="h-6 w-px bg-line" />
            <div className="flex items-center gap-2.5 text-left">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-tint text-[13px] font-semibold text-brand">
                {initials}
              </span>
              <span className="hidden sm:block">
                <span className="block text-[14px] font-semibold leading-tight text-ink">
                  {adminName}
                </span>
                <span className="block text-[12px] leading-tight text-muted">System Admin</span>
              </span>
            </div>
          </div>
        </header>

        <main className="rx-page min-h-[calc(100vh-56px)]">
          <Outlet context={{ search, setSearch } satisfies AdminLayoutContext} />
        </main>
      </div>
    </div>
  );
};
