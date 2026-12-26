import {unsubscribeDevice} from "../components/BackgroundPush";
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
import {
  ACTIVE_ACCOUNT_STORAGE_KEY,
  getActiveAccount,
  setActiveAccount,
} from "../lib/account";
import {
  AUTH_TOKEN_STORAGE_KEY,
  getToken,
  onUnauthorized,
  setToken as persistToken,
} from "../lib/authToken";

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
  const [username, setUsername] = useState<string | null>(() =>
    previewBooks !== null ? `f1-sample-${previewBooks}` : getToken() ? getActiveAccount() : null,
  );
  const [isInitializing, setIsInitializing] = useState<boolean>(() => !!token);

  const logout = () => {
    if (previewBooks !== null) {
      window.location.assign(window.location.pathname);
      return;
    }
    void unsubscribeDevice().catch(()=>{});
    persistToken(null);
    setActiveAccount(null);
    setTokenState(null);
    setUsername(null);
    qc.clear();
  };

  // 注册 401 回调：token 失效时强制登出
  useEffect(() => {
    onUnauthorized(logout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 其它标签页登录/登出/切换账号：整页重载，避免本页 UI 与共享 token 身份不一致
  useEffect(() => {
    if (previewBooks !== null) return;
    const sync = (e: StorageEvent) => {
      if (e.key === AUTH_TOKEN_STORAGE_KEY || e.key === ACTIVE_ACCOUNT_STORAGE_KEY) {
        window.location.reload();
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // 启动时校验 token 有效性
  useEffect(() => {
    if (!token) {
      setActiveAccount(null);
      setIsInitializing(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const me = await api.me();
        if (!cancelled) {
          // 以服务端返回的账号为准，账号变化时同步切换本机数据作用域
          setActiveAccount(me.username);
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
    setActiveAccount(name);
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
