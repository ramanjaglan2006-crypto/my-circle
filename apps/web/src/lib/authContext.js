'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, apiFetch } from '@/lib/api';

const TOKEN_STORAGE_KEY = 'my_circle_auth_token';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (_err) {
      // Ignore storage errors in restricted browsing contexts
    }
    setToken(null);
    setUser(null);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    } catch (_err) {
      // Ignore storage errors
    }
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const refreshUser = useCallback(
    async (explicitToken = token) => {
      if (!explicitToken) {
        setLoading(false);
        return null;
      }
      try {
        const data = await apiFetch('/auth/me', { token: explicitToken });
        setUser(data.user);
        setToken(explicitToken);
        return data.user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [clearSession, token]
  );

  useEffect(() => {
    let saved = null;
    try {
      saved = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch (_err) {
      saved = null;
    }

    if (!saved) {
      setLoading(false);
      return;
    }

    refreshUser(saved);
  }, [refreshUser]);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password, bio, location, privacySetting }) => {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: { name, email, password, bio, location, privacySetting },
      });
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isAuthenticated: Boolean(token && user),
      login,
      register,
      logout: clearSession,
      refreshUser,
      updateUser,
    }),
    [clearSession, loading, login, refreshUser, register, token, updateUser, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
