import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Eye, Plus, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  AccountStatus,
  AdminCreatableRole,
  PaginatedMeta,
  UserRecord,
  UserRole,
} from '../types/api';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  Modal,
  PaginationBar,
  StatusBadge,
  formatDate,
  formatRole,
} from '../components/ui';
import { AdminLayoutContext } from '../components/AdminLayout';

type RoleTab = 'all' | 'company' | 'kebele_collector' | 'community_collector';

type ActionModalState =
  | { type: 'approve'; user: UserRecord }
  | { type: 'reject'; user: UserRecord }
  | { type: 'suspend'; user: UserRecord }
  | { type: 'reactivate'; user: UserRecord }
  | null;

interface CreateFormState {
  role: AdminCreatableRole;
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  zoneOrSubcity: string;
  companyName: string;
  registrationNumber: string;
  decisionNotes: string;
  requireEmailVerification: boolean;
}

const INITIAL_CREATE_FORM: CreateFormState = {
  role: 'kebele_collector',
  fullName: '',
  email: '',
  phoneNumber: '',
  password: '',
  confirmPassword: '',
  zoneOrSubcity: '',
  companyName: '',
  registrationNumber: '',
  decisionNotes: '',
  requireEmailVerification: false,
};

function validateStrongPassword(password: string): string | null {
  if (password.length < 12) return 'Password must be at least 12 characters long.';
  if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must include a digit.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a special character.';
  return null;
}

export const UsersPage: React.FC = () => {
  const { search } = useOutletContext<AdminLayoutContext>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialRole = (searchParams.get('role') as UserRole) || '';
  const initialTab: RoleTab =
    initialRole === 'company' ||
    initialRole === 'kebele_collector' ||
    initialRole === 'community_collector'
      ? initialRole
      : 'all';

  const [activeTab, setActiveTab] = useState<RoleTab>(initialTab);
  const [role, setRole] = useState<UserRole | ''>(initialRole);
  const [status, setStatus] = useState<AccountStatus | ''>(
    (searchParams.get('status') as AccountStatus) || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [meta, setMeta] = useState<PaginatedMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailUser, setDetailUser] = useState<UserRecord | null>(null);
  const [actionModal, setActionModal] = useState<ActionModalState>(null);
  const [notesOrReason, setNotesOrReason] = useState('');
  const [zoneInput, setZoneInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateFormState>(INITIAL_CREATE_FORM);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const effectiveRole = activeTab === 'all' ? role : activeTab;
      const res = await adminApi.listUsers({
        page,
        limit: 15,
        role: effectiveRole,
        status,
        search: searchQuery,
      });
      setUsers(res.users);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, activeTab, role, status, searchQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const selectTab = (tab: RoleTab) => {
    setActiveTab(tab);
    setPage(1);
    if (tab !== 'all') {
      setRole(tab);
    } else {
      setRole('');
    }
  };

  const openCreateModal = () => {
    const defaultRole: AdminCreatableRole =
      activeTab === 'company' ||
      activeTab === 'kebele_collector' ||
      activeTab === 'community_collector'
        ? activeTab
        : 'kebele_collector';
    setCreateForm({ ...INITIAL_CREATE_FORM, role: defaultRole });
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError(null);

    const fullName = createForm.fullName.trim();
    const email = createForm.email.trim();
    const phoneDigits = createForm.phoneNumber.replace(/[\s()-]/g, '').trim();

    if (fullName.length < 2) {
      setCreateError('Full name must be at least 2 characters.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setCreateError('Please enter a valid email address.');
      return;
    }
    if (!/^\+?[0-9]{9,15}$/.test(phoneDigits)) {
      setCreateError('Phone number must contain 9 to 15 digits (optional leading +).');
      return;
    }

    const passwordIssue = validateStrongPassword(createForm.password);
    if (passwordIssue) {
      setCreateError(passwordIssue);
      return;
    }
    if (createForm.password !== createForm.confirmPassword) {
      setCreateError('Passwords do not match.');
      return;
    }

    if (createForm.role === 'company') {
      if (createForm.companyName.trim().length < 2) {
        setCreateError('Company name is required.');
        return;
      }
      if (createForm.registrationNumber.trim().length < 2) {
        setCreateError('Registration number is required.');
        return;
      }
    } else if (createForm.zoneOrSubcity.trim().length < 2) {
      setCreateError('Zone or subcity is required for collector accounts.');
      return;
    }

    setCreating(true);
    try {
      const created = await adminApi.createUser({
        role: createForm.role,
        fullName,
        email,
        phoneNumber: phoneDigits,
        password: createForm.password,
        ...(createForm.zoneOrSubcity.trim()
          ? { zoneOrSubcity: createForm.zoneOrSubcity.trim() }
          : {}),
        ...(createForm.role === 'company'
          ? {
              companyName: createForm.companyName.trim(),
              registrationNumber: createForm.registrationNumber.trim(),
            }
          : {}),
        ...(createForm.decisionNotes.trim()
          ? { decisionNotes: createForm.decisionNotes.trim() }
          : {}),
        requireEmailVerification: createForm.requireEmailVerification,
      });

      showToast(
        `${formatRole(created.role)} account created for ${
          created.companyName || created.fullName
        }.`
      );
      setCreateOpen(false);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create account.';
      setCreateError(msg);
      showToast(msg, 'error');
    } finally {
      setCreating(false);
    }
  };

  const openActionModal = (modal: ActionModalState) => {
    setNotesOrReason('');
    setZoneInput(modal?.user.zoneOrSubcity || '');
    setActionModal(modal);
  };

  const openDetail = async (userId: string) => {
    try {
      const full = await adminApi.getUser(userId);
      setDetailUser(full);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not fetch user details.', 'error');
    }
  };

  const handleConfirmAction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!actionModal) return;

    const trimmed = notesOrReason.trim();
    if (
      (actionModal.type === 'reject' || actionModal.type === 'suspend') &&
      trimmed.length < 5
    ) {
      showToast('Please provide a clear reason (at least 5 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (actionModal.type === 'approve') {
        await adminApi.approveUser(actionModal.user.id, {
          ...(trimmed ? { decisionNotes: trimmed } : {}),
          ...(zoneInput.trim() ? { zoneOrSubcity: zoneInput.trim() } : {}),
        });
        showToast(`Approved ${actionModal.user.fullName}.`);
      } else if (actionModal.type === 'reject') {
        await adminApi.rejectUser(actionModal.user.id, trimmed);
        showToast(`Rejected ${actionModal.user.fullName}.`);
      } else if (actionModal.type === 'suspend') {
        await adminApi.updateUserStatus(actionModal.user.id, 'SUSPENDED', trimmed);
        showToast(`Suspended ${actionModal.user.fullName}.`);
      } else if (actionModal.type === 'reactivate') {
        await adminApi.updateUserStatus(
          actionModal.user.id,
          'ACTIVE',
          trimmed || 'Account reactivated by administrator'
        );
        showToast(`Reactivated ${actionModal.user.fullName}.`);
      }
      setActionModal(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: Array<{ id: RoleTab; label: string }> = [
    { id: 'all', label: 'All Users' },
    { id: 'company', label: 'Companies' },
    { id: 'kebele_collector', label: 'Kebele Collectors' },
    { id: 'community_collector', label: 'Community Collectors' },
  ];

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">User Management</h1>
          <p className="rx-subtitle">
            Provision organizations and collectors, verify registrations, and manage account access.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="rx-button">
          <Plus className="h-4 w-4" />
          Add New
        </button>
      </div>

      {/* Category Tabs */}
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Account type tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => selectTab(tab.id)}
            className={`rounded-md border px-4 py-2 text-[15px] font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-brand bg-brand-tint text-brand'
                : 'border-line bg-white text-muted hover:bg-canvas hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rx-filter-row">
        <div className="flex flex-wrap items-end gap-3">
          {activeTab === 'all' && (
            <div>
              <label className="rx-label" htmlFor="user-role-filter">
                Role
              </label>
              <select
                id="user-role-filter"
                aria-label="Filter by role"
                value={role}
                onChange={(event) => {
                  setRole(event.target.value as UserRole | '');
                  setPage(1);
                }}
                className="rx-select w-[190px]"
              >
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="kebele_collector">Kebele Collector</option>
                <option value="community_collector">Community Collector</option>
                <option value="company">Company</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          )}
          <div>
            <label className="rx-label" htmlFor="user-status-filter">
              Status
            </label>
            <select
              id="user-status-filter"
              aria-label="Filter by status"
              value={status}
              onChange={(event) => {
                const next = event.target.value as AccountStatus | '';
                setStatus(next);
                setPage(1);
                setSearchParams(next ? { status: next } : {});
              }}
              className="rx-select w-[190px]"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>
        <span className="text-[14px] text-muted">{meta.total} results</span>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyPanel
          title="No matching users"
          subtitle="Try clearing filters or click Add New to create an account."
        />
      ) : (
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>User / Organization</th>
                  <th>Role</th>
                  <th>Zone / Reg</th>
                  <th>Verification</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="max-w-[260px]">
                      <p className="truncate rx-cell-primary" title={user.companyName || user.fullName}>
                        {user.companyName || user.fullName}
                      </p>
                      <p className="truncate rx-cell-secondary" title={`${user.email} • ${user.phoneNumber}`}>
                        {user.email} • {user.phoneNumber}
                      </p>
                    </td>
                    <td>{formatRole(user.role)}</td>
                    <td>{user.zoneOrSubcity || user.registrationNumber || '—'}</td>
                    <td>
                      <span
                        className={`rx-badge ${
                          user.isEmailVerified
                            ? 'border-[#CFE7DC] bg-[#EAF6F0] text-[#2F6F55]'
                            : 'border-[#F0DFA8] bg-[#FFF7DA] text-[#806015]'
                        }`}
                      >
                        {user.isEmailVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td>
                      <StatusBadge value={user.status} />
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => openDetail(user.id)}
                          className="rx-button-sm"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                        {user.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'approve', user })}
                              className="rx-button-sm-primary"
                            >
                              <UserCheck className="h-4 w-4" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'reject', user })}
                              className="rx-button-sm border-[#F2D2D5] text-[#9A3F4C] hover:bg-[#FDECEF]"
                            >
                              <UserX className="h-4 w-4" />
                              Reject
                            </button>
                          </>
                        )}
                        {user.status === 'ACTIVE' && user.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'suspend', user })}
                            className="rx-button-sm border-[#F0D8C2] text-[#8A5A2B] hover:bg-[#FFF3E8]"
                          >
                            <ShieldAlert className="h-4 w-4" />
                            Suspend
                          </button>
                        )}
                        {user.status === 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'reactivate', user })}
                            className="rx-button-sm"
                          >
                            Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </div>
      )}

      {/* Create Managed Account Modal */}
      <Modal
        open={createOpen}
        title="Add New Account"
        subtitle="Create an approved Kebele Collector, Community Collector, or Company account."
        maxWidthClass="max-w-xl"
        onClose={() => !creating && setCreateOpen(false)}
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4" noValidate>
          {createError && (
            <div
              role="alert"
              className="rounded-md border border-[#F2D2D5] bg-[#FDECEF] px-3.5 py-2.5 text-[14px] text-[#8E3D49]"
            >
              {createError}
            </div>
          )}

          <div>
            <label htmlFor="create-role" className="rx-label">
              Account Type
            </label>
            <select
              id="create-role"
              value={createForm.role}
              onChange={(event) =>
                setCreateForm((prev) => ({
                  ...prev,
                  role: event.target.value as AdminCreatableRole,
                }))
              }
              className="rx-select w-full"
            >
              <option value="kebele_collector">Kebele Collector</option>
              <option value="community_collector">Community Collector</option>
              <option value="company">Company</option>
            </select>
          </div>

          <div className="rx-form-grid">
            <div>
              <label htmlFor="create-fullname" className="rx-label">
                {createForm.role === 'company' ? 'Contact Full Name' : 'Full Name'}
              </label>
              <input
                id="create-fullname"
                type="text"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="e.g. Dawit Kebede"
                className="rx-input w-full"
                required
              />
            </div>

            <div>
              <label htmlFor="create-phone" className="rx-label">
                Phone Number
              </label>
              <input
                id="create-phone"
                type="tel"
                value={createForm.phoneNumber}
                onChange={(e) => setCreateForm((p) => ({ ...p, phoneNumber: e.target.value }))}
                placeholder="+251911223344"
                className="rx-input w-full"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="create-email" className="rx-label">
              Email Address
            </label>
            <input
              id="create-email"
              type="email"
              value={createForm.email}
              onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="name@recyclex.et"
              className="rx-input w-full"
              required
            />
          </div>

          {createForm.role === 'company' ? (
            <>
              <div className="rx-form-grid">
                <div>
                  <label htmlFor="create-company-name" className="rx-label">
                    Company Name
                  </label>
                  <input
                    id="create-company-name"
                    type="text"
                    value={createForm.companyName}
                    onChange={(e) => setCreateForm((p) => ({ ...p, companyName: e.target.value }))}
                    placeholder="e.g. Addis Green Recycling PLC"
                    className="rx-input w-full"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="create-reg-number" className="rx-label">
                    Registration Number
                  </label>
                  <input
                    id="create-reg-number"
                    type="text"
                    value={createForm.registrationNumber}
                    onChange={(e) =>
                      setCreateForm((p) => ({ ...p, registrationNumber: e.target.value }))
                    }
                    placeholder="e.g. REG-2026-104"
                    className="rx-input w-full"
                    required
                  />
                </div>
              </div>
              <div>
                <label htmlFor="create-zone" className="rx-label">
                  Operating Zone / Subcity (optional)
                </label>
                <input
                  id="create-zone"
                  type="text"
                  value={createForm.zoneOrSubcity}
                  onChange={(e) => setCreateForm((p) => ({ ...p, zoneOrSubcity: e.target.value }))}
                  placeholder="e.g. Bole"
                  className="rx-input w-full"
                />
              </div>
            </>
          ) : (
            <div>
              <label htmlFor="create-zone" className="rx-label">
                Assigned Zone / Subcity
              </label>
              <input
                id="create-zone"
                type="text"
                value={createForm.zoneOrSubcity}
                onChange={(e) => setCreateForm((p) => ({ ...p, zoneOrSubcity: e.target.value }))}
                placeholder="e.g. Bole, Yeka, Kirkos"
                className="rx-input w-full"
                required
              />
            </div>
          )}

          <div className="rx-form-grid">
            <div>
              <label htmlFor="create-password" className="rx-label">
                Initial Password
              </label>
              <input
                id="create-password"
                type="password"
                value={createForm.password}
                onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Min 12 chars, A-z, 0-9, symbol"
                className="rx-input w-full"
                required
              />
            </div>
            <div>
              <label htmlFor="create-confirm-password" className="rx-label">
                Confirm Password
              </label>
              <input
                id="create-confirm-password"
                type="password"
                value={createForm.confirmPassword}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, confirmPassword: e.target.value }))
                }
                placeholder="Re-enter password"
                className="rx-input w-full"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="create-notes" className="rx-label">
              Approval / Provisioning Notes (optional)
            </label>
            <input
              id="create-notes"
              type="text"
              value={createForm.decisionNotes}
              onChange={(e) => setCreateForm((p) => ({ ...p, decisionNotes: e.target.value }))}
              placeholder="e.g. Verified trade license and ID"
              className="rx-input w-full"
            />
          </div>

          <label className="flex items-start gap-2.5 rounded-md border border-line bg-canvas/60 p-3 text-[14px] text-ink">
            <input
              type="checkbox"
              checked={createForm.requireEmailVerification}
              onChange={(e) =>
                setCreateForm((p) => ({ ...p, requireEmailVerification: e.target.checked }))
              }
              className="mt-1 h-4 w-4 accent-brand"
            />
            <span>
              Require email verification before first sign-in (sends a verification email link
              instead of pre-verifying the account)
            </span>
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
              className="rx-button-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={creating} className="rx-button">
              {creating ? 'Creating Account...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(detailUser)}
        title={detailUser?.companyName || detailUser?.fullName || 'User Details'}
        subtitle={detailUser ? `${formatRole(detailUser.role)} • ${detailUser.email}` : undefined}
        onClose={() => setDetailUser(null)}
      >
        {detailUser && (
          <dl className="rx-form-grid">
            <DetailField label="Full Name" value={detailUser.fullName} />
            <DetailField label="Phone Number" value={detailUser.phoneNumber} />
            <DetailField label="Role" value={formatRole(detailUser.role)} />
            <div>
              <dt className="rx-detail-label">Account Status</dt>
              <dd className="mt-1">
                <StatusBadge value={detailUser.status} />
              </dd>
            </div>
            <DetailField
              label="Email Verification"
              value={detailUser.isEmailVerified ? 'Verified' : 'Pending Verification'}
            />
            <DetailField label="Zone / Subcity" value={detailUser.zoneOrSubcity || '—'} />
            <DetailField label="Registration Number" value={detailUser.registrationNumber || '—'} />
            <DetailField label="Created" value={formatDate(detailUser.createdAt)} />
            <DetailField label="Last Reviewed" value={formatDate(detailUser.approvalInfo?.reviewedAt)} />
            {detailUser.approvalInfo?.decisionNotes && (
              <div className="sm:col-span-2">
                <dt className="rx-detail-label">Review Notes</dt>
                <dd className="mt-1 rounded-md border border-line bg-canvas p-3 text-[14px] text-ink">
                  {detailUser.approvalInfo.decisionNotes}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      <Modal
        open={Boolean(actionModal)}
        title={
          actionModal?.type === 'approve'
            ? 'Approve Account'
            : actionModal?.type === 'reject'
            ? 'Reject Account'
            : actionModal?.type === 'suspend'
            ? 'Suspend Account'
            : 'Reactivate Account'
        }
        subtitle={
          actionModal
            ? `${actionModal.user.fullName} (${formatRole(actionModal.user.role)})`
            : undefined
        }
        onClose={() => setActionModal(null)}
      >
        {actionModal && (
          <form onSubmit={handleConfirmAction} className="space-y-4">
            {actionModal.type === 'approve' && (
              <div>
                <label htmlFor="zone-input" className="rx-label">
                  Assigned Zone / Subcity (optional)
                </label>
                <input
                  id="zone-input"
                  type="text"
                  value={zoneInput}
                  onChange={(event) => setZoneInput(event.target.value)}
                  placeholder="e.g. Bole, Yeka"
                  className="rx-input w-full"
                />
              </div>
            )}

            <div>
              <label htmlFor="action-note" className="rx-label">
                {actionModal.type === 'approve'
                  ? 'Decision Notes (optional)'
                  : actionModal.type === 'reactivate'
                  ? 'Reactivation Note (optional)'
                  : 'Reason (required)'}
              </label>
              <textarea
                id="action-note"
                rows={3}
                value={notesOrReason}
                onChange={(event) => setNotesOrReason(event.target.value)}
                placeholder="Enter justification for audit trail..."
                className="rx-input h-auto w-full py-2.5"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="rx-button-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={
                  actionModal.type === 'reject' || actionModal.type === 'suspend'
                    ? 'rx-button bg-[#9A3F4C] hover:bg-[#843440]'
                    : 'rx-button'
                }
              >
                {submitting ? 'Submitting...' : 'Confirm'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

const DetailField: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <dt className="rx-detail-label">{label}</dt>
    <dd className="rx-detail-value">{value}</dd>
  </div>
);
