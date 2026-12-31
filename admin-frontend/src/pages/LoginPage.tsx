import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Lock, Mail, Recycle } from 'lucide-react';
import { useAuth, homePathForRole } from '../context/AuthContext';
import { readStoredSession } from '../lib/api';

export const LoginPage: React.FC = () => {
  const { login, error, clearError } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    clearError();
    setValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setValidationError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    const ok = await login(trimmedEmail, password);
    setSubmitting(false);

    if (ok) {
      const role = readStoredSession()?.user?.role;
      navigate(homePathForRole(role), { replace: true });
    }
  };

  const displayError = validationError || error;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="rx-card w-full max-w-md p-7 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-tint text-brand">
            <Recycle className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold leading-tight text-ink">RecycleX Web Portal</h1>
            <p className="text-[14px] text-muted">Admin, Kebele Collector, and Company access</p>
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-md border border-[#F2D2D5] bg-[#FDECEF] px-3.5 py-2.5 text-[14px] text-[#8E3D49]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="admin-email" className="rx-label">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@recyclex.et"
                className="rx-input h-11 w-full pl-10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="rx-label">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="rx-input h-11 w-full pl-10"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="rx-button h-11 w-full">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 border-t border-line pt-4 text-center text-[13.5px] text-muted">
          Use your approved RecycleX account. Customer and Community Collector roles use the mobile app.
        </p>
      </div>
    </div>
  );
};
