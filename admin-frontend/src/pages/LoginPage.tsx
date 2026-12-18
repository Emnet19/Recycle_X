import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2, Lock, Mail, Recycle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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
      setValidationError('Please enter a valid administrator email address.');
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
      navigate('/', { replace: true });
    }
  };

  const displayError = validationError || error;

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8">
      <div className="rx-card w-full max-w-sm p-5">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-brand-tint text-brand">
            <Recycle className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold text-ink">RecycleX Admin Portal</h1>
            <p className="text-[10px] text-muted">Authorized administrators only</p>
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded border border-[#F2D2D5] bg-[#FDECEF] px-2.5 py-2 text-[11px] text-[#8E3D49]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3" noValidate>
          <div>
            <label htmlFor="admin-email" className="rx-label">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@recyclex.et"
                className="rx-input h-8 w-full pl-8"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-password" className="rx-label">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="rx-input h-8 w-full pl-8"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="rx-button h-8 w-full">
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-4 border-t border-line pt-3 text-center text-[10px] text-muted">
          Public registration is disabled. Admin accounts are provisioned through secure CLI setup.
        </p>
      </div>
    </div>
  );
};
