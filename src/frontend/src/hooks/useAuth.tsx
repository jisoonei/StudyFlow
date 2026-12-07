import { previewBooks } from "../lib/homePreview";
import { useQueryClient } from "@tanstack/react-query";
import {
  type PropsWithChildren,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "../api/client";
import { getToken, onUnauthorized, setToken as persistToken } from "../lib/authToken";

interface AuthContextValue {
  token: string | null;
  username: string | null;
  isInitializing: boolean;
  login: (token: string, username: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren<{ children: ReactNode }>) {
  const qc = useQueryClient();
  const [token, setTokenState] = useState<string | null>(() => previewBooks === null ? getToken() : "mock-token");
  const [username, setUsername] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(() => !!token);

  const logout = () => {
    if (previewBooks !== null) {
      window.location.assign(window.location.pathname);
      return;
    }
    persistToken(null);
    setTokenState(null);
    setUsername(null);
    qc.clear();
  };

  // 注册 401 回调：token 失效时强制登出
  useEffect(() => {
    onUnauthorized(logout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 启动时校验 token 有效性
  useEffect(() => {
    if (!token) {
      setIsInitializing(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const me = await api.me();
        if (!cancelled) {
          setUsername(me.username);
          setIsInitializing(false);
        }
      } catch {
        if (!cancelled) {
          logout();
          setIsInitializing(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const login = (newToken: string, name: string) => {
    persistToken(newToken);
    setTokenState(newToken);
    setUsername(name);
  };

  const value: AuthContextValue = { token, username, isInitializing, login, logout };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider is missing");
  return ctx;
}
