import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { AppRoutes } from '../App';

const adminUser = {
  id: 'admin-1',
  email: 'admin@recyclex.et',
  role: 'admin',
  status: 'ACTIVE',
  fullName: 'System Admin',
  phoneNumber: '+251911000001',
};

const pendingCollector = {
  id: 'col-pending-1',
  email: 'newcollector@recyclex.et',
  role: 'kebele_collector',
  status: 'PENDING_APPROVAL',
  fullName: 'Mekonnen Bekele',
  phoneNumber: '+251922334455',
  zoneOrSubcity: 'Yeka',
};

const activeCollector = {
  id: 'col-active-1',
  email: 'activecollector@recyclex.et',
  role: 'kebele_collector',
  status: 'ACTIVE',
  fullName: 'Dawit Tadesse',
  phoneNumber: '+251933445566',
  zoneOrSubcity: 'Bole',
};

const samplePickup = {
  _id: 'pick-1',
  customerId: { _id: 'cust-1', fullName: 'Hanna Tesfaye', phoneNumber: '+251944556677' },
  assignedCollectorId: null,
  type: 'SCHEDULED',
  status: 'PENDING',
  categories: ['plastic'],
  estimatedWeightKg: 12,
  scheduledDate: '2026-12-16T10:00:00.000Z',
  address: { street: 'Cameroon St', subcity: 'Bole', kebele: '03' },
  createdAt: '2026-12-15T09:00:00.000Z',
};

function installMockFetch(options: { loginRole?: string } = {}) {
  const loginRole = options.loginRole ?? 'admin';
  const calls: Array<{ url: string; method: string; body?: string }> = [];

  const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = typeof init?.body === 'string' ? init.body : undefined;
    calls.push({ url, method, body });

    const jsonResponse = (payload: unknown, status = 200) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });

    if (url.endsWith('/auth/login')) {
      const userObj =
        loginRole === 'admin'
          ? adminUser
          : { ...adminUser, id: 'non-admin-1', role: loginRole, email: `${loginRole}@recyclex.et` };
      return jsonResponse({
        success: true,
        data: {
          user: userObj,
          tokens: { accessToken: 'tok-acc', refreshToken: 'tok-ref' },
        },
      });
    }

    if (url.endsWith('/auth/me')) {
      const userObj =
        loginRole === 'admin'
          ? adminUser
          : { ...adminUser, id: 'non-admin-1', role: loginRole, email: `${loginRole}@recyclex.et` };
      return jsonResponse({ success: true, data: userObj });
    }

    if (url.endsWith('/auth/logout')) {
      return new Response(null, { status: 204 });
    }

    if (url.endsWith('/users/stats')) {
      return jsonResponse({
        success: true,
        data: {
          totalUsers: 18,
          byRole: {
            customer: 10,
            kebele_collector: 4,
            community_collector: 2,
            company: 1,
            admin: 1,
          },
          byStatus: {
            PENDING_APPROVAL: 2,
            ACTIVE: 15,
            SUSPENDED: 1,
            REJECTED: 0,
          },
        },
      });
    }

    if (url.includes('/users/') && url.endsWith('/approve') && method === 'PATCH') {
      return jsonResponse({
        success: true,
        data: { ...pendingCollector, status: 'ACTIVE' },
      });
    }

    if (url.includes('/users')) {
      const hasActiveQuery = url.includes('status=ACTIVE');
      let items = [pendingCollector, activeCollector];
      if (hasActiveQuery && url.includes('role=community_collector')) {
        items = [];
      } else if (hasActiveQuery && url.includes('role=company')) {
        items = [];
      } else if (hasActiveQuery) {
        items = [activeCollector];
      }
      return jsonResponse({
        success: true,
        data: items,
        meta: { page: 1, limit: 15, total: items.length, totalPages: 1 },
      });
    }

    if (url.endsWith('/collections/stats')) {
      return jsonResponse({
        success: true,
        data: {
          totalPickups: 7,
          byStatus: {
            PENDING: 2,
            ASSIGNED: 2,
            ACCEPTED: 1,
            IN_PROGRESS: 0,
            COMPLETED: 2,
            CANCELLED: 0,
            REJECTED: 0,
          },
          byType: { SCHEDULED: 5, EMERGENCY: 2 },
        },
      });
    }

    if (url.includes('/collections/') && url.endsWith('/assign') && method === 'PATCH') {
      return jsonResponse({
        success: true,
        data: { ...samplePickup, status: 'ASSIGNED', assignedCollectorId: activeCollector },
      });
    }

    if (url.includes('/collections')) {
      return jsonResponse({
        success: true,
        data: [samplePickup],
        meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
      });
    }

    if (url.includes('/audit')) {
      return jsonResponse({
        success: true,
        data: [
          {
            _id: 'aud-1',
            action: 'ACCOUNT_STATUS_CHANGED',
            actorId: { _id: 'admin-1', fullName: 'System Admin', email: 'admin@recyclex.et', role: 'admin' },
            targetId: 'col-pending-1',
            targetModel: 'User',
            success: true,
            createdAt: '2026-12-16T08:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    }

    return jsonResponse({ success: true, data: [] });
  });

  vi.stubGlobal('fetch', mockFetch);
  return { mockFetch, calls };
}

function renderApp(initialEntries: string[] = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

describe('RecycleX Admin Portal', () => {
  it('allows ADMIN login and loads Overview stats from backend', async () => {
    installMockFetch({ loginRole: 'admin' });
    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('Admin Email'), 'admin@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'AdminPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Platform Overview')).toBeInTheDocument();
    expect(await screen.findByText('18')).toBeInTheDocument();
    expect(screen.getByText('Review pending approvals')).toBeInTheDocument();
    expect(screen.getByText('Recent platform activity')).toBeInTheDocument();
  });

  it('rejects non-ADMIN roles during login and blocks dashboard access', async () => {
    const { calls } = installMockFetch({ loginRole: 'customer' });
    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('Admin Email'), 'customer@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByText(/Only ADMIN accounts are permitted in this portal/i)
    ).toBeInTheDocument();
    expect(screen.queryByText('Platform Overview')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_admin_session')).toBeNull();
    expect(calls.some((c) => c.url.endsWith('/auth/logout'))).toBe(true);
  });

  it('survives page reload with valid session and clears session on logout', async () => {
    installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_admin_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );

    const user = userEvent.setup();
    renderApp(['/']);

    expect(await screen.findByText('Platform Overview')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Sign Out/i }));

    expect(await screen.findByText('RecycleX Admin Portal')).toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_admin_session')).toBeNull();
  });

  it('supports user management and account approval workflow', async () => {
    const { calls } = installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_admin_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );

    const user = userEvent.setup();
    renderApp(['/users']);

    expect(await screen.findByText('Mekonnen Bekele')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Approve/i }));

    expect(await screen.findByRole('dialog', { name: 'Approve Account' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => {
      expect(calls.some((c) => c.url.includes('/users/col-pending-1/approve') && c.method === 'PATCH')).toBe(
        true
      );
    });
  });

  it('supports pickup listing and collector assignment', async () => {
    const { calls } = installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_admin_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );

    const user = userEvent.setup();
    renderApp(['/pickups']);

    expect(await screen.findByText(/Bole — Cameroon St/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Assign/i }));

    const dialog = await screen.findByRole('dialog', { name: 'Assign Collector to Pickup' });
    expect(dialog).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Active Collector'), 'col-active-1');
    await user.click(screen.getByRole('button', { name: 'Save Assignment' }));

    await waitFor(() => {
      expect(calls.some((c) => c.url.includes('/collections/pick-1/assign') && c.method === 'PATCH')).toBe(
        true
      );
    });
  });

  it('renders read-only audit logs from backend', async () => {
    installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_admin_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );

    renderApp(['/audit-logs']);

    expect(await screen.findByText('Security Audit Trail')).toBeInTheDocument();
    expect(
      await screen.findByRole('cell', { name: 'ACCOUNT_STATUS_CHANGED' })
    ).toBeInTheDocument();
    expect(screen.getByText('SUCCESS')).toBeInTheDocument();
  });
});
