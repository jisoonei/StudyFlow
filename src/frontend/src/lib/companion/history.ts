export type Line = { type: "user" | "ai"; text: string };
export type Thread = { id: string; time: number; lines: Line[] };
export const LIMIT = 30;
export const PAGE = 5;

// v1 stores newest threads first, but lines within a thread are chronological.
function recent(items: Thread[]) {
  let left = LIMIT;
  const result: Thread[] = [];
  for (const item of items) {
    if (!left) break;
    const lines = item.lines.slice(-left);
    if (lines.length) result.push({...item,lines});
    left -= lines.length;
  }
  return result;
}

export function readThreads(key: string | null): Thread[] {
  if (!key) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(raw)) return [];
    return recent(raw.flatMap(item=>{
      if (!item || typeof item.id!=="string" || !Number.isFinite(item.time) || !Array.isArray(item.lines)) return [];
      const lines = item.lines.slice(-LIMIT).flatMap((line:Line)=>
        line && (line.type==="user" || line.type==="ai") && typeof line.text==="string"
          ? [{type:line.type,text:line.text.slice(0,1500)}] : []);
      return [{id:item.id,time:item.time,lines}];
    }));
  } catch {return [];}
}

export function storeThread(key:string,id:string,lines:Line[]){
  const items = readThreads(key).filter(t=>t.id!==id);
  if(lines.length) items.unshift({id,time:Date.now(),lines});
  if(items.length) localStorage.setItem(key,JSON.stringify(recent(items)));
  else localStorage.removeItem(key);
}

export function earlier(key:string|null,thread:string,count:number) {
  if(!count)return [];
  return readThreads(key).filter(t=>t.id!==thread).reverse()
    .flatMap(t=>t.lines.map((line,i)=>({...line,id:t.id+"-"+i}))).slice(-Math.min(count,LIMIT));
}
