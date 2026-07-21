"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { AuthStatus, AuthUser } from "@/types/auth";

const PROFILE_KEY = "focuslog-auth-profile";
const PENDING_LOGOUT_KEY = "focuslog-pending-logout";

interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  offlineAccess: boolean;
  acceptAuthenticatedUser: (user: AuthUser) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readCachedUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const value = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Partial<AuthUser> | null;
    if (!value?.id || !value.email || !value.name || typeof value.mfaEnabled !== "boolean") return null;
    return {
      id: value.id,
      name: value.name,
      email: value.email,
      mfaEnabled: value.mfaEnabled,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [offlineAccess, setOfflineAccess] = useState(false);

  const acceptAuthenticatedUser = useCallback((nextUser: AuthUser) => {
    localStorage.removeItem(PENDING_LOGOUT_KEY);
    localStorage.setItem(PROFILE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
    setStatus("authenticated");
    setOfflineAccess(false);
  }, []);

  const clearLocalSession = useCallback(() => {
    localStorage.removeItem(PROFILE_KEY);
    setUser(null);
    setStatus("unauthenticated");
    setOfflineAccess(false);
  }, []);

  const refreshSession = useCallback(async () => {
    const cached = readCachedUser();
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (cached) {
        setUser(cached);
        setStatus("authenticated");
        setOfflineAccess(true);
      } else {
        setUser(null);
        setStatus("unauthenticated");
        setOfflineAccess(false);
      }
      return;
    }

    if (localStorage.getItem(PENDING_LOGOUT_KEY) === "1") {
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
        });
        if (response.ok) localStorage.removeItem(PENDING_LOGOUT_KEY);
      } catch {
        // Keep the tombstone so the server session is revoked after connectivity returns.
      }
      clearLocalSession();
      return;
    }

    try {
      const response = await fetch("/api/auth/session", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) {
        clearLocalSession();
        return;
      }
      const payload = (await response.json()) as { user: AuthUser };
      acceptAuthenticatedUser(payload.user);
    } catch {
      if (cached) {
        setUser(cached);
        setStatus("authenticated");
        setOfflineAccess(true);
      } else {
        setStatus("unauthenticated");
      }
    }
  }, [acceptAuthenticatedUser, clearLocalSession]);

  const logout = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      localStorage.setItem(PENDING_LOGOUT_KEY, "1");
    } else {
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
        });
        if (response.ok) {
          localStorage.removeItem(PENDING_LOGOUT_KEY);
        } else {
          localStorage.setItem(PENDING_LOGOUT_KEY, "1");
        }
      } catch {
        localStorage.setItem(PENDING_LOGOUT_KEY, "1");
      }
    }
    clearLocalSession();
  }, [clearLocalSession]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => void refreshSession(), 0);

    const handleOnline = () => void refreshSession();
    const handleOffline = () => {
      const current = readCachedUser();
      if (current) {
        setUser(current);
        setStatus("authenticated");
        setOfflineAccess(true);
      }
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.clearTimeout(initialRefresh);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, offlineAccess, acceptAuthenticatedUser, refreshSession, logout }),
    [user, status, offlineAccess, acceptAuthenticatedUser, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
