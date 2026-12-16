import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { adminApi } from '../lib/api';
import { AuditActor, AuditLogEntry, PaginatedMeta } from '../types/api';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  PaginationBar,
  formatDate,
  formatRole,
} from '../components/ui';

function formatActor(actor?: AuditActor | string | null): { primary: string; secondary: string } {
  if (!actor) return { primary: 'System / Anonymous', secondary: '' };
  if (typeof actor === 'string') return { primary: actor, secondary: '' };
  return {
    primary: actor.fullName || actor.email || actor._id,
    secondary: actor.role ? `${formatRole(actor.role)} • ${actor.email ?? ''}` : actor.email ?? '',
  };
}

const AUDIT_ACTIONS = [
  '',
  'USER_REGISTERED',
  'USER_LOGGED_IN',
  'LOGIN_FAILED',
  'USER_LOGGED_OUT',
  'ACCOUNT_STATUS_CHANGED',
  'PICKUP_CREATED',
  'PICKUP_ASSIGNED',
  'PICKUP_ACCEPTED',
  'PICKUP_STATUS_CHANGED',
  'PICKUP_COMPLETED',
  'PICKUP_CANCELLED',
  'PICKUP_REJECTED',
  'PROFILE_UPDATED',
];

export const AuditLogsPage: React.FC = () => {
  const [actionFilter, setActionFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [meta, setMeta] = useState<PaginatedMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listAuditLogs({
        page,
        limit: 20,
        action: actionFilter,
        success: outcomeFilter,
      });
      setLogs(res.logs);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, outcomeFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Security Audit Trail</h1>
          <p className="text-sm text-slate-500">
            Immutable read-only event stream recording authentication, RBAC decisions, and pickup activity.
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

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Action</label>
          <select
            aria-label="Filter audit logs by action"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Actions</option>
            {AUDIT_ACTIONS.filter(Boolean).map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Outcome</label>
          <select
            aria-label="Filter audit logs by outcome"
            value={outcomeFilter}
            onChange={(e) => {
              setOutcomeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All Outcomes</option>
            <option value="true">Success</option>
            <option value="false">Failure</option>
          </select>
        </div>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading audit events..." />
      ) : logs.length === 0 ? (
        <EmptyPanel
          title="No audit events match this filter"
          subtitle="Security and operational actions appear here as users interact with RecycleX."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target Resource</th>
                  <th className="px-4 py-3">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const actor = formatActor(log.actorId);
                  return (
                    <tr key={log._id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900">{actor.primary}</p>
                        {actor.secondary && (
                          <p className="text-[11px] text-slate-500">{actor.secondary}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-800">
                        {log.action}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {log.targetModel ? `${log.targetModel} (${log.targetId ?? '—'})` : log.targetId ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                            log.success
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-red-200 bg-red-50 text-red-700'
                          }`}
                        >
                          {log.success ? 'SUCCESS' : 'FAILURE'}
                        </span>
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
    </div>
  );
};
