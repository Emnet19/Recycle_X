import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { PickupRecord, PickupStatus } from '../../types/api';
import { ErrorPanel, LoadingPanel, Modal, StatusBadge, formatDate } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

type Filter = 'ALL' | 'ASSIGNED' | 'ACTIVE' | 'COMPLETED' | 'AVAILABLE';

export const KebelePickupsPage: React.FC = () => {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [assigned, setAssigned] = useState<PickupRecord[]>([]);
  const [available, setAvailable] = useState<PickupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<PickupRecord | null>(null);
  const [completeTarget, setCompleteTarget] = useState<PickupRecord | null>(null);
  const [actualWeight, setActualWeight] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [a, v] = await Promise.all([adminApi.getAssignedPickups({ limit: 100 }), adminApi.getAvailablePickups({ limit: 100 })]);
      setAssigned(a.items); setAvailable(v.items);
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load pickups.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const items = (() => {
    switch (filter) {
      case 'ASSIGNED': return assigned.filter((p) => p.status === 'ASSIGNED');
      case 'ACTIVE': return assigned.filter((p) => p.status === 'ACCEPTED' || p.status === 'IN_PROGRESS');
      case 'COMPLETED': return assigned.filter((p) => p.status === 'COMPLETED');
      case 'AVAILABLE': return available;
      default: return assigned;
    }
  })();

  const act = async (pickup: PickupRecord, status: PickupStatus, extra?: { actualWeightKg?: number; note?: string }) => {
    setSubmitting(true);
    try {
      await adminApi.updateAssignedPickupStatus(pickup._id, { status, ...extra });
      showToast(`Pickup marked as ${status.replace(/_/g, ' ').toLowerCase()}.`);
      setCompleteTarget(null); setDetail(null); setActualWeight(''); setNote('');
      await load();
    } catch (err) { showToast(err instanceof Error ? err.message : 'Action failed.', 'error'); }
    finally { setSubmitting(false); }
  };

  const confirmReject = async (p: PickupRecord) => {
    if (!window.confirm('Reject this assignment? It will return to dispatch.')) return;
    await act(p, 'REJECTED', { note: 'Declined by collector' });
  };

  const submitComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeTarget) return;
    const w = actualWeight.trim() ? Number(actualWeight) : undefined;
    if (actualWeight.trim() && (!Number.isFinite(w) || (w as number) <= 0)) { showToast('Enter a valid weight.', 'error'); return; }
    await act(completeTarget, 'COMPLETED', { actualWeightKg: w as number | undefined, note: note.trim() || undefined });
  };

  const actionsFor = (p: PickupRecord) => {
    if (filter === 'AVAILABLE') return null;
    if (p.status === 'ASSIGNED') return (
      <div className="flex gap-2">
        <button type="button" className="rx-button-sm-primary" onClick={() => act(p, 'ACCEPTED')} disabled={submitting}>Accept</button>
        <button type="button" className="rx-button-sm border-[#F2D2D5] text-[#9A3F4C] hover:bg-[#FDECEF]" onClick={() => confirmReject(p)} disabled={submitting}>Reject</button>
      </div>
    );
    if (p.status === 'ACCEPTED') return <button type="button" className="rx-button-sm-primary" onClick={() => act(p, 'IN_PROGRESS')} disabled={submitting}>Start Collection</button>;
    if (p.status === 'IN_PROGRESS') return <button type="button" className="rx-button-sm-primary" onClick={() => { setCompleteTarget(p); setActualWeight(p.estimatedWeightKg?.toString() ?? ''); setNote(''); }} disabled={submitting}>Complete</button>;
    return null;
  };

  const filters: { key: Filter; label: string }[] = [
    { key: 'ALL', label: `All Assigned (${assigned.length})` },
    { key: 'ASSIGNED', label: 'Pending Accept' },
    { key: 'ACTIVE', label: 'In Progress' },
    { key: 'COMPLETED', label: 'Completed' },
    { key: 'AVAILABLE', label: `Area Pending (${available.length})` },
  ];

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Assignments & Pickup Requests</h1>
          <p className="rx-subtitle">Manage your assigned pickups and review pending requests in your zone.</p>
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
      {loading ? <LoadingPanel label="Loading pickups..." /> : items.length === 0 ? (
        <div className="rx-empty"><p className="rx-empty-title">No pickups in this view</p><p className="rx-empty-subtitle">Switch filters or refresh.</p></div>
      ) : (
        <div className="rx-table-wrap"><div className="rx-table-scroll"><table className="rx-table">
          <thead><tr><th>Customer / Address</th><th>Categories</th><th>Scheduled</th><th>Weight</th><th>Status</th><th className="text-right">Action</th></tr></thead>
          <tbody>
            {items.map((p) => (
              <tr key={p._id}>
                <td className="max-w-[220px]">
                  <p className="truncate rx-cell-primary">{typeof p.customerId === 'object' ? p.customerId?.fullName || 'Customer' : 'Customer'}</p>
                  <p className="truncate rx-cell-secondary">{p.address.subcity} — {p.address.street}{p.address.kebele ? `, Kebele ${p.address.kebele}` : ''}</p>
                </td>
                <td>{p.categories.join(', ') || '—'}</td>
                <td className="whitespace-nowrap">{formatDate(p.scheduledDate)}</td>
                <td>{(p.actualWeightKg ?? p.estimatedWeightKg) != null ? `${p.actualWeightKg ?? p.estimatedWeightKg} kg` : '—'}</td>
                <td><StatusBadge value={p.status} /></td>
                <td className="whitespace-nowrap text-right">
                  <div className="inline-flex items-center gap-2">
                    <button type="button" className="rx-button-sm" onClick={() => setDetail(p)}>View</button>
                    {actionsFor(p)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div></div>
      )}

      <Modal open={Boolean(detail)} title="Pickup Details" subtitle={detail?._id} onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-3 text-[15px]">
            <Row label="Status" value={<StatusBadge value={detail.status} />} />
            <Row label="Type" value={detail.type} />
            <Row label="Customer" value={typeof detail.customerId === 'object' ? `${detail.customerId?.fullName || ''} ${detail.customerId?.phoneNumber || ''}` : '—'} />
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

      <Modal open={Boolean(completeTarget)} title="Complete Collection" subtitle={completeTarget ? `${completeTarget.address.subcity} — ${completeTarget.address.street}` : undefined} onClose={() => setCompleteTarget(null)}>
        <form onSubmit={submitComplete} className="space-y-4">
          <div>
            <label className="rx-label" htmlFor="actual-weight">Actual Weight (kg)</label>
            <input id="actual-weight" className="rx-input w-full" value={actualWeight} onChange={(e) => setActualWeight(e.target.value)} placeholder="e.g. 12.5" />
          </div>
          <div>
            <label className="rx-label" htmlFor="complete-note">Completion Note (optional)</label>
            <textarea id="complete-note" className="rx-input h-auto w-full py-2.5" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="rx-button-secondary" onClick={() => setCompleteTarget(null)}>Cancel</button>
            <button type="submit" className="rx-button" disabled={submitting}>{submitting ? 'Saving...' : 'Mark Completed'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex gap-3"><span className="w-28 shrink-0 text-muted">{label}</span><span className="text-ink">{value}</span></div>
);
