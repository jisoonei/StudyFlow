// Bundle actions.ts with both switches on. No network or real browser storage.
const assert = require("node:assert/strict");
const owner = "A";
const clock = "studyflow:timer:v1:A";
const reminders = "studyflow:reminders:v2:A";
const account = "studyflow:active-account:v1";
const token = "studyneko_token";
const db = new Map([
  [account, owner],
  [token, "one"],
]);
let fail = false;
global.localStorage = {
  getItem: (k) => db.get(k) ?? null,
  setItem(k, v) {
    if (fail) throw Error("quota");
    db.set(k, v);
  },
};
global.window = { localStorage, dispatchEvent() {} };
const locks = {
  request: async (key, fn) => {
    await Promise.resolve();
    return fn();
  },
};
Object.defineProperty(global, "navigator", {
  value: { locks },
  configurable: true,
});
const { command, perform, reminderPreview } = require(process.argv[2]);
const now = new Date(2026, 11, 13, 21);
Date.now = () => +now;
const run = (action, valid = () => true) => perform(action, owner, valid);
const read = (key) => JSON.parse(db.get(key) ?? "null");
const focus = { kind: "focus", minutes: 25 };
const pause = { kind: "pause" };
const resume = { kind: "resume" };
const task = { kind: "existing", id: 2 };
const reply = { tasks: { rows: [{ id: 2, title: "背单词" }], total: 1 } };
const draft = { kind: "reminder" };
const parse = (raw, d = focus) => command(raw, now, { ...reply, draft: d });
(async () => {
  for (const [s, n] of [
    ["启动一个二十五分钟的独立倒计时", 25],
    ["独立专注半小时，现在开始", 30],
    ["开始正计时，不限时", null],
    ["开始独立专注１小时１５分钟", 75],
  ])
    assert.deepEqual(parse(s), { kind: "focus", minutes: n });
  for (const s of ["开始待办里的背单词", "开始第2个", "背单词，开始计时"])
    assert.deepEqual(parse(s), task);
  for (const s of ["暂停当前专注", "先停一下，等会继续"])
    assert.deepEqual(parse(s), pause);
  for (const s of ["继续刚才暂停的专注", "恢复计时"])
    assert.deepEqual(parse(s), resume);
  for (const s of [
    "开始背单",
    "第二个",
    "开始背单词？",
    "别开始背单词",
    "暂停一下然后结束",
    "专注25分钟，别开始",
    "专注25分钟？",
    "专注25分钟再休息",
    "新建任务写作25分钟并开始",
    "结束计时",
  ])
    assert.equal(parse(s), undefined, s);
  assert.equal(
    command("开始背单词", now, { tasks: { ...reply.tasks, total: 2 } }),
    undefined,
  );
  await run(task, () => false);
  const late = run(task);
  db.set(token, "two");
  await late;
  db.set(token, "one");
  assert.equal(read(clock), null);
  const results = await Promise.all([run(focus), run(task)]);
  assert.equal(results.filter((x) => x.navigate).length, 1);
  const original = read(clock);
  assert.equal(original.timer.targetSec, 1500);
  Date.now = () => +now + 14000;
  await run(pause);
  await run(pause);
  assert.equal(read(clock).timer.accumulatedSec, 14);
  assert.equal(read(clock).timer.resumedAt, null);
  Date.now = () => +now + 60000;
  await run(resume);
  assert.equal(read(clock).timer.clientId, original.timer.clientId);
  assert.equal(read(clock).timer.accumulatedSec, 14);
  Date.now = () => +now + 1600000;
  assert.match((await run(pause)).text, /已到/);
  db.set(clock, "broken");
  await run(task);
  assert.equal(db.get(clock), "broken");
  db.delete(clock);
  fail = true;
  assert.equal((await run(task)).navigate, undefined);
  fail = false;
  assert.equal((await run(task)).navigate, "plan");
  await run(pause);
  await run(resume);
  assert.equal(read(clock).timer.taskId, 2);
  Date.now = () => +now;
  for (const s of [
    "明天下午三点提醒我背单词",
    "后天上午八点半提醒我上课",
    "今晚十点提醒我整理书包",
    "每周一早上八点提醒我背单词",
  ]) {
    const d = parse(s, draft);
    assert.match(reminderPreview(d), /Asia\/Shanghai/);
    assert.match((await run(d)).text, /已保存.*不可用/);
    const before = db.get(reminders);
    assert.match((await run(d)).text, /没有重复/);
    assert.equal(db.get(reminders), before);
  }
  assert.equal(read(reminders).length, 4);
  const d = parse("明天下午四点提醒我读书", draft);
  fail = true;
  assert.doesNotMatch((await run(d)).text, /已保存/);
  fail = false;
  db.set(reminders, "[null]");
  await run(d);
  assert.equal(db.get(reminders), "[null]");
  db.delete(reminders);
  navigator.locks = null;
  await run(d);
  assert.equal(read(reminders), null);
  console.log("PASS B2 commands, locks, session, recovery, storage, reminders");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
