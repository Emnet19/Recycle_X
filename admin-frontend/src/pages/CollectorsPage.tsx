import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { PickupRecord, UserRecord, UserRole } from '../types/api';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  Modal,
  StatusBadge,
  formatDate,
  formatRole,
} from '../components/ui';

export const CollectorsPage: React.FC = () => {
  const { showToast } = useToast();

  const [roleFilter, setRoleFilter] = useState<'all' | 'kebele_collector' | 'community_collector'>(
    'all'
  );
  const [kebeleCollectors, setKebeleCollectors] = useState<UserRecord[]>([]);
  const [communityCollectors, setCommunityCollectors] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCollector, setSelectedCollector] = useState<UserRecord | null>(null);
  const [collectorPickups, setCollectorPickups] = useState<PickupRecord[]>([]);
  const [pickupsLoading, setPickupsLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [kebeleRes, communityRes] = await Promise.all([
        adminApi.listUsers({ role: 'kebele_collector' as UserRole, limit: 100, page: 1 }),
        adminApi.listUsers({ role: 'community_collector' as UserRole, limit: 100, page: 1 }),
      ]);
      setKebeleCollectors(kebeleRes.users);
      setCommunityCollectors(communityRes.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collectors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inspectAssignments = async (collector: UserRecord) => {
    setSelectedCollector(collector);
    setPickupsLoading(true);
    try {
      const res = await adminApi.listPickups({ collectorId: collector.id, limit: 25, page: 1 });
      setCollectorPickups(res.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load assignments.', 'error');
      setCollectorPickups([]);
    } finally {
      setPickupsLoading(false);
    }
  };

  const handleApprove = async (collector: UserRecord) => {
    try {
      await adminApi.approveUser(collector.id, { decisionNotes: 'Approved from Collectors view' });
      showToast(`Approved ${collector.fullName}.`);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    }
  };

  const visibleList =
    roleFilter === 'kebele_collector'
      ? kebeleCollectors
      : roleFilter === 'community_collector'
      ? communityCollectors
      : [...kebeleCollectors, ...communityCollectors];

  const tabs = [
    { id: 'all' as const, label: `All (${kebeleCollectors.length + communityCollectors.length})` },
    { id: 'kebele_collector' as const, label: `Kebele (${kebeleCollectors.length})` },
    { id: 'community_collector' as const, label: `Community (${communityCollectors.length})` },
  ];

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Collector Management</h1>
          <p className="rx-subtitle">
            Kebele and Community collector rosters, approval status, and active pickup assignments.
          </p>
        </div>
        <div className="inline-flex rounded border border-line bg-white p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`rounded px-2 py-1 text-[10px] font-medium transition-colors ${
                roleFilter === tab.id
                  ? 'bg-brand-tint text-brand'
                  : 'text-muted hover:bg-canvas hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading collectors..." />
      ) : visibleList.length === 0 ? (
        <EmptyPanel
          title="No collectors found"
          subtitle="Registered Kebele and Community Collectors will appear here for approval and dispatch."
        />
      ) : (
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>Collector</th>
                  <th>Type</th>
                  <th>Zone / Subcity</th>
                  <th>Account Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleList.map((collector) => (
                  <tr key={collector.id}>
                    <td className="max-w-[210px]">
                      <p className="truncate rx-cell-primary" title={collector.fullName}>
                        {collector.fullName}
                      </p>
                      <p
                        className="truncate rx-cell-secondary"
                        title={`${collector.email} • ${collector.phoneNumber}`}
                      >
                        {collector.email} • {collector.phoneNumber}
                      </p>
                    </td>
                    <td>{formatRole(collector.role)}</td>
                    <td>{collector.zoneOrSubcity || 'Unassigned'}</td>
                    <td>
                      <StatusBadge value={collector.status} />
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-1.5">
                        {collector.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(collector)}
                            className="rx-button px-2 py-1"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => inspectAssignments(collector)}
                          className="rx-button-secondary px-2 py-1"
                        >
                          Assignments
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(selectedCollector)}
        title={`Assignments — ${selectedCollector?.fullName || ''}`}
        subtitle={
          selectedCollector
            ? `${formatRole(selectedCollector.role)} • ${selectedCollector.zoneOrSubcity || 'No zone'}`
            : undefined
        }
        onClose={() => setSelectedCollector(null)}
      >
        {pickupsLoading ? (
          <LoadingPanel label="Loading assigned pickups..." />
        ) : collectorPickups.length === 0 ? (
          <p className="py-6 text-center text-[10px] text-muted">
            No pickups are currently assigned to this collector.
          </p>
        ) : (
          <ul className="rx-table">
            {collectorPickups.map((pickup) => (
              <li
                key={pickup._id}
                className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-b-0"
              >
                <div className="min-w-0">
                  <p className="truncate rx-cell-primary">
                    {pickup.address.subcity} — {pickup.categories.join(', ')}
                  </p>
                  <p className="rx-cell-secondary">
                    {pickup.type} • {formatDate(pickup.scheduledDate)}
                  </p>
                </div>
                <StatusBadge value={pickup.status} />
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
};
