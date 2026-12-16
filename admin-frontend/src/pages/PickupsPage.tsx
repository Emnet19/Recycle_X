import React, { useCallback, useEffect, useState } from 'react';
import { Eye, Search, UserPlus } from 'lucide-react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import {
  PaginatedMeta,
  PickupRecord,
  PickupStatus,
  PickupType,
  PopulatedParty,
  UserRecord,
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

function partyName(party?: PopulatedParty | string | null): string {
  if (!party) return 'Unassigned';
  if (typeof party === 'string') return party;
  return party.companyName || party.fullName || party._id;
}

export const PickupsPage: React.FC = () => {
  const { showToast } = useToast();

  const [status, setStatus] = useState<PickupStatus | ''>('');
  const [type, setType] = useState<PickupType | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [pickups, setPickups] = useState<PickupRecord[]>([]);
  const [meta, setMeta] = useState<PaginatedMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [collectors, setCollectors] = useState<UserRecord[]>([]);
  const [companies, setCompanies] = useState<UserRecord[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [detailPickup, setDetailPickup] = useState<PickupRecord | null>(null);
  const [assignTarget, setAssignTarget] = useState<PickupRecord | null>(null);
  const [selectedCollectorId, setSelectedCollectorId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPickups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listPickups({
        page,
        limit: 15,
        status,
        type,
        search: searchQuery,
      });
      setPickups(res.items);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pickup requests.');
    } finally {
      setLoading(false);
    }
  }, [page, status, type, searchQuery]);

  const loadAssignees = useCallback(async () => {
    try {
      const [kebele, community, comp] = await Promise.all([
        adminApi.listUsers({ role: 'kebele_collector', status: 'ACTIVE', limit: 100 }),
        adminApi.listUsers({ role: 'community_collector', status: 'ACTIVE', limit: 100 }),
        adminApi.listUsers({ role: 'company', status: 'ACTIVE', limit: 100 }),
      ]);
      setCollectors([...kebele.users, ...community.users]);
      setCompanies(comp.users);
    } catch {
      // Non-blocking: list loads on demand if needed.
    }
  }, []);

  useEffect(() => {
    loadPickups();
  }, [loadPickups]);

  useEffect(() => {
    loadAssignees();
  }, [loadAssignees]);

  const openAssignModal = (pickup: PickupRecord) => {
    const existingCollectorId =
      typeof pickup.assignedCollectorId === 'object'
        ? pickup.assignedCollectorId?._id ?? ''
        : pickup.assignedCollectorId ?? '';
    const existingCompanyId =
      typeof pickup.companyId === 'object'
        ? pickup.companyId?._id ?? ''
        : pickup.companyId ?? '';
    setSelectedCollectorId(existingCollectorId || collectors[0]?.id || '');
    setSelectedCompanyId(existingCompanyId);
    setAssignNote('');
    setAssignTarget(pickup);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !selectedCollectorId) {
      showToast('Please select an active collector.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await adminApi.assignCollector(assignTarget._id, {
        collectorId: selectedCollectorId,
        ...(selectedCompanyId ? { companyId: selectedCompanyId } : {}),
        ...(assignNote.trim() ? { note: assignNote.trim() } : {}),
      });
      showToast('Collector assigned successfully.');
      setAssignTarget(null);
      await loadPickups();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to assign collector.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelPickup = async (pickup: PickupRecord) => {
    try {
      await adminApi.updatePickupStatus(pickup._id, {
        status: 'CANCELLED',
        note: 'Cancelled by administrator',
      });
      showToast('Pickup cancelled.');
      setDetailPickup(null);
      await loadPickups();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Pickup Requests & Dispatch</h1>
        <p className="text-sm text-slate-500">
          Monitor pickup requests, assign or reassign active collectors, and inspect collection trails.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setSearchQuery(searchInput.trim());
          }}
          className="min-w-[220px] flex-1"
        >
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            Search Street, Subcity, or Kebele
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="e.g. Bole, Kirkos, Kebele 04..."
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
          <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
          <select
            aria-label="Filter pickups by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as PickupStatus | '');
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Type</label>
          <select
            aria-label="Filter pickups by type"
            value={type}
            onChange={(e) => {
              setType(e.target.value as PickupType | '');
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Types</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="EMERGENCY">Emergency</option>
          </select>
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={loadPickups} />}

      {loading ? (
        <LoadingPanel label="Loading pickup requests..." />
      ) : pickups.length === 0 ? (
        <EmptyPanel
          title="No pickup requests found"
          subtitle="Adjust the status/type filters or search terms to view other pickups."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Location & Materials</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Assigned Collector</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pickups.map((p) => {
                  const canAssign = ['PENDING', 'ASSIGNED', 'REJECTED'].includes(p.status);
                  return (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {p.address.subcity} — {p.address.street}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.categories.join(', ')} •{' '}
                          {p.actualWeightKg ?? p.estimatedWeightKg ?? '—'} kg
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {partyName(p.customerId)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {partyName(p.assignedCollectorId)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={p.type} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge value={p.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailPickup(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </button>
                          {canAssign && (
                            <button
                              type="button"
                              onClick={() => openAssignModal(p)}
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              {p.assignedCollectorId ? 'Reassign' : 'Assign'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar meta={meta} onPageChange={setPage} />
        </div>
      )}

      {/* Assign Collector Modal */}
      <Modal
        open={Boolean(assignTarget)}
        title={
          assignTarget?.assignedCollectorId
            ? 'Reassign Collector'
            : 'Assign Collector to Pickup'
        }
        subtitle={
          assignTarget
            ? `${assignTarget.address.subcity} (${assignTarget.categories.join(', ')})`
            : undefined
        }
        onClose={() => setAssignTarget(null)}
      >
        {assignTarget && (
          <form onSubmit={handleAssignSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="assign-collector"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Active Collector
              </label>
              <select
                id="assign-collector"
                value={selectedCollectorId}
                onChange={(e) => setSelectedCollectorId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="">Select a collector...</option>
                {collectors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({formatRole(c.role)}
                    {c.zoneOrSubcity ? ` • ${c.zoneOrSubcity}` : ''})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="assign-company"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Receiving Company (optional)
              </label>
              <select
                id="assign-company"
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="">None specified</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName || c.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Dispatch Note (optional)
              </label>
              <input
                type="text"
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
                placeholder="Instructions for collector..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedCollectorId}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Assigning...' : 'Save Assignment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Pickup Detail Modal */}
      <Modal
        open={Boolean(detailPickup)}
        title="Pickup Details"
        subtitle={detailPickup ? `${detailPickup.address.subcity} • ${detailPickup._id}` : undefined}
        onClose={() => setDetailPickup(null)}
      >
        {detailPickup && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <div className="mt-1">
                  <StatusBadge value={detailPickup.status} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Type</p>
                <div className="mt-1">
                  <StatusBadge value={detailPickup.type} />
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-medium text-slate-900">{partyName(detailPickup.customerId)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Assigned Collector</p>
                <p className="font-medium text-slate-900">
                  {partyName(detailPickup.assignedCollectorId)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Scheduled For</p>
                <p className="font-medium text-slate-900">
                  {formatDate(detailPickup.scheduledDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Weight</p>
                <p className="font-medium text-slate-900">
                  {detailPickup.actualWeightKg != null
                    ? `${detailPickup.actualWeightKg} kg (actual)`
                    : detailPickup.estimatedWeightKg != null
                    ? `${detailPickup.estimatedWeightKg} kg (est.)`
                    : '—'}
                </p>
              </div>
            </div>

            {detailPickup.notes && (
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <span className="font-semibold">Customer Notes:</span> {detailPickup.notes}
              </div>
            )}

            {detailPickup.statusHistory && detailPickup.statusHistory.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status Timeline
                </p>
                <ul className="space-y-2 border-l-2 border-slate-200 pl-3 text-xs">
                  {detailPickup.statusHistory.map((h, i) => (
                    <li key={i}>
                      <span className="font-semibold text-slate-900">{h.status}</span>{' '}
                      <span className="text-slate-500">• {formatDate(h.changedAt)}</span>
                      {h.note && <p className="text-slate-600">{h.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(detailPickup.status) && (
              <div className="flex justify-end border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => handleCancelPickup(detailPickup)}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Cancel Pickup
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
