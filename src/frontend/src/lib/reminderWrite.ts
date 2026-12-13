import { remindersStorageKey } from "./reminders";
import { ACTIVE_ACCOUNT_STORAGE_KEY, getActiveAccount } from "./account";

export const companionActionsEnabled =
  import.meta.env.VITE_COMPANION_LOCAL === "true" &&
  import.meta.env.VITE_COMPANION_ACTIONS === "true" &&
  !!globalThis.navigator?.locks &&
  typeof globalThis.crypto?.randomUUID === "function" &&
  typeof globalThis.structuredClone === "function";

// Editor, scheduler and companion must re-read under the same account lock.
// Keep legacy synchronous writes when the experiment is off.
export async function withReminderWrite<T>(
  write: (key: string) => T,
): Promise<T> {
  const key = remindersStorageKey();
  if (!key) throw Error();
  if (!companionActionsEnabled) return write(key);
  return navigator.locks.request(key, () => {
    if (
      key !== remindersStorageKey() ||
      localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) !== getActiveAccount()
    )
      throw Error();
    return write(key);
  });
}
