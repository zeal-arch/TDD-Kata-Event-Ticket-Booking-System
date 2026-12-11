import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
  setUnauthorizedHandler
} from '../api/client';
import { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role?: 'user' | 'admin';
    adminSecret?: string;
  }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [token, setToken] = useState<string | null>(() => getStoredToken());

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    saveAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role?: 'user' | 'admin';
    adminSecret?: string;
  }) => {
    const res = await authApi.register(payload);
    saveAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = () => {
    clearAuthSession();
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
