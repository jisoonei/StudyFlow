/** 账号作用域：本机存储与模块级运行时状态按当前登录账号隔离。
 * 未登录时 account 为 null，账号相关数据一律不读不写；
 * epoch 每次账号变化自增，页面级模块状态据此丢弃上一个账号的残留。 */

const ACCOUNT_KEY = "studyflow:active-account:v1";

function readStoredAccount(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
}

let account: string | null = readStoredAccount();
let epoch = 0;

export function getActiveAccount(): string | null {
  return account;
}

export function getAccountEpoch(): number {
  return epoch;
}

export function setActiveAccount(next: string | null): void {
  if (next === account) return;
  account = next;
  epoch += 1;
  if (typeof window === "undefined") return;
  try {
    if (next) window.localStorage.setItem(ACCOUNT_KEY, next);
    else window.localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* 存储不可用时仅保留内存隔离 */
  }
}

/** 账号级存储键；未登录返回 null，调用方不得读写。 */
export function accountScopedKey(base: string): string | null {
  return account ? `${base}:${encodeURIComponent(account)}` : null;
}
