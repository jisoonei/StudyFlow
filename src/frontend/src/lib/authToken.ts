// 认证令牌的存取 + 401 回调（与 React 上下文解耦，避免循环依赖）。

const TOKEN_KEY = "studyneko_token";
export const AUTH_TOKEN_STORAGE_KEY = TOKEN_KEY;

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

// 本标签页会话绑定的 token：页面加载或本页登录时确定。
// 其他标签页改写共享 localStorage 不改变它，旧页面因此不会借用新账号 token 发请求；
// 跨标签切换账号由 useAuth 的 storage 事件整页重载后重新绑定。
let sessionToken: string | null = readStoredToken();

export function getToken(): string | null {
  return sessionToken;
}

export function setToken(token: string | null) {
  const previous = sessionToken;
  sessionToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else if (previous !== null && window.localStorage.getItem(TOKEN_KEY) === previous) {
      // 只清除本标签页自己的 token，避免旧标签页登出时抹掉新账号的登录
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    /* 存储不可用时仅保留内存会话 */
  }
}

/** 只有 401 对应的仍是本标签页会话 token 时才登出；旧请求不得登出新账号。 */
export function shouldHandleUnauthorized(tokenUsed: string | null): boolean {
  return tokenUsed !== null && sessionToken === tokenUsed;
}

let unauthorizedHandler: (() => void) | null = null;

export function onUnauthorized(handler: () => void) {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized() {
  unauthorizedHandler?.();
}
