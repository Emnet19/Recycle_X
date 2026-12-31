import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/api';
import { PickupRecord, CompanyProfile } from '../../types/api';
import { ErrorPanel, LoadingPanel, StatusBadge, formatDate } from '../../components/ui';
import { CompanyWastePerformanceChart } from '../../components/Charts';

export const CompanyOverviewPage: React.FC = () => {
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [collections, setCollections] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, c] = await Promise.all([
        adminApi.getCompanyProfile(),
        adminApi.listCompanyCollections({ limit: 100 }),
      ]);
      setProfile(p);
      setCollections(c.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load company dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inTransit = collections.filter((c) =>
    ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(c.status)
  ).length;
  const completed = collections.filter((c) => c.status === 'COMPLETED');
  const totalKg = completed.reduce(
    (s, c) => s + (c.actualWeightKg ?? c.estimatedWeightKg ?? 0),
    0
  );

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Company Dashboard</h1>
          <p className="rx-subtitle">
            Monitor collection records and material recovery assigned to your recycling facility.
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
          {profile && (
            <section className="rx-panel mb-5">
              <div className="rx-panel-header">
                <div>
                  <h2 className="rx-panel-title">{profile.companyName || profile.fullName}</h2>
                  <p className="rx-panel-subtitle">
                    {profile.email} · {profile.zoneOrSubcity || 'No operating zone set'}
                  </p>
                </div>
                <StatusBadge value={profile.status} />
              </div>
              <div className="grid gap-4 p-5 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
                <Info label="Registration No." value={profile.registrationNumber || '—'} />
                <Info label="Contact Person" value={profile.fullName || '—'} />
                <Info label="Phone" value={profile.phoneNumber || '—'} />
                <Info label="Operating Zone" value={profile.zoneOrSubcity || '—'} />
              </div>
            </section>
          )}

          <div
            className="rx-stats-grid mb-5"
            style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
          >
            <Stat label="In Pipeline" value={inTransit} note="Assigned / accepted / in progress" />
            <Stat label="Completed" value={completed.length} note="Completed collections" />
            <Stat
              label="Recovered (kg)"
              value={Number(totalKg.toFixed(1))}
              note="From completed records"
            />
          </div>

          <CompanyWastePerformanceChart
            collections={collections}
            loading={loading}
            error={error}
            onRetry={load}
          />

          <section className="rx-panel">
            <div className="rx-panel-header">
              <div>
                <h2 className="rx-panel-title">Recent Collection Records</h2>
                <p className="rx-panel-subtitle">Latest records consigned to your company.</p>
              </div>
              <Link to="/company/collections" className="rx-link">
                View all
              </Link>
            </div>
            {collections.length === 0 ? (
              <p className="px-5 py-8 text-[15px] text-muted">
                No linked collections yet. Records consigned by dispatch will appear here.
              </p>
            ) : (
              <div className="rx-table-scroll">
                <table className="rx-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Address</th>
                      <th>Categories</th>
                      <th>Collector</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {collections.slice(0, 6).map((c) => (
                      <tr key={c._id}>
                        <td className="whitespace-nowrap">{formatDate(c.scheduledDate)}</td>
                        <td className="max-w-[260px]">
                          <span className="block truncate">
                            {c.address.subcity} — {c.address.street}
                          </span>
                        </td>
                        <td>{c.categories.join(', ')}</td>
                        <td>
                          {typeof c.assignedCollectorId === 'object'
                            ? c.assignedCollectorId?.fullName || '—'
                            : '—'}
                        </td>
                        <td>
                          <StatusBadge value={c.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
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

const Info: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <p className="rx-detail-label">{label}</p>
    <p className="rx-detail-value">{value}</p>
  </div>
);
