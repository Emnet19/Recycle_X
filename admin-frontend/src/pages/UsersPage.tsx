import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Eye, ShieldAlert, UserCheck, UserX } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { AccountStatus, PaginatedMeta, UserRecord, UserRole } from '../types/api';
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

type ActionModalState =
  | { type: 'approve'; user: UserRecord }
  | { type: 'reject'; user: UserRecord }
  | { type: 'suspend'; user: UserRecord }
  | { type: 'reactivate'; user: UserRecord }
  | null;

export const UsersPage: React.FC = () => {
  const { search } = useOutletContext<AdminLayoutContext>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [role, setRole] = useState<UserRole | ''>((searchParams.get('role') as UserRole) || '');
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

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">User Management</h1>
          <p className="rx-subtitle">
            Inspect user accounts, verify collector/company registrations, and manage account states.
          </p>
        </div>
      </div>

      <div className="rx-filter-row">
        <div className="flex items-end gap-2">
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
              className="rx-select w-[150px]"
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
              className="rx-select w-[145px]"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>
        <span className="text-[10px] text-muted">{meta.total} results</span>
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
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>User / Organization</th>
                  <th>Role</th>
                  <th>Zone / Reg</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="max-w-[210px]">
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
                      <StatusBadge value={user.status} />
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(user.id)}
                          className="rx-button-secondary px-2 py-1"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </button>
                        {user.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'approve', user })}
                              className="rx-button px-2 py-1"
                            >
                              <UserCheck className="h-3 w-3" />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal({ type: 'reject', user })}
                              className="rx-button-secondary border-[#F2D2D5] px-2 py-1 text-[#9A3F4C] hover:bg-[#FDECEF]"
                            >
                              <UserX className="h-3 w-3" />
                              Reject
                            </button>
                          </>
                        )}
                        {user.status === 'ACTIVE' && user.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'suspend', user })}
                            className="rx-button-secondary border-[#F0D8C2] px-2 py-1 text-[#8A5A2B] hover:bg-[#FFF3E8]"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            Suspend
                          </button>
                        )}
                        {user.status === 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => openActionModal({ type: 'reactivate', user })}
                            className="rx-button-secondary px-2 py-1"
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
            <DetailField label="Zone / Subcity" value={detailUser.zoneOrSubcity || '—'} />
            <DetailField label="Registration Number" value={detailUser.registrationNumber || '—'} />
            <DetailField label="Created" value={formatDate(detailUser.createdAt)} />
            <DetailField label="Last Reviewed" value={formatDate(detailUser.approvalInfo?.reviewedAt)} />
            {detailUser.approvalInfo?.decisionNotes && (
              <div className="sm:col-span-2">
                <dt className="rx-detail-label">Review Notes</dt>
                <dd className="mt-1 rounded border border-line bg-canvas p-2 text-[10px] text-ink">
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
          <form onSubmit={handleConfirmAction} className="space-y-3">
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
                  className="rx-input h-8 w-full"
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
                className="rx-input h-auto w-full py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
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
