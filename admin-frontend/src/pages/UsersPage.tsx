import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, UserCheck, UserX, ShieldAlert, Eye } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  AccountStatus,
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

type ActionModalState =
  | { type: 'approve'; user: UserRecord }
  | { type: 'reject'; user: UserRecord }
  | { type: 'suspend'; user: UserRecord }
  | { type: 'reactivate'; user: UserRecord }
  | null;

export const UsersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [role, setRole] = useState<UserRole | ''>(
    (searchParams.get('role') as UserRole) || ''
  );
  const [status, setStatus] = useState<AccountStatus | ''>(
    (searchParams.get('status') as AccountStatus) || ''
  );
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listUsers({
        page,
        limit: 15,
        role,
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
  }, [page, role, status, searchQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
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

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">User Management & Approvals</h1>
        <p className="text-sm text-slate-500">
          Inspect user accounts, verify collector/company registrations, and manage account states.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <form onSubmit={handleSearchSubmit} className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-semibold text-slate-600">Search</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, email, or phone..."
                className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Search
            </button>
          </div>
        </form>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Role</label>
          <select
            aria-label="Filter by role"
            value={role}
            onChange={(e) => {
              const next = e.target.value as UserRole | '';
              setRole(next);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Roles</option>
            <option value="customer">Customer</option>
            <option value="kebele_collector">Kebele Collector</option>
            <option value="community_collector">Community Collector</option>
            <option value="company">Company</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              const next = e.target.value as AccountStatus | '';
              setStatus(next);
              setPage(1);
              setSearchParams(next ? { status: next } : {});
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyPanel
          title="No matching users"
          subtitle="Try clearing the search query or adjusting the role/status filters."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">User / Organization</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Zone / Reg</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {u.companyName || u.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {u.email} • {u.phoneNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {formatRole(u.role)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.zoneOrSubcity || u.registrationNumber || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={u.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(u.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        {u.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'approve', user: u })}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'reject', user: u })}
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              <UserX className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          </>
                        )}
                        {u.status === 'ACTIVE' && u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'suspend', user: u })}
                            className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-800 hover:bg-orange-100"
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Suspend
                          </button>
                        )}
                        {u.status === 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'reactivate', user: u })}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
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

      {/* User Detail Modal */}
      <Modal
        open={Boolean(detailUser)}
        title={detailUser?.companyName || detailUser?.fullName || 'User Details'}
        subtitle={detailUser ? `${formatRole(detailUser.role)} • ${detailUser.email}` : undefined}
        onClose={() => setDetailUser(null)}
      >
        {detailUser && (
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <DetailField label="Full Name" value={detailUser.fullName} />
            <DetailField label="Phone Number" value={detailUser.phoneNumber} />
            <DetailField label="Role" value={formatRole(detailUser.role)} />
            <div>
              <dt className="text-xs font-medium text-slate-500">Account Status</dt>
              <dd className="mt-1">
                <StatusBadge value={detailUser.status} />
              </dd>
            </div>
            <DetailField label="Zone / Subcity" value={detailUser.zoneOrSubcity || '—'} />
            <DetailField
              label="Registration Number"
              value={detailUser.registrationNumber || '—'}
            />
            <DetailField label="Created" value={formatDate(detailUser.createdAt)} />
            <DetailField
              label="Last Reviewed"
              value={formatDate(detailUser.approvalInfo?.reviewedAt)}
            />
            {detailUser.approvalInfo?.decisionNotes && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Review Notes</dt>
                <dd className="mt-1 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                  {detailUser.approvalInfo.decisionNotes}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      {/* Action Confirmation Modal */}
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
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Assigned Zone / Subcity (optional)
                </label>
                <input
                  type="text"
                  value={zoneInput}
                  onChange={(e) => setZoneInput(e.target.value)}
                  placeholder="e.g. Bole, Yeka"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {actionModal.type === 'approve'
                  ? 'Decision Notes (optional)'
                  : actionModal.type === 'reactivate'
                  ? 'Reactivation Note (optional)'
                  : 'Reason (required)'}
              </label>
              <textarea
                rows={3}
                value={notesOrReason}
                onChange={(e) => setNotesOrReason(e.target.value)}
                placeholder="Enter justification for audit trail..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
                  actionModal.type === 'reject' || actionModal.type === 'suspend'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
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
    <dt className="text-xs font-medium text-slate-500">{label}</dt>
    <dd className="mt-0.5 font-medium text-slate-900">{value}</dd>
  </div>
);
