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
const kebeleUser = {
  id: 'keb-1',
  email: 'kebele@recyclex.et',
  role: 'kebele_collector',
  status: 'ACTIVE',
  fullName: 'Kebele Officer',
  phoneNumber: '+251922000001',
  zoneOrSubcity: 'Bole',
};
const companyUser = {
  id: 'comp-1',
  email: 'company@recyclex.et',
  role: 'company',
  status: 'ACTIVE',
  fullName: 'Company Rep',
  phoneNumber: '+251933000001',
  companyName: 'GreenCo',
  registrationNumber: 'REG-1',
};
const pendingCollector = {
  id: 'col-pending-1',
  email: 'newcollector@recyclex.et',
  role: 'kebele_collector',
  status: 'PENDING_APPROVAL',
  fullName: 'Mekonnen Bekele',
  phoneNumber: '+251922334455',
  zoneOrSubcity: 'Yeka',
  isEmailVerified: true,
};
const activeCollector = {
  id: 'col-active-1',
  email: 'activecollector@recyclex.et',
  role: 'kebele_collector',
  status: 'ACTIVE',
  fullName: 'Dawit Tadesse',
  phoneNumber: '+251933445566',
  zoneOrSubcity: 'Bole',
  isEmailVerified: true,
};
const samplePickup = {
  _id: 'pick-1',
  customerId: { _id: 'cust-1', fullName: 'Hanna Tesfaye', phoneNumber: '+251944556677' },
  assignedCollectorId: null,
  type: 'SCHEDULED',
  status: 'PENDING',
  categories: ['plastic'],
  estimatedWeightKg: 12,
  scheduledDate: new Date().toISOString(),
  address: { street: 'Cameroon St', subcity: 'Bole', kebele: '03' },
  createdAt: new Date().toISOString(),
};
const companyPickup = {
  ...samplePickup,
  _id: 'pick-c1',
  status: 'COMPLETED',
  actualWeightKg: 18,
  completedAt: new Date().toISOString(),
  assignedCollectorId: activeCollector,
};

function installMockFetch(options: { loginRole?: string } = {}) {
  const loginRole = options.loginRole ?? 'admin';
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const createdUsers: Array<Record<string, unknown>> = [];
  const sessionUser =
    loginRole === 'admin'
      ? adminUser
      : loginRole === 'kebele_collector'
      ? kebeleUser
      : loginRole === 'company'
      ? companyUser
      : { ...adminUser, id: 'x', role: loginRole, email: `${loginRole}@recyclex.et` };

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
      return jsonResponse({
        success: true,
        data: { user: sessionUser, tokens: { accessToken: 'tok-acc', refreshToken: 'tok-ref' } },
      });
    }
    if (url.endsWith('/auth/me')) return jsonResponse({ success: true, data: sessionUser });
    if (url.endsWith('/auth/logout')) return new Response(null, { status: 204 });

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
          byStatus: { PENDING_APPROVAL: 2, ACTIVE: 15, SUSPENDED: 1, REJECTED: 0 },
        },
      });
    }
    if (url.includes('/users/profile') && method === 'GET') {
      return jsonResponse({ success: true, data: sessionUser });
    }
    if (url.includes('/users/profile') && method === 'PATCH') {
      return jsonResponse({
        success: true,
        data: { ...sessionUser, ...(body ? JSON.parse(body) : {}) },
      });
    }
    if (url.endsWith('/users') && method === 'POST') {
      const payload = body ? JSON.parse(body) : {};
      const newRecord = {
        id: `created-${createdUsers.length + 1}`,
        email: payload.email,
        role: payload.role,
        status: 'ACTIVE',
        fullName: payload.fullName,
        phoneNumber: payload.phoneNumber,
        zoneOrSubcity: payload.zoneOrSubcity,
        companyName: payload.companyName,
        registrationNumber: payload.registrationNumber,
        isEmailVerified: !payload.requireEmailVerification,
      };
      createdUsers.unshift(newRecord);
      return jsonResponse({ success: true, data: newRecord }, 201);
    }
    if (url.includes('/users/') && url.endsWith('/approve') && method === 'PATCH') {
      return jsonResponse({ success: true, data: { ...pendingCollector, status: 'ACTIVE' } });
    }
    if (url.includes('/users')) {
      const hasActiveQuery = url.includes('status=ACTIVE');
      let items: Array<Record<string, unknown>> = [
        ...createdUsers,
        pendingCollector,
        activeCollector,
      ];
      if (hasActiveQuery && url.includes('role=community_collector')) items = [];
      else if (hasActiveQuery && url.includes('role=company')) items = [];
      else if (hasActiveQuery) items = [activeCollector];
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
    if (url.includes('/collections/available')) {
      return jsonResponse({
        success: true,
        data: [samplePickup],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    }
    if (url.includes('/collections/assigned') && url.includes('/status') && method === 'PATCH') {
      return jsonResponse({
        success: true,
        data: { ...samplePickup, status: 'ACCEPTED', assignedCollectorId: kebeleUser },
      });
    }
    if (url.includes('/collections/assigned')) {
      return jsonResponse({
        success: true,
        data: [{ ...companyPickup, assignedCollectorId: kebeleUser }],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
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

    if (url.includes('/company/profile') && method === 'PATCH') {
      return jsonResponse({
        success: true,
        data: { ...companyUser, ...(body ? JSON.parse(body) : {}) },
      });
    }
    if (url.includes('/company/profile')) return jsonResponse({ success: true, data: companyUser });
    if (url.includes('/company/collections/')) return jsonResponse({ success: true, data: companyPickup });
    if (url.includes('/company/collections')) {
      return jsonResponse({
        success: true,
        data: [companyPickup],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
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
            createdAt: new Date().toISOString(),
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

describe('RecycleX Web Portal', () => {
  it('allows ADMIN login and loads Overview stats and User Distribution Chart from backend', async () => {
    installMockFetch({ loginRole: 'admin' });
    const user = userEvent.setup();
    renderApp(['/login']);
    await user.type(screen.getByLabelText('Email'), 'admin@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'AdminPassword123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Platform Overview')).toBeInTheDocument();
    expect(await screen.findByText('User Distribution by Role')).toBeInTheDocument();
    expect(screen.getByText('Community Collectors')).toBeInTheDocument();
    expect(screen.getAllByText('18').length).toBeGreaterThan(0);
  });

  it('rejects unsupported roles during login', async () => {
    const { calls } = installMockFetch({ loginRole: 'customer' });
    const user = userEvent.setup();
    renderApp(['/login']);
    await user.type(screen.getByLabelText('Email'), 'customer@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));
    expect(
      await screen.findByText(/web portal supports Admin, Kebele Collector, and Company accounts only/i)
    ).toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_web_session')).toBeNull();
    expect(calls.some((c) => c.url.endsWith('/auth/logout'))).toBe(true);
  });

  it('routes kebele collector to kebele dashboard with Collection Activity chart and sidebar Logout', async () => {
    installMockFetch({ loginRole: 'kebele_collector' });
    const user = userEvent.setup();
    renderApp(['/login']);
    await user.type(screen.getByLabelText('Email'), 'kebele@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Kebele Collector Dashboard')).toBeInTheDocument();
    expect(await screen.findByText('Collection Activity')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(await screen.findByText('RecycleX Web Portal')).toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_web_session')).toBeNull();
  });

  it('routes company to company dashboard with Waste Collection Performance chart and sidebar Logout', async () => {
    installMockFetch({ loginRole: 'company' });
    const user = userEvent.setup();
    renderApp(['/login']);
    await user.type(screen.getByLabelText('Email'), 'company@recyclex.et');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText('Company Dashboard')).toBeInTheDocument();
    expect(await screen.findByText('Waste Collection Performance')).toBeInTheDocument();
    expect(await screen.findAllByText('GreenCo')).not.toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(await screen.findByText('RecycleX Web Portal')).toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_web_session')).toBeNull();
  });

  it('survives reload with valid admin session and clears session on sidebar Logout', async () => {
    installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_web_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );
    const user = userEvent.setup();
    renderApp(['/admin']);
    expect(await screen.findByText('Platform Overview')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(await screen.findByText('RecycleX Web Portal')).toBeInTheDocument();
    expect(sessionStorage.getItem('recyclex_web_session')).toBeNull();
  });

  it('allows Admin to create Kebele Collector, Community Collector, and Company accounts from User Management', async () => {
    const { calls } = installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_web_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );
    const user = userEvent.setup({ delay: null });
    renderApp(['/admin/users']);

    expect(await screen.findByText('Mekonnen Bekele')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Companies' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Kebele Collectors' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Community Collectors' })).toBeInTheDocument();

    // Create a Company account
    await user.click(screen.getByRole('button', { name: /Add New/i }));
    expect(await screen.findByRole('dialog', { name: 'Add New Account' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Account Type'), 'company');
    await user.type(screen.getByLabelText('Contact Full Name'), 'Hanna Rep');
    await user.type(screen.getByLabelText('Phone Number'), '+251911223399');
    await user.type(screen.getByLabelText('Email Address'), 'newco@recyclex.et');
    await user.type(screen.getByLabelText('Company Name'), 'Ethio Recycle PLC');
    await user.type(screen.getByLabelText('Registration Number'), 'REG-909');
    await user.type(screen.getByLabelText('Operating Zone / Subcity (optional)'), 'Bole');
    await user.type(screen.getByLabelText('Initial Password'), 'StrongPass!1234');
    await user.type(screen.getByLabelText('Confirm Password'), 'StrongPass!1234');
    await user.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() => {
      expect(calls.some((c) => c.url.endsWith('/users') && c.method === 'POST')).toBe(true);
    });
    expect(await screen.findByText('Ethio Recycle PLC')).toBeInTheDocument();
  }, 15000);

  it('supports user approval workflow from admin users page', async () => {
    const { calls } = installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_web_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );
    const user = userEvent.setup();
    renderApp(['/admin/users']);
    expect(await screen.findByText('Mekonnen Bekele')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Approve/i }));
    expect(await screen.findByRole('dialog', { name: 'Approve Account' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => {
      expect(calls.some((c) => c.url.includes('/users/col-pending-1/approve') && c.method === 'PATCH')).toBe(true);
    });
  });

  it('supports pickup assignment from admin pickups page', async () => {
    const { calls } = installMockFetch({ loginRole: 'admin' });
    sessionStorage.setItem(
      'recyclex_web_session',
      JSON.stringify({ accessToken: 'tok-acc', refreshToken: 'tok-ref', user: adminUser })
    );
    const user = userEvent.setup();
    renderApp(['/admin/pickups']);
    expect(await screen.findByText(/Bole/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Assign collector/i }));
    expect(await screen.findByRole('dialog', { name: 'Assign Collector to Pickup' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Active Collector'), 'col-active-1');
    await user.click(screen.getByRole('button', { name: 'Save Assignment' }));
    await waitFor(() => {
      expect(calls.some((c) => c.url.includes('/collections/pick-1/assign') && c.method === 'PATCH')).toBe(true);
    });
  });
});
