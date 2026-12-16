import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  adminApi,
  clearStoredSession,
  readStoredSession,
  setOnSessionInvalidated,
  writeStoredSession,
} from '../lib/api';
import { UserRecord } from '../types/api';

interface AuthContextValue {
  user: UserRecord | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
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
        if (me.role !== 'admin') {
          clearStoredSession();
          if (active) {
            setUser(null);
            setError('Access denied: only Administrator accounts may open the RecycleX Admin Portal.');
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
      if (authoritative.role !== 'admin') {
        try {
          await adminApi.logout(tokens.refreshToken);
        } catch {
          // Ignore server logout failure when rejecting non-admin session.
        }
        clearStoredSession();
        setUser(null);
        setError(
          `Access denied for role "${authoritative.role}". Only ADMIN accounts are permitted in this portal.`
        );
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
