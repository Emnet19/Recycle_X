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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Collector Management</h1>
          <p className="text-sm text-slate-500">
            Kebele and Community collector rosters, approval status, and active pickup assignments.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs font-semibold">
          {(
            [
              { id: 'all', label: `All (${kebeleCollectors.length + communityCollectors.length})` },
              { id: 'kebele_collector', label: `Kebele (${kebeleCollectors.length})` },
              { id: 'community_collector', label: `Community (${communityCollectors.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 transition-colors ${
                roleFilter === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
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
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Collector</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Zone / Subcity</th>
                  <th className="px-4 py-3">Account Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleList.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{c.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {c.email} • {c.phoneNumber}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {formatRole(c.role)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {c.zoneOrSubcity || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        {c.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            onClick={() => handleApprove(c)}
                            className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => inspectAssignments(c)}
                          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
        subtitle={selectedCollector ? `${formatRole(selectedCollector.role)} • ${selectedCollector.zoneOrSubcity || 'No zone'}` : undefined}
        onClose={() => setSelectedCollector(null)}
      >
        {pickupsLoading ? (
          <LoadingPanel label="Loading assigned pickups..." />
        ) : collectorPickups.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No pickups are currently assigned to this collector.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {collectorPickups.map((p) => (
              <li key={p._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {p.address.subcity} — {p.categories.join(', ')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {p.type} • {formatDate(p.scheduledDate)}
                  </p>
                </div>
                <StatusBadge value={p.status} />
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
};
