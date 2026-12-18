import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Eye, UserPlus } from 'lucide-react';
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
import { AdminLayoutContext } from '../components/AdminLayout';

function partyName(party?: PopulatedParty | string | null): string {
  if (!party) return 'Unassigned';
  if (typeof party === 'string') return party;
  return party.companyName || party.fullName || party._id;
}

export const PickupsPage: React.FC = () => {
  const { search } = useOutletContext<AdminLayoutContext>();
  const { showToast } = useToast();

  const [status, setStatus] = useState<PickupStatus | ''>('');
  const [type, setType] = useState<PickupType | ''>('');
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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearchQuery(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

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
      setCollectors([]);
      setCompanies([]);
    }
  }, []);

  useEffect(() => {
    loadPickups();
  }, [loadPickups]);

  useEffect(() => {
    loadAssignees();
  }, [loadAssignees]);

  const canAssign = (pickup: PickupRecord) =>
    ['PENDING', 'ASSIGNED', 'REJECTED'].includes(pickup.status);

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
    setDetailPickup(null);
    setAssignTarget(pickup);
  };

  const handleAssignSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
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
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Pickup Request Management</h1>
          <p className="rx-subtitle">
            Monitor all household requests, filter by status, and assign Kebele or Community
            collectors.
          </p>
        </div>
      </div>

      <div className="rx-filter-row">
        <div className="flex items-end gap-2">
          <div>
            <label className="rx-label" htmlFor="pickup-status-filter">
              Status
            </label>
            <select
              id="pickup-status-filter"
              aria-label="Filter pickups by status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as PickupStatus | '');
                setPage(1);
              }}
              className="rx-select w-[130px]"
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
            <label className="rx-label" htmlFor="pickup-type-filter">
              Type
            </label>
            <select
              id="pickup-type-filter"
              aria-label="Filter pickups by type"
              value={type}
              onChange={(event) => {
                setType(event.target.value as PickupType | '');
                setPage(1);
              }}
              className="rx-select w-[110px]"
            >
              <option value="">All Types</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="EMERGENCY">Emergency</option>
            </select>
          </div>
        </div>
        <span className="text-[10px] text-muted">{meta.total} results</span>
      </div>

      {error && <ErrorPanel message={error} onRetry={loadPickups} />}

      {loading ? (
        <LoadingPanel label="Loading pickup requests..." />
      ) : pickups.length === 0 ? (
        <EmptyPanel
          title="No pickup requests found"
          subtitle="Adjust the filters or search to view other pickups."
        />
      ) : (
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Customer &amp; Area</th>
                  <th>Category</th>
                  <th>Assigned Collector</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pickups.map((pickup) => {
                  const weight = pickup.actualWeightKg ?? pickup.estimatedWeightKg;
                  const category = pickup.categories.join(', ') || '—';
                  const customer = partyName(pickup.customerId);
                  const area = [pickup.address.subcity, pickup.address.street]
                    .filter(Boolean)
                    .join(' — ');
                  return (
                    <tr key={pickup._id}>
                      <td>
                        <span className="font-mono text-[10px] font-semibold text-ink" title={pickup._id}>
                          #{pickup._id.slice(-8).toUpperCase()}
                        </span>
                      </td>
                      <td className="max-w-[190px]">
                        <p className="truncate rx-cell-primary" title={customer}>
                          {customer}
                        </p>
                        <p className="truncate rx-cell-secondary" title={area}>
                          {area || '—'}
                        </p>
                      </td>
                      <td className="max-w-[150px]">
                        <span className="block truncate" title={category}>
                          {category}
                          {weight != null ? ` (${weight} kg)` : ''}
                        </span>
                      </td>
                      <td className="max-w-[150px]">
                        <span className="block truncate" title={partyName(pickup.assignedCollectorId)}>
                          {partyName(pickup.assignedCollectorId)}
                        </span>
                      </td>
                      <td>
                        <StatusBadge value={pickup.status} />
                      </td>
                      <td className="whitespace-nowrap text-right">
                        {pickup.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={() => openAssignModal(pickup)}
                            className="rx-button px-2 py-1"
                          >
                            <UserPlus className="h-3 w-3" />
                            Assign collector
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDetailPickup(pickup)}
                            className="rx-button-secondary px-2 py-1"
                          >
                            <Eye className="h-3 w-3" />
                            View
                          </button>
                        )}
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

      <Modal
        open={Boolean(assignTarget)}
        title={assignTarget?.assignedCollectorId ? 'Reassign Collector' : 'Assign Collector to Pickup'}
        subtitle={
          assignTarget
            ? `${assignTarget.address.subcity} (${assignTarget.categories.join(', ')})`
            : undefined
        }
        onClose={() => setAssignTarget(null)}
      >
        {assignTarget && (
          <form onSubmit={handleAssignSubmit} className="space-y-3">
            <div>
              <label htmlFor="assign-collector" className="rx-label">
                Active Collector
              </label>
              <select
                id="assign-collector"
                aria-label="Active Collector"
                value={selectedCollectorId}
                onChange={(event) => setSelectedCollectorId(event.target.value)}
                className="rx-select h-8 w-full"
              >
                <option value="">Select a collector...</option>
                {collectors.map((collector) => (
                  <option key={collector.id} value={collector.id}>
                    {collector.fullName} ({formatRole(collector.role)}
                    {collector.zoneOrSubcity ? ` • ${collector.zoneOrSubcity}` : ''})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assign-company" className="rx-label">
                Receiving Company (optional)
              </label>
              <select
                id="assign-company"
                value={selectedCompanyId}
                onChange={(event) => setSelectedCompanyId(event.target.value)}
                className="rx-select h-8 w-full"
              >
                <option value="">None specified</option>
                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.companyName || company.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="assign-note" className="rx-label">
                Dispatch Note (optional)
              </label>
              <input
                id="assign-note"
                type="text"
                value={assignNote}
                onChange={(event) => setAssignNote(event.target.value)}
                placeholder="Instructions for collector..."
                className="rx-input h-8 w-full"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="rx-button-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedCollectorId}
                className="rx-button"
              >
                {submitting ? 'Assigning...' : 'Save Assignment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(detailPickup)}
        title="Pickup Details"
        subtitle={detailPickup ? `${detailPickup.address.subcity} • ${detailPickup._id}` : undefined}
        onClose={() => setDetailPickup(null)}
      >
        {detailPickup && (
          <div className="space-y-3">
            <div className="rx-form-grid">
              <DetailItem label="Status">
                <StatusBadge value={detailPickup.status} />
              </DetailItem>
              <DetailItem label="Type">
                <StatusBadge value={detailPickup.type} />
              </DetailItem>
              <DetailItem label="Customer" value={partyName(detailPickup.customerId)} />
              <DetailItem
                label="Assigned Collector"
                value={partyName(detailPickup.assignedCollectorId)}
              />
              <DetailItem label="Scheduled For" value={formatDate(detailPickup.scheduledDate)} />
              <DetailItem
                label="Weight"
                value={
                  detailPickup.actualWeightKg != null
                    ? `${detailPickup.actualWeightKg} kg (actual)`
                    : detailPickup.estimatedWeightKg != null
                    ? `${detailPickup.estimatedWeightKg} kg (est.)`
                    : '—'
                }
              />
            </div>

            {detailPickup.notes && (
              <div className="rounded border border-line bg-canvas p-2 text-[10px] text-ink">
                <span className="font-semibold">Customer Notes:</span> {detailPickup.notes}
              </div>
            )}

            {detailPickup.statusHistory && detailPickup.statusHistory.length > 0 && (
              <div>
                <p className="rx-label">Status Timeline</p>
                <ul className="space-y-1.5 border-l border-line pl-3 text-[10px]">
                  {detailPickup.statusHistory.map((entry, index) => (
                    <li key={index}>
                      <span className="font-semibold text-ink">{entry.status}</span>
                      <span className="text-muted"> • {formatDate(entry.changedAt)}</span>
                      {entry.note && <p className="text-muted">{entry.note}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-3">
              {canAssign(detailPickup) && (
                <button
                  type="button"
                  onClick={() => openAssignModal(detailPickup)}
                  className="rx-button"
                >
                  <UserPlus className="h-3 w-3" />
                  {detailPickup.assignedCollectorId ? 'Reassign collector' : 'Assign collector'}
                </button>
              )}
              {['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(detailPickup.status) && (
                <button
                  type="button"
                  onClick={() => handleCancelPickup(detailPickup)}
                  className="rx-button-secondary border-[#F2D2D5] text-[#9A3F4C] hover:bg-[#FDECEF]"
                >
                  Cancel pickup
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

const DetailItem: React.FC<{ label: string; value?: string; children?: React.ReactNode }> = ({
  label,
  value,
  children,
}) => (
  <div>
    <p className="rx-detail-label">{label}</p>
    {children ?? <p className="rx-detail-value">{value ?? '—'}</p>}
  </div>
);
