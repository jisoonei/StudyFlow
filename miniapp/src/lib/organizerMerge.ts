import type { Reminder } from "../../../src/frontend/src/lib/reminders";
import type { ExamCountdown } from "../../../src/frontend/src/lib/countdowns";

export type Schedule = { reminders: Reminder[]; countdowns: ExamCountdown[]; start: string | null };
export type Snapshot = Schedule & { revision: number };
export type Choice = { stamp: string; side: "local" | "cloud" };
export const empty: Schedule = { reminders: [], countdowns: [], start: null };

export function stable(value: unknown): string {
  return JSON.stringify(value, (_, v) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return v;
    return Object.fromEntries(Object.entries(v).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0));
  });
}

// A missing row is a deletion only if this device previously saw the row.
// Conflict decisions are bound to the exact two values displayed to the user.
export function merge(base: Schedule, local: Schedule, cloud: Schedule, choices: Choice[] = []) {
  const conflicts: { stamp: string; title: string; local: string; cloud: string }[] = [];
  function pick<T>(key:string, original:T, a:T, b:T, title:string, label:(v:T)=>string):T {
    if (stable(a) === stable(b) || stable(a) === stable(original)) return b;
    if (stable(b) === stable(original)) return a;
    const stamp = stable([key, original, a, b]);
    const choice = choices.find(c=>c.stamp===stamp);
    if (!choice) conflicts.push({stamp,title,local:label(a),cloud:label(b)});
    return choice?.side === "cloud" ? b : a;
  }
  function list<T extends Reminder | ExamCountdown>(name:string, original:T[], a:T[], b:T[]):T[] {
    function index(items:T[]) {
      const map = new Map(items.map(x=>[x.id,x]));
      if (map.size !== items.length) throw Error("duplicate ids");
      return map;
    }
    const before=index(original), left=index(a), right=index(b);
    const rows:T[]=[];
    for (const key of new Set([...right.keys(),...left.keys()])) {
      const value=pick(name+key,before.get(key),left.get(key),right.get(key),name,x=>
        !x ? "已删除" : "name" in x ? x.name+" "+x.date :
        [x.title,x.date || x.days.join("、"),x.time,x.enabled?"已启用":"已停用",x.message,
          x.link?.kind==="task" ? "待办 #"+x.link.taskId : x.link?.kind==="focus" ?
            "专注 "+(x.link.minutes ?? "不限时")+" "+x.link.description : x.link?.kind==="exam" ? "倒数日 "+x.link.examId : "",
          x.completedAt?"已完成":x.snoozeAt?"稍后提醒":x.pendingAt?"待确认":""].join(" "));
      if (value) rows.push(value);
    }
    return rows;
  }
  const data:Schedule={
    reminders:list("学习提醒",base.reminders,local.reminders,cloud.reminders),
    countdowns:list("倒数日",base.countdowns,local.countdowns,cloud.countdowns),
    start:pick("start",base.start,local.start,cloud.start,"统计起点",v=>v??"默认")
  };
  return {data,conflicts};
}
