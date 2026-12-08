import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const AUTH_STORAGE_KEY = 'swiftparcel_auth';

const EMPTY_AUTH = {
  customer: null,
  token: null,
  role: null,
};

function readStoredAuth() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return EMPTY_AUTH;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== 'string' || !parsed.token) {
      return EMPTY_AUTH;
    }
    return {
      customer: parsed.customer ?? null,
      token: parsed.token,
      role: parsed.role ?? parsed.customer?.role ?? null,
    };
  } catch {
    return EMPTY_AUTH;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(readStoredAuth);

  const login = useCallback((payload) => {
    const nextAuth = {
      customer: payload?.customer ?? null,
      token: payload?.token ?? null,
      role: payload?.role ?? payload?.customer?.role ?? null,
    };
    setAuth(nextAuth);
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextAuth));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }, []);

  const logout = useCallback(() => {
    setAuth(EMPTY_AUTH);
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }, []);

  const value = useMemo(
    () => ({
      customer: auth.customer,
      token: auth.token,
      role: auth.role,
      isAuthenticated: Boolean(auth.token),
      login,
      logout,
    }),
    [auth.customer, auth.token, auth.role, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
