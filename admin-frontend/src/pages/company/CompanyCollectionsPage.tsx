import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { PickupRecord, PickupStatus } from '../../types/api';
import { ErrorPanel, LoadingPanel, Modal, StatusBadge, formatDate } from '../../components/ui';

type Filter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

export const CompanyCollectionsPage: React.FC = () => {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [items, setItems] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<PickupRecord | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const status: PickupStatus | '' = filter === 'ALL' ? '' : filter === 'ACTIVE' ? '' : (filter as PickupStatus);
      const res = await adminApi.listCompanyCollections({ limit: 100, status });
      const data = filter === 'ACTIVE' ? res.items.filter((i) => ['ASSIGNED','ACCEPTED','IN_PROGRESS'].includes(i.status)) : res.items;
      setItems(data);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load collections.'); }
    finally { setLoading(false); }
  }, [filter]);
  useEffect(() => { load(); }, [load]);

  const filters: { key: Filter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'ACTIVE', label: 'In Pipeline' },
    { key: 'COMPLETED', label: 'Completed' },
    { key: 'CANCELLED', label: 'Cancelled' },
  ];

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Collection Records</h1>
          <p className="rx-subtitle">Collection records assigned to your recycling facility.</p>
        </div>
        <button type="button" className="rx-button-secondary" onClick={load}>Refresh</button>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)}
            className={`rounded-md border px-3.5 py-2 text-[14px] font-medium transition-colors ${filter === f.key ? 'border-brand bg-brand-tint text-brand' : 'border-line bg-white text-muted hover:bg-canvas hover:text-ink'}`}>
            {f.label}
          </button>
        ))}
      </div>
      {error && <ErrorPanel message={error} onRetry={load} />}
      {loading ? <LoadingPanel label="Loading collection records..." /> : items.length === 0 ? (
        <div className="rx-empty"><p className="rx-empty-title">No matching collection records</p><p className="rx-empty-subtitle">Records assigned to your facility will appear here.</p></div>
      ) : (
        <div className="rx-table-wrap"><div className="rx-table-scroll"><table className="rx-table">
          <thead><tr><th>Scheduled</th><th>Customer / Address</th><th>Categories</th><th>Collector</th><th>Weight</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c._id}>
                <td className="whitespace-nowrap">{formatDate(c.scheduledDate)}</td>
                <td className="max-w-[220px]">
                  <p className="truncate rx-cell-primary">{typeof c.customerId === 'object' ? c.customerId?.fullName || 'Customer' : 'Customer'}</p>
                  <p className="truncate rx-cell-secondary">{c.address.subcity} — {c.address.street}</p>
                </td>
                <td>{c.categories.join(', ')}</td>
                <td>{typeof c.assignedCollectorId === 'object' ? c.assignedCollectorId?.fullName || '—' : '—'}</td>
                <td>{(c.actualWeightKg ?? c.estimatedWeightKg) != null ? `${c.actualWeightKg ?? c.estimatedWeightKg} kg` : '—'}</td>
                <td><StatusBadge value={c.status} /></td>
                <td className="text-right"><button type="button" className="rx-button-sm" onClick={() => setDetail(c)}>View</button></td>
              </tr>
            ))}
          </tbody>
        </table></div></div>
      )}

      <Modal open={Boolean(detail)} title="Collection Record" subtitle={detail?._id} onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-3 text-[15px]">
            <Row label="Status" value={<StatusBadge value={detail.status} />} />
            <Row label="Type" value={detail.type} />
            <Row label="Customer" value={typeof detail.customerId === 'object' ? `${detail.customerId?.fullName || ''} ${detail.customerId?.phoneNumber || ''}` : '—'} />
            <Row label="Collector" value={typeof detail.assignedCollectorId === 'object' ? `${detail.assignedCollectorId?.fullName || ''} ${detail.assignedCollectorId?.phoneNumber || ''}` : '—'} />
            <Row label="Address" value={`${detail.address.street}, ${detail.address.subcity}${detail.address.kebele ? `, ${detail.address.kebele}` : ''}`} />
            <Row label="Categories" value={detail.categories.join(', ') || '—'} />
            <Row label="Scheduled" value={formatDate(detail.scheduledDate)} />
            <Row label="Est. Weight" value={detail.estimatedWeightKg != null ? `${detail.estimatedWeightKg} kg` : '—'} />
            <Row label="Actual Weight" value={detail.actualWeightKg != null ? `${detail.actualWeightKg} kg` : '—'} />
            {detail.notes && <Row label="Notes" value={detail.notes} />}
            {detail.statusHistory && detail.statusHistory.length > 0 && (
              <div>
                <p className="rx-label">Status timeline</p>
                <ul className="space-y-1.5 border-l border-line pl-3 text-[13.5px]">
                  {detail.statusHistory.map((h, i) => <li key={i}><span className="font-semibold text-ink">{h.status}</span> <span className="text-muted">· {formatDate(h.changedAt)}</span>{h.note ? <span className="text-muted"> — {h.note}</span> : null}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex gap-3"><span className="w-28 shrink-0 text-muted">{label}</span><span className="text-ink">{value}</span></div>
);
