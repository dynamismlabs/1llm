"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type AuthMode = "api_key" | "oauth";

type AuthState = {
  mode: AuthMode;
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
};

type AuthContextValue = {
  isAuthenticated: boolean;
  authMode: AuthMode | null;
  setApiKey: (key: string) => void;
  setOAuthTokens: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
  getAuthHeader: () => string | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = "1llm_auth";

function loadAuth(): AuthState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthState;
  } catch {
    return null;
  }
}

function saveAuth(state: AuthState | null) {
  if (typeof window === "undefined") return;
  if (state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const handleAuthChange = () => {
      setAuth(loadAuth());
      setLoaded(true);
    }
    handleAuthChange();
  }, []);

  const setApiKey = useCallback((key: string) => {
    const state: AuthState = { mode: "api_key", apiKey: key };
    setAuth(state);
    saveAuth(state);
  }, []);

  const setOAuthTokens = useCallback(
    (accessToken: string, refreshToken: string) => {
      const state: AuthState = {
        mode: "oauth",
        accessToken,
        refreshToken,
      };
      setAuth(state);
      saveAuth(state);
    },
    []
  );

  const logout = useCallback(() => {
    setAuth(null);
    saveAuth(null);
  }, []);

  const getAuthHeader = useCallback((): string | null => {
    if (!auth) return null;
    if (auth.mode === "api_key" && auth.apiKey) {
      return auth.apiKey;
    }
    if (auth.mode === "oauth" && auth.accessToken) {
      return auth.accessToken;
    }
    return null;
  }, [auth]);

  const value = useMemo(
    (): AuthContextValue => ({
      isAuthenticated: loaded && auth !== null,
      authMode: auth?.mode ?? null,
      setApiKey,
      setOAuthTokens,
      logout,
      getAuthHeader,
    }),
    [auth, loaded, setApiKey, setOAuthTokens, logout, getAuthHeader]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
