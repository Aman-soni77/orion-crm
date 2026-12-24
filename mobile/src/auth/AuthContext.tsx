import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, clearSession, getRefreshToken, saveSession, SessionUser } from "../api/client";
import { registerPushToken } from "../notifications/registerPush";

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    companyName: string;
    phone?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

async function loadSessionUser(fallback: SessionUser): Promise<SessionUser> {
  try {
    return await api<SessionUser & { permissions: string[] }>("/api/auth/me");
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await api<SessionUser & { permissions: string[] }>("/api/auth/me");
        if (!cancelled) {
          setUser(me);
          void registerPushToken();
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      async login(email, password) {
        const session = await api<{ user: SessionUser; accessToken: string; refreshToken: string }>("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        await saveSession(session.accessToken, session.refreshToken);
        setUser(await loadSessionUser(session.user));
        void registerPushToken();
      },
      async register(input) {
        const session = await api<{ user: SessionUser; accessToken: string; refreshToken: string }>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify(input),
        });
        await saveSession(session.accessToken, session.refreshToken);
        setUser(await loadSessionUser(session.user));
        void registerPushToken();
      },
      async logout() {
        const refreshToken = await getRefreshToken();
        if (refreshToken) {
          await api("/api/auth/logout", {
            method: "POST",
            body: JSON.stringify({ refreshToken }),
          }).catch(() => undefined);
        }
        await clearSession();
        setUser(null);
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
