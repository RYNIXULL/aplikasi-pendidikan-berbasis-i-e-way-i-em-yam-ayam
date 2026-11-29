'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  AuthUser,
  clearAuthSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser,
  saveAuthSession,
  saveStoredUser,
} from './api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    const cached = getStoredUser();
    if (cached) {
      setUser(cached);
    }

    try {
      const res = await apiRequest<AuthUser>('/auth/me');
      const normalized: AuthUser = {
        ...res.data,
        fullName: res.data.profile?.fullName || res.data.fullName || res.data.email,
      };
      saveStoredUser(normalized);
      setUser(normalized);
    } catch {
      clearAuthSession();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiRequest<{
      user: AuthUser;
      tokens: { accessToken: string; refreshToken: string };
    }>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email: email.trim(), password, deviceName: 'EduForge Web Admin' },
    });

    const loggedUser = res.data.user;
    saveAuthSession({
      accessToken: res.data.tokens.accessToken,
      refreshToken: res.data.tokens.refreshToken,
      user: loggedUser,
    });
    setUser(loggedUser);
    return loggedUser;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    try {
      if (refreshToken) {
        await apiRequest('/auth/logout', { method: 'POST', body: { refreshToken } });
      }
    } catch {
      // Clear local session regardless of network
    } finally {
      clearAuthSession();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
