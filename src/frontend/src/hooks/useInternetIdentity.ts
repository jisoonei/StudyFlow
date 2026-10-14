import {
  type PropsWithChildren,
  type ReactNode,
  createContext,
  createElement,
  useContext,
  useMemo,
  useState,
} from "react";

// 本地单用户模式：不再走 Internet Identity / ICP。
// 保留原有 hook 的对外接口，让 App / Layout / Login 的改动最小化。

type Identity = {
  getPrincipal: () => {
    toString: () => string;
    isAnonymous: () => boolean;
  };
};

export type Status = "initializing" | "idle" | "logging-in" | "success" | "loginError";

export type InternetIdentityContext = {
  identity?: Identity;
  login: () => void;
  clear: () => void;
  loginStatus: Status;
  isInitializing: boolean;
  isLoginIdle: boolean;
  isLoggingIn: boolean;
  isLoginSuccess: boolean;
  isLoginError: boolean;
  loginError?: Error;
};

const LOCAL_IDENTITY: Identity = {
  getPrincipal: () => ({
    toString: () => "local-user",
    isAnonymous: () => false,
  }),
};

type ProviderValue = InternetIdentityContext;
const InternetIdentityReactContext = createContext<ProviderValue | undefined>(undefined);

function assertProviderPresent(context: ProviderValue | undefined): asserts context is ProviderValue {
  if (!context) {
    throw new Error("InternetIdentityProvider is not present.");
  }
}

export const useInternetIdentity = (): InternetIdentityContext => {
  const context = useContext(InternetIdentityReactContext);
  assertProviderPresent(context);
  return context;
};

export function InternetIdentityProvider({ children }: PropsWithChildren<{ children: ReactNode }>) {
  const [identity, setIdentity] = useState<Identity | undefined>(LOCAL_IDENTITY);
  const [loginStatus, setStatus] = useState<Status>("success");

  const value = useMemo<ProviderValue>(
    () => ({
      identity,
      login: () => {
        setIdentity(LOCAL_IDENTITY);
        setStatus("success");
      },
      clear: () => {
        setIdentity(undefined);
        setStatus("idle");
      },
      loginStatus,
      isInitializing: loginStatus === "initializing",
      isLoginIdle: loginStatus === "idle",
      isLoggingIn: loginStatus === "logging-in",
      isLoginSuccess: loginStatus === "success",
      isLoginError: loginStatus === "loginError",
      loginError: undefined,
    }),
    [identity, loginStatus],
  );

  return createElement(InternetIdentityReactContext.Provider, { value, children });
}
