import { useCallback, useEffect, useState } from "react";
import API_BASE_URL from "../config/api";
import { ADMIN_TOKEN_STORAGE_KEY, AuthContext } from "./AuthContext";

function parseJwtPayload(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (!payload || typeof payload !== "object") return null;
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function getStoredToken() {
  try {
    const raw = sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    if (!parseJwtPayload(raw)) {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [admin, setAdmin] = useState(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    try {
      sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors if blocked
    }
    setVerifiedToken(null);
    setToken(null);
    setAdmin(null);
    setIsCheckingAuth(false);
  }, []);

  const login = useCallback((newToken, adminUser = null) => {
    if (!parseJwtPayload(newToken)) {
      logout();
      return false;
    }
    try {
      sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, newToken);
    } catch {
      // Ignore storage errors if blocked
    }
    setVerifiedToken(newToken);
    setToken(newToken);
    setAdmin(adminUser);
    setIsCheckingAuth(false);
    return true;
  }, [logout]);

  useEffect(() => {
    if (!token || verifiedToken === token) {
      return undefined;
    }

    const controller = new AbortController();
    let isActive = true;

    const verifyStoredSession = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/dashboard`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          signal: controller.signal
        });

        if (!isActive) return;

        if (response.status === 401) {
          logout();
          return;
        }

        if (response.ok) {
          const result = await response.json().catch(() => ({}));
          if (!isActive) return;
          setVerifiedToken(token);
          if (result.admin) {
            setAdmin(result.admin);
          }
        }
      } catch (error) {
        if (error.name === "AbortError") return;
      } finally {
        if (isActive) {
          setIsCheckingAuth(false);
        }
      }
    };

    verifyStoredSession();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [token, verifiedToken, logout]);

  const isAuthenticated = Boolean(token && parseJwtPayload(token));

  return (
    <AuthContext.Provider
      value={{
        token,
        admin,
        isAuthenticated,
        isCheckingAuth,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
