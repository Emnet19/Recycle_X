import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../lib/api';
import {
  AuditLogEntry,
  PickupRecord,
  PickupStatsResponse,
  UserStatsResponse,
} from '../types/api';
import { ErrorPanel, LoadingPanel, formatDate, formatRelativeTime } from '../components/ui';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface WeeklyPoint {
  label: string;
  completed: number;
  pending: number;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function buildWeeklyData(pickups: PickupRecord[]): WeeklyPoint[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (6 - index));
    return { label: DAY_LABELS[(date.getDay() + 6) % 7], key: dateKey(date) };
  });

  return days.map((day) => {
    const dayPickups = pickups.filter((pickup) => {
      const created = new Date(pickup.createdAt);
      const scheduled = new Date(pickup.scheduledDate);
      const date = dateKey(created) === day.key ? created : scheduled;
      return dateKey(date) === day.key;
    });
    return {
      label: day.label,
      completed: dayPickups.filter((pickup) => pickup.status === 'COMPLETED').length,
      pending: dayPickups.filter((pickup) =>
        ['PENDING', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(pickup.status)
      ).length,
    };
  });
}

function activityTitle(action: string): string {
  return action
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function activityDescription(log: AuditLogEntry): string {
  const actor =
    typeof log.actorId === 'object' && log.actorId
      ? log.actorId.fullName || log.actorId.email || 'RecycleX user'
      : 'RecycleX user';
  const target = log.targetModel
    ? `${log.targetModel}${log.targetId ? ` ${log.targetId.slice(-6)}` : ''}`
    : 'Platform';
  return `${actor} • ${target}`;
}

export const OverviewPage: React.FC = () => {
  const [userStats, setUserStats] = useState<UserStatsResponse | null>(null);
  const [pickupStats, setPickupStats] = useState<PickupStatsResponse | null>(null);
  const [activities, setActivities] = useState<AuditLogEntry[]>([]);
  const [recentPickups, setRecentPickups] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uStats, pStats, activityResponse, pickupResponse] = await Promise.all([
        adminApi.getUserStats(),
        adminApi.getPickupStats(),
        adminApi.listAuditLogs({ page: 1, limit: 5 }),
        adminApi.listPickups({ page: 1, limit: 100 }),
      ]);
      setUserStats(uStats);
      setPickupStats(pStats);
      setActivities(activityResponse.logs);
      setRecentPickups(pickupResponse.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const weeklyData = useMemo(() => buildWeeklyData(recentPickups), [recentPickups]);
  const weeklyHasData = weeklyData.some((point) => point.completed + point.pending > 0);
  const chartMax = Math.max(1, ...weeklyData.map((point) => Math.max(point.completed, point.pending)));
  const completedTotal = weeklyData.reduce((sum, point) => sum + point.completed, 0);
  const pendingTotal = weeklyData.reduce((sum, point) => sum + point.pending, 0);
  const donutTotal = completedTotal + pendingTotal;
  const donutCircumference = 2 * Math.PI * 10;
  const completedDash = donutTotal
    ? (completedTotal / donutTotal) * donutCircumference
    : 0;
  const pendingDash = donutTotal ? (pendingTotal / donutTotal) * donutCircumference : 0;

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Platform Overview</h1>
          <p className="rx-subtitle">
            Operational summary across households, collectors, and recycling companies.
          </p>
        </div>
        <Link to="/users?status=PENDING_APPROVAL" className="rx-button">
          Review pending approvals
        </Link>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading && !userStats ? (
        <LoadingPanel label="Loading platform overview..." />
      ) : (
        userStats && (
          <>
            <div className="rx-stats-grid mb-2.5">
              <StatCard
                label="Total Users"
                value={userStats.totalUsers}
                total={userStats.totalUsers}
                note={`${userStats.byStatus.ACTIVE ?? 0} active accounts`}
              />
              <StatCard
                label="Customers"
                value={userStats.byRole.customer ?? 0}
                total={userStats.totalUsers}
                note="Registered households"
              />
              <StatCard
                label="Collectors"
                value={
                  (userStats.byRole.kebele_collector ?? 0) +
                  (userStats.byRole.community_collector ?? 0)
                }
                total={userStats.totalUsers}
                note={`${userStats.byRole.kebele_collector ?? 0} Kebele • ${
                  userStats.byRole.community_collector ?? 0
                } Community`}
              />
              <StatCard
                label="Recycling Companies"
                value={userStats.byRole.company ?? 0}
                total={userStats.totalUsers}
                note="Registered organizations"
              />
            </div>

            <div className="rx-overview-grid">
              <section className="rx-panel" aria-labelledby="weekly-pickup-heading">
                <div className="rx-panel-header">
                  <div>
                    <h2 id="weekly-pickup-heading" className="rx-panel-title">
                      Weekly pickup volume
                    </h2>
                    <p className="rx-panel-subtitle">
                      Completed vs. pending pickup requests (last 7 days)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" fill="none" stroke="#EEE8F6" strokeWidth="4" />
                      {donutTotal > 0 && (
                        <>
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            fill="none"
                            stroke="#54258C"
                            strokeWidth="4"
                            strokeDasharray={`${completedDash} ${donutCircumference}`}
                            transform="rotate(-90 12 12)"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="10"
                            fill="none"
                            stroke="#C9B6E4"
                            strokeWidth="4"
                            strokeDasharray={`${pendingDash} ${donutCircumference}`}
                            strokeDashoffset={-completedDash}
                            transform="rotate(-90 12 12)"
                          />
                        </>
                      )}
                    </svg>
                    <span className="rounded bg-brand-tint px-2 py-0.5 text-[10px] font-semibold text-brand">
                      {pickupStats?.totalPickups ?? 0} total
                    </span>
                  </div>
                </div>
                <div className="px-3 pb-3 pt-4">
                  {weeklyHasData ? (
                    <>
                      <div className="mb-2 flex items-center justify-center">
                        <div className="rx-chart-legend">
                          <span>
                            <span className="rx-chart-dot mr-1 bg-brand" />
                            Completed
                          </span>
                          <span>
                            <span className="rx-chart-dot mr-1 bg-[#C9B6E4]" />
                            Pending
                          </span>
                        </div>
                      </div>
                      <div className="flex h-[96px] items-end justify-around gap-2">
                        {weeklyData.map((point) => (
                          <div
                            key={`${point.label}-${point.completed}-${point.pending}`}
                            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                          >
                            <div className="flex h-[78px] items-end gap-[3px]">
                              <div className="flex flex-col items-center justify-end">
                                <span className="mb-0.5 text-[8px] font-semibold text-brand">
                                  {point.completed || ''}
                                </span>
                                <div
                                  className="w-2 rounded-t-sm bg-brand"
                                  style={{
                                    height: `${Math.max(
                                      point.completed ? 3 : 0,
                                      (point.completed / chartMax) * 74
                                    )}px`,
                                  }}
                                  title={`${point.label}: ${point.completed} completed`}
                                />
                              </div>
                              <div className="flex flex-col items-center justify-end">
                                <span className="mb-0.5 text-[8px] font-semibold text-[#8F72B6]">
                                  {point.pending || ''}
                                </span>
                                <div
                                  className="w-2 rounded-t-sm bg-[#C9B6E4]"
                                  style={{
                                    height: `${Math.max(
                                      point.pending ? 3 : 0,
                                      (point.pending / chartMax) * 74
                                    )}px`,
                                  }}
                                  title={`${point.label}: ${point.pending} pending`}
                                />
                              </div>
                            </div>
                            <span className="mt-1.5 text-[9px] text-muted">{point.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-[112px] items-center justify-center text-[10px] text-muted">
                      No pickup activity recorded in the last 7 days.
                    </div>
                  )}
                </div>
              </section>

              <section className="rx-panel" aria-labelledby="activity-heading">
                <div className="rx-panel-header">
                  <h2 id="activity-heading" className="rx-panel-title">
                    Recent platform activity
                  </h2>
                </div>
                {activities.length === 0 ? (
                  <p className="px-3 py-8 text-center text-[10px] text-muted">
                    No recent activity recorded.
                  </p>
                ) : (
                  <ul>
                    {activities.map((log) => (
                      <li
                        key={log._id}
                        className="flex items-start justify-between gap-3 border-b border-line px-3 py-2 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-ink" title={log.action}>
                            {activityTitle(log.action)}
                          </p>
                          <p className="mt-0.5 truncate text-[10px] text-muted" title={formatDate(log.createdAt)}>
                            {activityDescription(log)}
                          </p>
                        </div>
                        <span className="shrink-0 text-[9px] text-muted" title={formatDate(log.createdAt)}>
                          {formatRelativeTime(log.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )
      )}
    </div>
  );
};

const StatCard: React.FC<{ label: string; value: number; total: number; note: string }> = ({
  label,
  value,
  total,
  note,
}) => {
  const percentage = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div className="rx-stat-card">
      <p className="rx-stat-label">{label}</p>
      <p className="rx-stat-value">{value}</p>
      <p className="rx-stat-note" title={note}>
        {note}
      </p>
      <div
        className="rx-stat-track"
        role="img"
        aria-label={`${label}: ${percentage}% of total users`}
        title={`${percentage}% of total users`}
      >
        <div className="rx-stat-fill" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
};
