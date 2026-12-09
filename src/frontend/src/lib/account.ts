/** 账号作用域：本机存储与模块级运行时状态按当前登录账号隔离。
 * 未登录时 account 为 null，账号相关数据一律不读不写。 */

const ACCOUNT_KEY = "studyflow:active-account:v1";
export const ACTIVE_ACCOUNT_STORAGE_KEY = ACCOUNT_KEY;

function readStoredAccount(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}

let account: string | null = readStoredAccount();

export function getActiveAccount(): string | null {
  return account;
}

export function setActiveAccount(next: string | null): void {
  if (next === account) return;
  const previous = account;
  account = next;
  if (typeof window === "undefined") return;
  try {
    if (next) {
      window.localStorage.setItem(ACCOUNT_KEY, next);
    } else if (previous !== null && window.localStorage.getItem(ACCOUNT_KEY) === previous) {
      // 只清除本标签页自己的账号；其他标签页已切换到新账号时保留其记录
      window.localStorage.removeItem(ACCOUNT_KEY);
    }
  } catch {
    /* 存储不可用时仅保留内存隔离 */
  }
}

/** 账号级存储键；未登录返回 null，调用方不得读写。 */
export function accountScopedKey(base: string): string | null {
  return account ? `${base}:${encodeURIComponent(account)}` : null;
}
