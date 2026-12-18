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
        next === 'SUSPENDED'
          ? 'Company suspended by administrator'
          : 'Company reactivated by administrator'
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
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Company Management</h1>
          <p className="rx-subtitle">
            Review recycling company registrations, verify licenses, and manage active status.
          </p>
        </div>
        <span className="text-[10px] text-muted">{companies.length} results</span>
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
        <div className="rx-table-wrap">
          <div className="rx-table-scroll">
            <table className="rx-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Reg. Number</th>
                  <th>Created</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr key={company.id}>
                    <td className="max-w-[160px]">
                      <p
                        className="truncate rx-cell-primary"
                        title={company.companyName || company.fullName}
                      >
                        {company.companyName || company.fullName}
                      </p>
                      <p className="truncate rx-cell-secondary" title={company.zoneOrSubcity || ''}>
                        {company.zoneOrSubcity || '—'}
                      </p>
                    </td>
                    <td className="max-w-[170px]">
                      <p className="truncate" title={company.fullName}>
                        {company.fullName}
                      </p>
                      <p className="truncate rx-cell-secondary" title={company.email}>
                        {company.email}
                      </p>
                    </td>
                    <td className="font-mono">{company.registrationNumber || '—'}</td>
                    <td className="whitespace-nowrap text-muted">{formatDate(company.createdAt)}</td>
                    <td>
                      <StatusBadge value={company.status} />
                    </td>
                    <td className="whitespace-nowrap text-right">
                      <div className="inline-flex gap-1.5">
                        {company.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprove(company)}
                              className="rx-button px-2 py-1"
                            >
                              Verify &amp; Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(company)}
                              className="rx-button-secondary border-[#F2D2D5] px-2 py-1 text-[#9A3F4C] hover:bg-[#FDECEF]"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {(company.status === 'ACTIVE' || company.status === 'SUSPENDED') && (
                          <button
                            type="button"
                            onClick={() => handleSuspendToggle(company)}
                            className="rx-button-secondary px-2 py-1"
                          >
                            {company.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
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
