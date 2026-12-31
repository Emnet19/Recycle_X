import React, { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../../lib/api';
import { UserRecord } from '../../types/api';
import { ErrorPanel, LoadingPanel, StatusBadge, formatDate, formatRole } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';

export const KebeleProfilePage: React.FC = () => {
  const { showToast } = useToast();
  const { logout } = useAuth();
  const [profile, setProfile] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ fullName: '', phoneNumber: '', zoneOrSubcity: '' });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const me = await adminApi.getProfile();
      setProfile(me);
      setForm({ fullName: me.fullName || '', phoneNumber: me.phoneNumber || '', zoneOrSubcity: me.zoneOrSubcity || '' });
    } catch (err) { setError(err instanceof Error ? err.message : 'Failed to load profile.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await adminApi.updateProfile({ fullName: form.fullName.trim(), phoneNumber: form.phoneNumber.trim(), zoneOrSubcity: form.zoneOrSubcity.trim() });
      setProfile(updated);
      showToast('Profile updated.');
    } catch (err) { showToast(err instanceof Error ? err.message : 'Update failed.', 'error'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <div className="rx-page-header">
        <div>
          <h1 className="rx-title">My Profile</h1>
          <p className="rx-subtitle">Manage your account details.</p>
        </div>
        <button type="button" className="rx-button-secondary" onClick={() => logout()}>Sign out</button>
      </div>
      {error && <ErrorPanel message={error} onRetry={load} />}
      {loading || !profile ? <LoadingPanel label="Loading profile..." /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rx-panel">
            <div className="rx-panel-header"><h2 className="rx-panel-title">Account</h2></div>
            <div className="space-y-3 p-5 text-[15px]">
              <Row label="Name" value={profile.fullName} />
              <Row label="Email" value={profile.email} />
              <Row label="Role" value={formatRole(profile.role)} />
              <Row label="Status" value={<StatusBadge value={profile.status} />} />
              <Row label="Zone / Subcity" value={profile.zoneOrSubcity || '—'} />
              <Row label="Phone" value={profile.phoneNumber || '—'} />
              <Row label="Created" value={formatDate(profile.createdAt)} />
            </div>
          </section>

          <section className="rx-panel">
            <div className="rx-panel-header"><div><h2 className="rx-panel-title">Edit Profile</h2><p className="rx-panel-subtitle">Update your contact and service area details.</p></div></div>
            <form onSubmit={save} className="space-y-4 p-5">
              <div><label className="rx-label" htmlFor="p-name">Full name</label><input id="p-name" className="rx-input w-full" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
              <div><label className="rx-label" htmlFor="p-phone">Phone number</label><input id="p-phone" className="rx-input w-full" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} required /></div>
              <div><label className="rx-label" htmlFor="p-zone">Zone / Subcity</label><input id="p-zone" className="rx-input w-full" value={form.zoneOrSubcity} onChange={(e) => setForm({ ...form, zoneOrSubcity: e.target.value })} /></div>
              <div className="flex justify-end"><button type="submit" className="rx-button" disabled={saving}>{saving ? 'Saving...' : 'Save changes'}</button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex gap-3"><span className="w-28 shrink-0 text-muted">{label}</span><span className="text-ink">{value}</span></div>
);
