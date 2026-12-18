import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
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
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/users', label: 'User Management', icon: Users },
  { to: '/pickups', label: 'Pickup Requests', icon: ClipboardList },
  { to: '/collectors', label: 'Collectors', icon: Truck },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck },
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
          className={`flex h-16 items-center border-b border-line ${isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3.5'}`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-brand-tint text-brand">
            <Recycle className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-tight text-ink">RecycleX</p>
              <p className="truncate text-[10px] text-muted">Admin Console</p>
            </div>
          )}
        </div>

        <nav className="space-y-1 p-2.5" aria-label="Admin navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              aria-label={label}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex h-9 items-center gap-2.5 rounded px-2.5 text-[12px] font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-tint text-brand'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                } ${isCollapsed ? 'justify-center' : ''}`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex h-9 w-full items-center gap-2.5 rounded px-2.5 text-[11px] text-muted hover:bg-canvas hover:text-ink ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <PanelLeftClose className="h-3.5 w-3.5 shrink-0" />
          )}
          {!isCollapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas sm:flex">
      <aside
        className={`hidden shrink-0 border-r border-line bg-white sm:block ${
          collapsed ? 'w-[56px]' : 'w-[170px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(collapsed)}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex sm:hidden">
          <div className="fixed inset-0 bg-[#24222B]/30" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 w-[200px] border-r border-line bg-white">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
              className="absolute right-2 top-3 rounded p-1 text-muted hover:bg-canvas"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {navContent(false)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-10 items-center justify-between gap-3 border-b border-line bg-white px-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded p-1 text-muted hover:bg-canvas sm:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="relative w-[170px] max-w-[45vw] sm:w-[210px]">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search"
                placeholder="Search"
                className="rx-input h-7 w-full pl-7"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-muted" aria-label="Notifications" />
            <div className="h-5 w-px bg-line" />
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign Out"
              title="Sign Out"
              className="flex items-center gap-2 text-left"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-tint text-[10px] font-semibold text-brand">
                {initials}
              </span>
              <span className="hidden sm:block">
                <span className="block text-[11px] font-semibold leading-tight text-ink">
                  {adminName}
                </span>
                <span className="block text-[9px] leading-tight text-muted">System Admin</span>
              </span>
            </button>
          </div>
        </header>

        <main className="rx-page min-h-[calc(100vh-40px)]">
          <Outlet context={{ search, setSearch } satisfies AdminLayoutContext} />
        </main>
      </div>
    </div>
  );
};
