import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, RefreshCw, Truck, Users } from 'lucide-react';
import { adminApi } from '../lib/api';
import { PickupRecord, PickupStatsResponse, UserRecord, UserStatsResponse } from '../types/api';
import {
  ErrorPanel,
  LoadingPanel,
  StatusBadge,
  formatDate,
  formatRole,
} from '../components/ui';

export const OverviewPage: React.FC = () => {
  const [userStats, setUserStats] = useState<UserStatsResponse | null>(null);
  const [pickupStats, setPickupStats] = useState<PickupStatsResponse | null>(null);
  const [pendingUsers, setPendingUsers] = useState<UserRecord[]>([]);
  const [recentPickups, setRecentPickups] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uStats, pStats, pending, pickups] = await Promise.all([
        adminApi.getUserStats(),
        adminApi.getPickupStats(),
        adminApi.listUsers({ status: 'PENDING_APPROVAL', limit: 5, page: 1 }),
        adminApi.listPickups({ limit: 5, page: 1 }),
      ]);
      setUserStats(uStats);
      setPickupStats(pStats);
      setPendingUsers(pending.users);
      setRecentPickups(pickups.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500">
            Live account governance and pickup operations across RecycleX.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading && !userStats ? (
        <LoadingPanel label="Loading platform metrics..." />
      ) : (
        userStats &&
        pickupStats && (
          <>
            {/* User Metrics */}
            <section aria-label="User summary">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <StatCard
                  label="Total Users"
                  value={userStats.totalUsers}
                  icon={<Users className="h-4 w-4 text-slate-600" />}
                />
                <StatCard label="Customers" value={userStats.byRole.customer ?? 0} />
                <StatCard
                  label="Kebele Collectors"
                  value={userStats.byRole.kebele_collector ?? 0}
                />
                <StatCard
                  label="Community Collectors"
                  value={userStats.byRole.community_collector ?? 0}
                />
                <StatCard label="Companies" value={userStats.byRole.company ?? 0} />
                <StatCard
                  label="Pending Approvals"
                  value={userStats.byStatus.PENDING_APPROVAL ?? 0}
                  highlight={
                    (userStats.byStatus.PENDING_APPROVAL ?? 0) > 0 ? 'amber' : undefined
                  }
                  icon={<Clock className="h-4 w-4 text-amber-600" />}
                />
              </div>
            </section>

            {/* Pickup Metrics */}
            <section aria-label="Pickup summary">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Total Pickup Requests"
                  value={pickupStats.totalPickups}
                  icon={<Truck className="h-4 w-4 text-slate-600" />}
                />
                <StatCard label="Pending Pickups" value={pickupStats.byStatus.PENDING ?? 0} />
                <StatCard
                  label="Assigned & Active"
                  value={
                    (pickupStats.byStatus.ASSIGNED ?? 0) +
                    (pickupStats.byStatus.ACCEPTED ?? 0) +
                    (pickupStats.byStatus.IN_PROGRESS ?? 0)
                  }
                />
                <StatCard
                  label="Completed Pickups"
                  value={pickupStats.byStatus.COMPLETED ?? 0}
                  highlight="emerald"
                  icon={<CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                />
              </div>
            </section>

            {/* Operational Panels */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">Pending Account Approvals</h2>
                  <Link
                    to="/users?status=PENDING_APPROVAL"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Review all <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {pendingUsers.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-slate-500">
                    No accounts are currently awaiting approval.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {pendingUsers.map((u) => (
                      <li
                        key={u.id}
                        className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {u.companyName || u.fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {formatRole(u.role)} • {u.email}
                          </p>
                        </div>
                        <StatusBadge value={u.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                  <h2 className="text-sm font-bold text-slate-900">Recent Pickup Requests</h2>
                  <Link
                    to="/pickups"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                  >
                    Manage pickups <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                {recentPickups.length === 0 ? (
                  <p className="px-5 py-8 text-center text-xs text-slate-500">
                    No pickup requests recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {recentPickups.map((p) => (
                      <li
                        key={p._id}
                        className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {p.address.subcity} — {p.categories.join(', ')}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {p.type} • {formatDate(p.scheduledDate)}
                          </p>
                        </div>
                        <StatusBadge value={p.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
};

const StatCard: React.FC<{
  label: string;
  value: number;
  icon?: React.ReactNode;
  highlight?: 'amber' | 'emerald';
}> = ({ label, value, icon, highlight }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex items-center justify-between">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {icon}
    </div>
    <p
      className={`mt-2 text-2xl font-bold tracking-tight ${
        highlight === 'amber'
          ? 'text-amber-700'
          : highlight === 'emerald'
          ? 'text-emerald-700'
          : 'text-slate-900'
      }`}
    >
      {value}
    </p>
  </div>
);
