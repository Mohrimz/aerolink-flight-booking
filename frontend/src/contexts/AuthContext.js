'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredAuth,
  getStoredAuth,
  setStoredAuth,
} from '@/lib/auth';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '@/lib/api';

const AuthContext = createContext(null);

/**
 * Provides authentication state and helpers for the frontend session.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeAuth = async () => {
      const storedAuth = getStoredAuth();

      if (!storedAuth.accessToken || !storedAuth.refreshToken) {
        setLoading(false);
        return;
      }

      if (storedAuth.user) {
        setUser(storedAuth.user);
      }

      try {
        const currentUserResponse = await getCurrentUser();
        const currentUser = currentUserResponse.user || currentUserResponse;
        setUser(currentUser);
        setStoredAuth({ ...storedAuth, user: currentUser });
      } catch (error) {
        clearStoredAuth();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  /**
   * Logs the current user in and persists their session tokens.
   */
  const login = async (credentials) => {
    const response = await loginUser(credentials);
    setStoredAuth({
      accessToken: response.accessToken,
      refreshToken: response.refreshToken,
      user: response.user,
    });
    setUser(response.user);
    return response;
  };

  /**
   * Creates a new account.
   */
  const register = async (payload) => {
    return registerUser(payload);
  };

  /**
   * Logs the current user out locally and on the backend.
   */
  const logout = async () => {
    const storedAuth = getStoredAuth();

    try {
      if (storedAuth.refreshToken) {
        await logoutUser(storedAuth.refreshToken);
      }
    } finally {
      clearStoredAuth();
      setUser(null);
    }
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      setUser,
    }),
    [loading, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}