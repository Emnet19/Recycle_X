import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  clearStoredSession,
  readStoredSession,
  setOnSessionInvalidated,
  writeStoredSession,
} from '../lib/api';
import { UserRecord, WebRole } from '../types/api';

interface AuthContextValue {
  user: UserRecord | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const WEB_ALLOWED_ROLES: WebRole[] = ['admin', 'kebele_collector', 'company'];

export function isWebRole(role?: string | null): role is WebRole {
  return role === 'admin' || role === 'kebele_collector' || role === 'company';
}

export function homePathForRole(role?: string | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'kebele_collector') return '/kebele';
  if (role === 'company') return '/company';
  return '/login';
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const handleInvalidated = useCallback(() => {
    setUser(null);
  }, []);

  useEffect(() => {
    setOnSessionInvalidated(handleInvalidated);
    return () => setOnSessionInvalidated(null);
  }, [handleInvalidated]);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const session = readStoredSession();
      if (!session?.accessToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const me = await adminApi.fetchMe();
        if (!isWebRole(me.role)) {
          clearStoredSession();
          if (active) {
            setUser(null);
            setError('Access denied: this web portal is available to Admin, Kebele Collector, and Company accounts only.');
          }
          return;
        }
        if (me.status !== 'ACTIVE') {
          clearStoredSession();
          if (active) {
            setUser(null);
            setError('Your account is not active. Please contact an administrator.');
          }
          return;
        }
        const latest = readStoredSession();
        if (latest) {
          writeStoredSession({ ...latest, user: me });
        }
        if (active) setUser(me);
      } catch {
        clearStoredSession();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    setError(null);
    try {
      const { user: initialUser, tokens } = await adminApi.login(email, password);
      writeStoredSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: initialUser,
      });

      const authoritative = await adminApi.fetchMe();
      if (!isWebRole(authoritative.role)) {
        try {
          await adminApi.logout(tokens.refreshToken);
        } catch {
          // Ignore server logout failure when rejecting unsupported role.
        }
        clearStoredSession();
        setUser(null);
        setError(
          `Access denied for role "${authoritative.role}". This web portal supports Admin, Kebele Collector, and Company accounts only.`
        );
        return false;
      }
      if (authoritative.status !== 'ACTIVE') {
        try {
          await adminApi.logout(tokens.refreshToken);
        } catch {
          // Ignore.
        }
        clearStoredSession();
        setUser(null);
        setError(`Your account is ${authoritative.status.toLowerCase().replace(/_/g, ' ')}. Please contact an administrator.`);
        return false;
      }

      writeStoredSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: authoritative,
      });
      setUser(authoritative);
      return true;
    } catch (err) {
      clearStoredSession();
      setUser(null);
      setError(err instanceof Error ? err.message : 'Authentication failed.');
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    const session = readStoredSession();
    try {
      await adminApi.logout(session?.refreshToken);
    } catch {
      // Clear local session regardless of network outcome.
    } finally {
      clearStoredSession();
      setUser(null);
      setError(null);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, clearError }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
