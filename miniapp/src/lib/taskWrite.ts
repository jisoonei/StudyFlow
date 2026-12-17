// One logical create per draft, including manual retries after a lost reply.
export function taskRequestId() {
  const crypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (crypto?.randomUUID) {
    try { return crypto.randomUUID() } catch { /* Restricted WebView */ }
  }
  // Non-secret UUIDv4 for runtimes without Web Crypto.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, key => {
    const n = Math.floor(Math.random() * 16)
    return (key === 'x' ? n : (n & 3) | 8).toString(16)
  })
}
