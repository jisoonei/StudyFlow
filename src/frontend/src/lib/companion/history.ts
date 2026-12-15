export type Line = { type: "user" | "ai"; text: string };
export type Thread = { id: string; time: number; lines: Line[] };

// Never deserialize task cards, tokens, timers or action permissions.
export function readThreads(key: string | null): Thread[] {
  if (!key) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 20).flatMap((item) => {
      if (!item || typeof item.id !== "string" || !Number.isFinite(item.time) ||
          !Array.isArray(item.lines)) return [];
      const lines = item.lines.slice(-60).flatMap((line: Line) =>
        line && (line.type === "user" || line.type === "ai") && typeof line.text === "string"
          ? [{ type: line.type, text: line.text.slice(0, 1500) }] : []);
      return lines.length ? [{ id: item.id, time: item.time, lines }] : [];
    });
  } catch { return []; }
}

export function storeThread(key: string, id: string, lines: Line[]) {
  const others = readThreads(key).filter(item => item.id !== id);
  if (lines.length) others.unshift({ id, time: Date.now(), lines: lines.slice(-60) });
  if (others.length) localStorage.setItem(key, JSON.stringify(others.slice(0, 20)));
  else localStorage.removeItem(key);
}
