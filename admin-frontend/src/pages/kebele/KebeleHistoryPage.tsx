import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { PickupRecord } from '../../types/api';
import { ErrorPanel, LoadingPanel, StatusBadge, formatDate } from '../../components/ui';

export const KebeleHistoryPage: React.FC = () => {
  const [items, setItems] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await adminApi.getAssignedPickups({ limit: 100 });
      setItems(res.items.filter((p) => ['COMPLETED', 'CANCELLED', 'REJECTED'].includes(p.status)));
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load history.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const totalKg = items.filter((i) => i.status === 'COMPLETED').reduce((s, i) => s + (i.actualWeightKg ?? 0), 0);

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Collection History</h1>
          <p className="rx-subtitle">Completed and closed pickups for your account.</p>
        </div>
        <button type="button" className="rx-button-secondary" onClick={load}>Refresh</button>
      </div>
      {error && <ErrorPanel message={error} onRetry={load} />}
      {loading ? <LoadingPanel label="Loading history..." /> : (
        <>
          <div className="rx-stats-grid mb-5" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))' }}>
            <div className="rx-stat-card"><p className="rx-stat-label">Completed Pickups</p><p className="rx-stat-value">{items.filter((i) => i.status === 'COMPLETED').length}</p></div>
            <div className="rx-stat-card"><p className="rx-stat-label">Total Collected (kg)</p><p className="rx-stat-value">{totalKg.toFixed(1)}</p></div>
          </div>
          {items.length === 0 ? (
            <div className="rx-empty"><p className="rx-empty-title">No history yet</p><p className="rx-empty-subtitle">Completed pickups will appear here.</p></div>
          ) : (
            <div className="rx-table-wrap"><div className="rx-table-scroll"><table className="rx-table">
              <thead><tr><th>Date</th><th>Address</th><th>Categories</th><th>Weight</th><th>Status</th></tr></thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p._id}>
                    <td className="whitespace-nowrap">{formatDate(p.completedAt || p.updatedAt || p.createdAt)}</td>
                    <td className="max-w-[220px]"><span className="block truncate">{p.address.subcity} — {p.address.street}</span></td>
                    <td>{p.categories.join(', ')}</td>
                    <td>{p.actualWeightKg != null ? `${p.actualWeightKg} kg` : '—'}</td>
                    <td><StatusBadge value={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div></div>
          )}
        </>
      )}
    </div>
  );
};
