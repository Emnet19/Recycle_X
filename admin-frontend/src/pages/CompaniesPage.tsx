import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { UserRecord } from '../types/api';
import {
  EmptyPanel,
  ErrorPanel,
  LoadingPanel,
  StatusBadge,
  formatDate,
} from '../components/ui';

export const CompaniesPage: React.FC = () => {
  const { showToast } = useToast();
  const [companies, setCompanies] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.listUsers({ role: 'company', limit: 100, page: 1 });
      setCompanies(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load company accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleApprove = async (company: UserRecord) => {
    try {
      await adminApi.approveUser(company.id, { decisionNotes: 'Verified business registration' });
      showToast(`Approved ${company.companyName || company.fullName}.`);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    }
  };

  const handleReject = async (company: UserRecord) => {
    try {
      await adminApi.rejectUser(company.id, 'Company registration details did not verify');
      showToast(`Rejected ${company.companyName || company.fullName}.`);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rejection failed.', 'error');
    }
  };

  const handleSuspendToggle = async (company: UserRecord) => {
    const next = company.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await adminApi.updateUserStatus(
        company.id,
        next,
        next === 'SUSPENDED' ? 'Company suspended by administrator' : 'Company reactivated by administrator'
      );
      showToast(
        next === 'SUSPENDED'
          ? `Suspended ${company.companyName || company.fullName}.`
          : `Reactivated ${company.companyName || company.fullName}.`
      );
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Company Management</h1>
        <p className="text-sm text-slate-500">
          Review recycling company registrations, verify licenses, and manage active status.
        </p>
      </div>

      {error && <ErrorPanel message={error} onRetry={load} />}

      {loading ? (
        <LoadingPanel label="Loading company accounts..." />
      ) : companies.length === 0 ? (
        <EmptyPanel
          title="No recycling companies registered"
          subtitle="Company accounts created via registration will appear here for Admin verification."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Reg. Number</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {c.companyName || c.fullName}
                      </p>
                      <p className="text-xs text-slate-500">{c.zoneOrSubcity || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{c.fullName}</p>
                      <p>{c.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {c.registrationNumber || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(c.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {c.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprove(c)}
                              className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              Verify & Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(c)}
                              className="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {(c.status === 'ACTIVE' || c.status === 'SUSPENDED') && (
                          <button
                            type="button"
                            onClick={() => handleSuspendToggle(c)}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            {c.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
