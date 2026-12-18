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
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Security Audit Trail</h1>
          <p className="rx-subtitle">
            Immutable read-only event stream recording authentication, RBAC decisions, and pickup
            activity.
          </p>
        </div>
        <button type="button" onClick={load} className="rx-button-secondary">
          <RefreshCw className="h-3 w-3" />
          Refresh
        </button>
      </div>

      <div className="rx-filter-row">
        <div className="flex items-end gap-2">
          <div>
            <label className="rx-label" htmlFor="audit-action-filter">
              Action
            </label>
            <select
              id="audit-action-filter"
              aria-label="Filter audit logs by action"
              value={actionFilter}
              onChange={(event) => {
                setActionFilter(event.target.value);
                setPage(1);
              }}
              className="rx-select w-[150px]"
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
            <label className="rx-label" htmlFor="audit-outcome-filter">
              Outcome
            </label>
            <select
              id="audit-outcome-filter"
              aria-label="Filter audit logs by outcome"
              value={outcomeFilter}
              onChange={(event) => {
                setOutcomeFilter(event.target.value);
                setPage(1);
              }}
              className="rx-select w-[110px]"
            >
              <option value="">All Outcomes</option>
              <option value="true">Success</option>
              <option value="false">Failure</option>
            </select>
          </div>
        </div>
        <span className="text-[10px] text-muted">{meta.total} results</span>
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
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target Resource</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const actor = formatActor(log.actorId);
                  return (
                    <tr key={log._id}>
                      <td className="whitespace-nowrap text-muted">{formatDate(log.createdAt)}</td>
                      <td className="max-w-[190px]">
                        <p className="truncate rx-cell-primary" title={actor.primary}>
                          {actor.primary}
                        </p>
                        {actor.secondary && (
                          <p className="truncate rx-cell-secondary" title={actor.secondary}>
                            {actor.secondary}
                          </p>
                        )}
                      </td>
                      <td className="font-mono">{log.action}</td>
                      <td className="text-muted">
                        {log.targetModel ? `${log.targetModel} (${log.targetId ?? '—'})` : log.targetId ?? '—'}
                      </td>
                      <td>
                        <span
                          className={`rx-badge ${
                            log.success
                              ? 'border-[#CFE7DC] bg-[#EAF6F0] text-[#2F6F55]'
                              : 'border-[#F2D2D5] bg-[#FDECEF] text-[#9A3F4C]'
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
