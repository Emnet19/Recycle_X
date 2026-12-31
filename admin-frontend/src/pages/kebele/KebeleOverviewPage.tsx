import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/api';
import { PickupRecord, UserRecord } from '../../types/api';
import { ErrorPanel, LoadingPanel, StatusBadge, formatDate } from '../../components/ui';
import { KebeleCollectionActivityChart } from '../../components/Charts';
import { useAuth } from '../../context/AuthContext';

export const KebeleOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const [assigned, setAssigned] = useState<PickupRecord[]>([]);
  const [available, setAvailable] = useState<PickupRecord[]>([]);
  const [profile, setProfile] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, v, me] = await Promise.all([
        adminApi.getAssignedPickups({ limit: 100 }),
        adminApi.getAvailablePickups({ limit: 100 }),
        adminApi.getProfile(),
      ]);
      setAssigned(a.items);
      setAvailable(v.items);
      setProfile(me);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingAcceptance = assigned.filter((p) => p.status === 'ASSIGNED');
  const active = assigned.filter((p) => p.status === 'ACCEPTED' || p.status === 'IN_PROGRESS');
  const completed = assigned.filter((p) => p.status === 'COMPLETED').length;
  const zone = profile?.zoneOrSubcity || user?.zoneOrSubcity || 'Assigned zone';

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Kebele Collector Dashboard</h1>
          <p className="rx-subtitle">
            Monitor assigned pickups, collection progress, and pending requests in {zone}.
          </p>
        </div>
        <button type="button" className="rx-button-secondary" onClick={load}>
          Refresh
        </button>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading dashboard..." />
      ) : (
        <>
          <div className="rx-stats-grid mb-5">
            <Stat
              label="Action Needed"
              value={pendingAcceptance.length}
              note="Assigned, awaiting acceptance"
            />
            <Stat label="In Progress" value={active.length} note="Accepted or in progress" />
            <Stat label="Completed" value={completed} note="Completed collections" />
            <Stat label="Area Pending" value={available.length} note={`Unassigned in ${zone}`} />
          </div>

          <KebeleCollectionActivityChart
            pickups={assigned}
            loading={loading}
            error={error}
            onRetry={load}
          />

          <div className="rx-overview-grid">
            <section className="rx-panel">
              <div className="rx-panel-header">
                <div>
                  <h2 className="rx-panel-title">Assigned to Me</h2>
                  <p className="rx-panel-subtitle">
                    Accept, start, or complete pickups from the Assignments page.
                  </p>
                </div>
                <Link to="/kebele/pickups" className="rx-link">
                  Open assignments
                </Link>
              </div>
              {pendingAcceptance.concat(active).length === 0 ? (
                <p className="px-5 py-8 text-[15px] text-muted">
                  No active municipal pickups. Assigned tasks will appear here.
                </p>
              ) : (
                <ul>
                  {pendingAcceptance
                    .concat(active)
                    .slice(0, 6)
                    .map((p) => (
                      <li
                        key={p._id}
                        className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[15px] font-semibold text-ink">
                            {p.address.subcity} — {p.address.street}
                          </p>
                          <p className="mt-0.5 truncate text-[14px] text-muted">
                            {p.categories.join(', ')} · {formatDate(p.scheduledDate)}
                          </p>
                        </div>
                        <StatusBadge value={p.status} />
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <section className="rx-panel">
              <div className="rx-panel-header">
                <div>
                  <h2 className="rx-panel-title">Pending in Service Area</h2>
                  <p className="rx-panel-subtitle">
                    Unassigned requests in {zone} (dispatch assigns these).
                  </p>
                </div>
              </div>
              {available.length === 0 ? (
                <p className="px-5 py-8 text-[15px] text-muted">No pending zone requests.</p>
              ) : (
                <ul>
                  {available.slice(0, 6).map((p) => (
                    <li
                      key={p._id}
                      className="border-b border-line px-5 py-3.5 last:border-b-0"
                    >
                      <p className="truncate text-[15px] font-semibold text-ink">
                        {p.address.subcity} — {p.address.street}
                      </p>
                      <p className="mt-0.5 truncate text-[14px] text-muted">
                        {p.categories.join(', ')} · {p.type}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

const Stat: React.FC<{ label: string; value: number; note: string }> = ({ label, value, note }) => (
  <div className="rx-stat-card">
    <p className="rx-stat-label">{label}</p>
    <p className="rx-stat-value">{value}</p>
    <p className="rx-stat-note">{note}</p>
  </div>
);
