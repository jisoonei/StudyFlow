export type Line = { type: "user" | "ai"; text: string };
export type Thread = { id: string; time: number; name?: string; pinned?: boolean; lines: Line[] };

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
      return lines.length ? [{ id: item.id, time: item.time, name: typeof item.name==="string" ? item.name.trim().slice(0,60) : undefined, pinned:item.pinned===true, lines }] : [];
    });
  } catch { return []; }
}

export function storeThread(key: string, id: string, lines: Line[]) {
  const all = readThreads(key);
  const existing = all.find(item => item.id === id);
  const others = all.filter(item => item.id !== id);
  if (lines.length) others.unshift({ ...existing, id, time: Date.now(), lines: lines.slice(-60) });
  if (others.length > 20) {
    const oldest = others.slice().reverse().find(item => !item.pinned && item.id !== id);
    if (!oldest) throw Error("No free conversation slot");
    others.splice(others.indexOf(oldest), 1);
  }
  if (others.length) localStorage.setItem(key, JSON.stringify(others));
  else localStorage.removeItem(key);
}

export function updateThread(key:string, id:string, patch:Pick<Thread,"name"|"pinned">) {
  const items = readThreads(key);
  const item = items.find(t=>t.id===id);
  if (!item) throw Error("Missing conversation");
  if (patch.pinned && items.filter(t=>t.pinned).length>=19) throw Error("Pin limit");
  Object.assign(item,patch);
  localStorage.setItem(key,JSON.stringify(items));
}

export function threadTitle(item:Thread) {
  return item.name || item.lines.find(l=>l.type==="user" && !/^(你好|您好|嗨|哈喽|hi|hello)[！!。 ]*$/i.test(l.text))?.text || item.lines[0].text || "学习对话";
}

export function groupThreads(items:Thread[], query:string, now=new Date()) {
  const start = new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime();
  const yesterday = new Date(now.getFullYear(),now.getMonth(),now.getDate()-1).getTime();
  const week = new Date(now.getFullYear(),now.getMonth(),now.getDate()-6).getTime();
  const groups: Record<string,Thread[]> = {"置顶":[],"今天":[],"昨天":[],"过去 7 天":[],"更早":[]};
  const needle=query.trim().toLowerCase();
  for (const item of items) {
    if (needle && ![threadTitle(item),...item.lines.map(l=>l.text)].some(s=>s.toLowerCase().includes(needle))) continue;
    const group=item.pinned?"置顶":item.time>=start?"今天":item.time>=yesterday?"昨天":item.time>=week?"过去 7 天":"更早";
    groups[group].push(item);
  }
  return Object.entries(groups).filter(([,rows])=>rows.length);
}
