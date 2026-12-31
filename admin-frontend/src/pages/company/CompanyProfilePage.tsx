import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { CompanyProfile } from '../../types/api';
import { ErrorPanel, LoadingPanel, StatusBadge, formatDate, formatRole } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

export const CompanyProfilePage: React.FC = () => {
  const { showToast } = useToast();
  const { logout } = useAuth();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: '', companyName: '', registrationNumber: '', phoneNumber: '', zoneOrSubcity: '' });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const p = await adminApi.getCompanyProfile();
      setProfile(p);
      setForm({
        fullName: p.fullName || '',
        companyName: p.companyName || '',
        registrationNumber: p.registrationNumber || '',
        phoneNumber: p.phoneNumber || '',
        zoneOrSubcity: p.zoneOrSubcity || '',
      });
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load profile.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await adminApi.updateCompanyProfile({
        fullName: form.fullName.trim(),
        companyName: form.companyName.trim(),
        registrationNumber: form.registrationNumber.trim(),
        phoneNumber: form.phoneNumber.trim(),
        zoneOrSubcity: form.zoneOrSubcity.trim(),
      });
      setProfile(updated);
      showToast('Company profile updated.');
    } catch (err) { showToast(err instanceof Error ? err.message : 'Update failed.', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">Company Profile</h1>
          <p className="rx-subtitle">Manage your company account and contact details.</p>
        </div>
        <button type="button" className="rx-button-secondary" onClick={() => logout()}>Sign out</button>
      </div>
      {error && <ErrorPanel message={error} onRetry={load} />}
      {loading || !profile ? <LoadingPanel label="Loading profile..." /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rx-panel">
            <div className="rx-panel-header"><h2 className="rx-panel-title">Account</h2></div>
            <div className="space-y-3 p-5 text-[15px]">
              <Row label="Company" value={profile.companyName || '—'} />
              <Row label="Contact Person" value={profile.fullName} />
              <Row label="Email" value={profile.email} />
              <Row label="Role" value={formatRole(profile.role)} />
              <Row label="Status" value={<StatusBadge value={profile.status} />} />
              <Row label="Registration No." value={profile.registrationNumber || '—'} />
              <Row label="Phone" value={profile.phoneNumber || '—'} />
              <Row label="Operating Zone" value={profile.zoneOrSubcity || '—'} />
              <Row label="Created" value={formatDate(profile.createdAt)} />
            </div>
          </section>
          <section className="rx-panel">
            <div className="rx-panel-header"><div><h2 className="rx-panel-title">Edit Profile</h2><p className="rx-panel-subtitle">Updates are saved through the existing company profile endpoint.</p></div></div>
            <form onSubmit={save} className="space-y-4 p-5">
              <Field id="c-name" label="Company name" value={form.companyName} onChange={(v) => setForm({ ...form, companyName: v })} />
              <Field id="c-person" label="Contact person" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
              <Field id="c-reg" label="Registration number" value={form.registrationNumber} onChange={(v) => setForm({ ...form, registrationNumber: v })} />
              <Field id="c-phone" label="Phone number" value={form.phoneNumber} onChange={(v) => setForm({ ...form, phoneNumber: v })} />
              <Field id="c-zone" label="Operating zone / subcity" value={form.zoneOrSubcity} onChange={(v) => setForm({ ...form, zoneOrSubcity: v })} />
              <div className="flex justify-end"><button type="submit" className="rx-button" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex gap-3"><span className="w-32 shrink-0 text-muted">{label}</span><span className="text-ink">{value}</span></div>
);
const Field: React.FC<{ id: string; label: string; value: string; onChange: (v: string) => void }> = ({ id, label, value, onChange }) => (
  <div><label className="rx-label" htmlFor={id}>{label}</label><input id={id} className="rx-input w-full" value={value} onChange={(e) => onChange(e.target.value)} /></div>
);
