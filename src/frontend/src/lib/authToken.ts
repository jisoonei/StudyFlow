// 认证令牌的存取 + 401 回调（与 React 上下文解耦，避免循环依赖）。

const TOKEN_KEY = "studyneko_token";
export const AUTH_TOKEN_STORAGE_KEY = TOKEN_KEY;

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

/** 只有 401 对应的仍是当前 token 时才登出；旧请求不得登出新账号。 */
export function shouldHandleUnauthorized(tokenUsed: string | null): boolean {
  return tokenUsed !== null && getToken() === tokenUsed;
}

let unauthorizedHandler: (() => void) | null = null;

export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized() {
  unauthorizedHandler?.();
}
