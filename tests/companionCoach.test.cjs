// Bundle tests/companionJoint.ts as in AI-06A, then pass its path as argv[2].
const assert = require("node:assert/strict");
global.window = {
  localStorage: { getItem: () => null },
  location: { hostname: "localhost" },
};
const { resolve, current, command } = require(process.argv[2]);
const at = Date.parse("2026-12-13T21:00:00+08:00"),
  day = 86400000;
const todo = (id, title, plannedMinutes) => ({
  id,
  title,
  plannedMinutes,
  status: "todo",
});
const task = {
  ...todo(4, "数学", 40),
  status: "done",
  completedAt: at,
  actualMinutes: 40,
};
let rows = [
  todo(1, "听课", 40),
  todo(2, "英语", 15),
  todo(3, "读书", 40),
  task,
  todo(5, "缺时长", null),
];
const event = (duration, timestamp = at, subjectId = null) => ({
  duration,
  timestamp,
  subjectId,
});
let events = [
  event(15),
  { ...event(40, at, 1), taskId: 4 },
  { ...event(10), deletedAt: at },
  event(90, at + 1),
  event(20, at - day, 9),
];
let calls = [],
  timer = null;
const api = {
  getTasks: async () => {
    calls.push("tasks");
    return rows;
  },
  getSessions: async () => {
    calls.push("sessions");
    return events;
  },
  getSubjects: async () => {
    calls.push("subjects");
    return [{ id: 1, name: "数学" }];
  },
  listCollections: async () => [],
};
const opts = {
  clock: () => at + 60000,
  timer: () => {
    calls.push("timer");
    return timer;
  },
};
const ask = async (q, ctx, reader = api) => {
  calls = [];
  const result = await resolve(q, new Date(at), ctx, reader, null, opts);
  assert.ok(result, q);
  assert.equal(command(q, new Date(at), result), undefined, q);
  return result;
};
const ids = (r) => r.tasks?.rows.map((t) => t.id);
const context = (r) => ({
  owner: "A",
  at,
  turns: 0,
  choices: r.tasks.rows,
  plan: r.plan,
});
(async () => {
  assert.match((await ask("学不动了，给我鼓励")).text, /歇/);
  assert.deepEqual(calls, []);
  await ask("不要查看今日进度");
  assert.deepEqual(calls, []);
  const r = await ask("45分钟帮我安排学习");
  assert.deepEqual(ids(r), [1, 3]);
  assert.match(r.text, /还剩 5 分钟.*备选/);
  assert.deepEqual(calls, ["tasks"]);
  const c = context(r);
  assert.equal(current(c, "B", at), undefined);
  assert.equal(current(c, "A", at + 900000), undefined);
  assert.deepEqual(ids(await ask("换一个", c)), [3, 2]);
  assert.deepEqual(ids(await ask("跳过第二项", c)), [1, 2]);
  assert.equal(ids(await ask("换一个", { ...c, turns: 5 })), undefined);
  assert.deepEqual(calls, []);
  assert.deepEqual(ids(await ask("我累了，安排45分钟")), [2, 1]);
  assert.deepEqual(ids(await ask("优先英语，帮我安排45分钟")), [2, 1]);
  assert.deepEqual(ids(await ask("安排45分钟，不想做听课")), [3, 2]);
  assert.equal(ids(await ask("安排45分钟，不想做听")), undefined);
  assert.equal(ids(await ask("安排10分钟，优先听课")), undefined);
  assert.equal(ids(await ask("帮我安排两项")), undefined);
  assert.match((await ask("安排5分钟")).text, /独立专注 5 分钟/);
  const priority = await ask("安排45分钟，优先英语");
  assert.deepEqual(ids(await ask("跳过第二项", context(priority))), [2, 3]);
  assert.equal(ids(await ask("安排45分钟，不想做英语，跳过听课")), undefined);
  const triple = await ask("安排95分钟三项");
  assert.deepEqual(ids(await ask("跳过第三项", context(triple))), [1, 3]);
  rows.push(rows[0]);
  const seq = await ask("安排90分钟三项");
  assert.deepEqual(ids(seq), [1, 3]);
  assert.match(seq.text, /共 80 分钟，余下 10/);
  rows.push(todo(6, "英语", 15));
  assert.match((await ask("安排45分钟，优先英语")).text, /同名/);
  timer = {
    kind: "task",
    timer: { accumulatedSec: 60, resumedAt: at - 420000 },
  };
  const { recap } = await ask("看看今日进度");
  assert.deepEqual([recap.minutes, recap.done, recap.pending], [55, 1, 6]);
  assert.match(recap.note, /21:00.*21:01.*8 分钟，未计入/);
  assert.match((await ask("近七天学习趋势")).text, /2 天.*75 分钟.*不足/);
  assert.deepEqual(calls, ["timer", "sessions"]);
  assert.match(
    (await ask("近七天科目分布")).text,
    /数学 40.*科目已不可用 20.*未绑定 15/,
  );
  events[1].duration = 35;
  assert.equal((await ask("今天学了多久")).recap.minutes, 50);
  assert.match((await ask("近七天复盘")).text, /70 分钟/);
  events.push(event(1, at - 15 * day), event(70, at - 7 * day + 1));
  assert.match((await ask("近七天变化")).text, /同期多 70 分钟/);
  events.push(event(70, at - 7 * day));
  assert.match((await ask("近七天变化")).text, /持平/);
  events = [event(9, at - 21 * 3600000), event(12, at - 21 * 3600000 - 1)];
  assert.equal((await ask("今日复盘")).recap.minutes, 9);
  events = [];
  timer = null;
  assert.match((await ask("今日复盘")).recap.note, /还没有已保存/);
  await assert.rejects(
    ask("今日复盘", undefined, {
      ...api,
      getSessions: async () => {
        throw Error("offline");
      },
    }),
    /offline/,
  );
  assert.equal(
    (await resolve("今日复盘", new Date(at), undefined, api, null)).recap.note,
    undefined,
  );
  console.log("PASS AI-05C", process.env.TZ);
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
