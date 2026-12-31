import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PickupRecord, UserStatsResponse } from '../types/api';
import { ErrorPanel, LoadingPanel } from './ui';

const ROLE_CHART_CONFIG = [
  { key: 'customer' as const, label: 'Customers', color: '#54258C' },
  { key: 'community_collector' as const, label: 'Community Collectors', color: '#2563EB' },
  { key: 'kebele_collector' as const, label: 'Kebele Collectors', color: '#2F6F55' },
  { key: 'company' as const, label: 'Companies', color: '#D97706' },
  { key: 'admin' as const, label: 'Administrators', color: '#9A3F4C' },
];

export const UserDistributionChart: React.FC<{
  stats: UserStatsResponse | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}> = ({ stats, loading = false, error = null, onRetry }) => {
  const data = useMemo(
    () =>
      stats
        ? ROLE_CHART_CONFIG.map((item) => ({
            name: item.label,
            value: stats.byRole[item.key] ?? 0,
            color: item.color,
          })).filter((entry) => entry.value > 0)
        : [],
    [stats]
  );

  const total = stats
    ? ROLE_CHART_CONFIG.reduce((sum, item) => sum + (stats.byRole[item.key] ?? 0), 0)
    : 0;

  return (
    <section className="rx-panel" aria-labelledby="user-distribution-heading">
      <div className="rx-panel-header">
        <div>
          <h2 id="user-distribution-heading" className="rx-panel-title">
            User Distribution by Role
          </h2>
          <p className="rx-panel-subtitle">
            Registered accounts across customers, collectors, companies, and administrators
          </p>
        </div>
        <span className="rounded-md bg-brand-tint px-3 py-1 text-[14px] font-semibold text-brand">
          {total} total
        </span>
      </div>

      <div className="p-5">
        {error ? (
          <ErrorPanel message={error} onRetry={onRetry} />
        ) : loading && !stats ? (
          <LoadingPanel label="Loading user distribution..." />
        ) : total === 0 ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-md border border-dashed border-line bg-canvas/50 px-4 text-center">
            <p className="text-[16px] font-semibold text-ink">No registered users yet</p>
            <p className="mt-1 text-[14px] text-muted">
              User counts by role will appear here once accounts are registered.
            </p>
          </div>
        ) : (
          <div className="grid items-center gap-6 md:grid-cols-[240px_1fr]">
            <div className="relative mx-auto h-[230px] w-[240px]">
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={92}
                    paddingAngle={2}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {data.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => {
                      const num = Number(value ?? 0);
                      return [
                        `${num} user${num === 1 ? '' : 's'} (${Math.round((num / total) * 100)}%)`,
                        String(name ?? ''),
                      ];
                    }}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#EAE8EF',
                      fontSize: '14px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[24px] font-bold leading-none text-ink">{total}</span>
                <span className="mt-1 text-[13px] text-muted">Users</span>
              </div>
            </div>

            <ul className="space-y-3" aria-label="User role breakdown">
              {ROLE_CHART_CONFIG.map((item) => {
                const count = stats?.byRole[item.key] ?? 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <li key={item.key} className="flex items-center justify-between gap-3 text-[15px]">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-ink">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-semibold text-ink">{count}</span>
                      <span className="w-11 text-right text-[14px] text-muted">{pct}%</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};

interface PeriodWeightPoint {
  label: string;
  completedKg: number;
  pipelineKg: number;
  count: number;
}

function startOfWeek(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const diff = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  return copy;
}

function formatShortMonthDay(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const CompanyWastePerformanceChart: React.FC<{
  collections: PickupRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}> = ({ collections, loading = false, error = null, onRetry }) => {
  const [periodMode, setPeriodMode] = useState<'monthly' | 'weekly'>('monthly');

  const chartData = useMemo<PeriodWeightPoint[]>(() => {
    const activeOrCompleted = collections.filter(
      (c) => !['CANCELLED', 'REJECTED'].includes(c.status)
    );
    const now = new Date();

    if (periodMode === 'monthly') {
      const buckets: Array<{
        key: string;
        label: string;
        completedKg: number;
        pipelineKg: number;
        count: number;
      }> = [];
      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        buckets.push({
          key,
          label: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
          completedKg: 0,
          pipelineKg: 0,
          count: 0,
        });
      }
      const bucketMap = new Map(buckets.map((b) => [b.key, b]));
      for (const item of activeOrCompleted) {
        const d = new Date(item.completedAt || item.scheduledDate || item.createdAt);
        if (Number.isNaN(d.getTime())) continue;
        const bucket = bucketMap.get(`${d.getFullYear()}-${d.getMonth()}`);
        if (!bucket) continue;
        const weight = item.actualWeightKg ?? item.estimatedWeightKg ?? 0;
        if (item.status === 'COMPLETED') {
          bucket.completedKg += weight;
        } else {
          bucket.pipelineKg += weight;
        }
        bucket.count += 1;
      }
      return buckets.map((b) => ({
        label: b.label,
        completedKg: Number(b.completedKg.toFixed(1)),
        pipelineKg: Number(b.pipelineKg.toFixed(1)),
        count: b.count,
      }));
    }

    const currentWeek = startOfWeek(now);
    const buckets: Array<{
      start: number;
      end: number;
      label: string;
      completedKg: number;
      pipelineKg: number;
      count: number;
    }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const weekStart = new Date(currentWeek);
      weekStart.setDate(currentWeek.getDate() - i * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);
      buckets.push({
        start: weekStart.getTime(),
        end: weekEnd.getTime(),
        label: formatShortMonthDay(weekStart),
        completedKg: 0,
        pipelineKg: 0,
        count: 0,
      });
    }
    for (const item of activeOrCompleted) {
      const ts = new Date(item.completedAt || item.scheduledDate || item.createdAt).getTime();
      if (Number.isNaN(ts)) continue;
      const bucket = buckets.find((b) => ts >= b.start && ts < b.end);
      if (!bucket) continue;
      const weight = item.actualWeightKg ?? item.estimatedWeightKg ?? 0;
      if (item.status === 'COMPLETED') {
        bucket.completedKg += weight;
      } else {
        bucket.pipelineKg += weight;
      }
      bucket.count += 1;
    }
    return buckets.map((b) => ({
      label: b.label,
      completedKg: Number(b.completedKg.toFixed(1)),
      pipelineKg: Number(b.pipelineKg.toFixed(1)),
      count: b.count,
    }));
  }, [collections, periodMode]);

  const hasData = chartData.some(
    (point) => point.completedKg > 0 || point.pipelineKg > 0 || point.count > 0
  );

  return (
    <section className="rx-panel mb-5" aria-labelledby="company-performance-heading">
      <div className="rx-panel-header">
        <div>
          <h2 id="company-performance-heading" className="rx-panel-title">
            Waste Collection Performance
          </h2>
          <p className="rx-panel-subtitle">
            Recovered and scheduled material volume (kg) from company collection records
          </p>
        </div>
        <div className="inline-flex rounded-md border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => setPeriodMode('monthly')}
            className={`rounded px-3 py-1 text-[14px] font-medium transition-colors ${
              periodMode === 'monthly' ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setPeriodMode('weekly')}
            className={`rounded px-3 py-1 text-[14px] font-medium transition-colors ${
              periodMode === 'weekly' ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            Weekly
          </button>
        </div>
      </div>

      <div className="p-5">
        {error ? (
          <ErrorPanel message={error} onRetry={onRetry} />
        ) : loading ? (
          <LoadingPanel label="Loading waste collection chart..." />
        ) : !hasData ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-md border border-dashed border-line bg-canvas/50 px-4 text-center">
            <p className="text-[16px] font-semibold text-ink">No collection records in this period</p>
            <p className="mt-1 text-[14px] text-muted">
              Assigned and completed collection weights linked to your company will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE8EF" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#85828D', fontSize: 13 }}
                  axisLine={{ stroke: '#EAE8EF' }}
                />
                <YAxis
                  tick={{ fill: '#85828D', fontSize: 13 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" kg"
                />
                <Tooltip
                  formatter={(value, name, item) => {
                    const num = Number(value ?? 0);
                    const count = Number((item as { payload?: { count?: number } })?.payload?.count ?? 0);
                    return [
                      `${num} kg (${count} record${count === 1 ? '' : 's'})`,
                      String(name ?? ''),
                    ];
                  }}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#EAE8EF',
                    fontSize: '14px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '14px' }} />
                <Bar
                  dataKey="completedKg"
                  name="Completed (kg)"
                  fill="#54258C"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="pipelineKg"
                  name="Pipeline Est. (kg)"
                  fill="#C9B6E4"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};

interface ActivityPoint {
  label: string;
  completed: number;
  active: number;
}

export const KebeleCollectionActivityChart: React.FC<{
  pickups: PickupRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}> = ({ pickups, loading = false, error = null, onRetry }) => {
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');

  const chartData = useMemo<ActivityPoint[]>(() => {
    const now = new Date();
    if (range === 'weekly') {
      const currentWeek = startOfWeek(now);
      const buckets: Array<{
        start: number;
        end: number;
        label: string;
        completed: number;
        active: number;
      }> = [];
      for (let i = 5; i >= 0; i -= 1) {
        const ws = new Date(currentWeek);
        ws.setDate(currentWeek.getDate() - i * 7);
        const we = new Date(ws);
        we.setDate(ws.getDate() + 7);
        buckets.push({
          start: ws.getTime(),
          end: we.getTime(),
          label: `Wk ${formatShortMonthDay(ws)}`,
          completed: 0,
          active: 0,
        });
      }
      for (const p of pickups) {
        const ts = new Date(p.completedAt || p.scheduledDate || p.createdAt).getTime();
        if (Number.isNaN(ts)) continue;
        const bucket = buckets.find((b) => ts >= b.start && ts < b.end);
        if (!bucket) continue;
        if (p.status === 'COMPLETED') bucket.completed += 1;
        else if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(p.status)) bucket.active += 1;
      }
      return buckets.map(({ label, completed, active }) => ({ label, completed, active }));
    }

    const buckets: Array<{ key: string; label: string; completed: number; active: number }> = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
        completed: 0,
        active: 0,
      });
    }
    const map = new Map(buckets.map((b) => [b.key, b]));
    for (const p of pickups) {
      const d = new Date(p.completedAt || p.scheduledDate || p.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = map.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (!bucket) continue;
      if (p.status === 'COMPLETED') bucket.completed += 1;
      else if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(p.status)) bucket.active += 1;
    }
    return buckets.map(({ label, completed, active }) => ({ label, completed, active }));
  }, [pickups, range]);

  const hasData = chartData.some((p) => p.completed > 0 || p.active > 0);

  return (
    <section className="rx-panel mb-5" aria-labelledby="kebele-activity-heading">
      <div className="rx-panel-header">
        <div>
          <h2 id="kebele-activity-heading" className="rx-panel-title">
            Collection Activity
          </h2>
          <p className="rx-panel-subtitle">
            Completed vs. active assigned pickups for your collector account
          </p>
        </div>
        <div className="inline-flex rounded-md border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => setRange('weekly')}
            className={`rounded px-3 py-1 text-[14px] font-medium transition-colors ${
              range === 'weekly' ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            Recent Weeks
          </button>
          <button
            type="button"
            onClick={() => setRange('monthly')}
            className={`rounded px-3 py-1 text-[14px] font-medium transition-colors ${
              range === 'monthly' ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            Recent Months
          </button>
        </div>
      </div>

      <div className="p-5">
        {error ? (
          <ErrorPanel message={error} onRetry={onRetry} />
        ) : loading ? (
          <LoadingPanel label="Loading collection activity..." />
        ) : !hasData ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-md border border-dashed border-line bg-canvas/50 px-4 text-center">
            <p className="text-[16px] font-semibold text-ink">No collection activity in this period</p>
            <p className="mt-1 text-[14px] text-muted">
              Assigned and completed pickups associated with your collector account will appear here.
            </p>
          </div>
        ) : (
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE8EF" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#85828D', fontSize: 13 }}
                  axisLine={{ stroke: '#EAE8EF' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#85828D', fontSize: 13 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#EAE8EF',
                    fontSize: '14px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '14px' }} />
                <Bar
                  dataKey="completed"
                  name="Completed"
                  fill="#54258C"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="active"
                  name="Active / Assigned"
                  fill="#C9B6E4"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
};
