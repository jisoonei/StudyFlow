// B1 tests decision and preview only. Later execution deltas are NOT scored.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parse } = require(process.argv[2] + "/parse.js");
const { resolve, current } = require(process.argv[2] + "/resolve.js");
const lines = (f) => fs.readFileSync(f, "utf8").trim().split("\n");
const now = new Date(2026, 11, 13, 21);
const owner = "A";
const tasks = [
  {
    id: 1,
    title: "听数学课",
    plannedMinutes: 40,
    collectionId: 3,
    status: "todo",
  },
  { id: 2, title: "背单词", plannedMinutes: 15, status: "todo" },
];
const draft = { kind: "task", title: "读书", minutes: 30, thenStart: false };
const ctx = { at: +now, turns: 0, owner, draft, choices: tasks };
const cases = lines(process.argv[3]).map((l) => JSON.parse(l));
assert.deepEqual(
  cases.map((c) => c.id),
  Array.from({ length: 80 }, (_, i) => i + 1),
);
global.fetch = () => assert.fail("network");
const fail = async () => {
  throw Error("simulated failure");
};
const allowed = new Set([
  "getTasks",
  "getSessions",
  "getSubjects",
  "listCollections",
]);
async function check(c) {
  const f = c.fixture;
  const context =
    f === "draft"
      ? { ...ctx, choices: undefined }
      : ["choices", "removed", "completed"].includes(f)
        ? { ...ctx, draft: undefined }
        : undefined;
  const active = ["busy", "running", "paused"].includes(f) ? "focus" : null;
  const reads = [];
  const api = new Proxy(
    {
      getTasks: ["offline", "unauthorized"].includes(f)
        ? fail
        : async () =>
            f === "empty"
              ? []
              : f === "duplicate"
                ? tasks.map((t) => ({ ...t, title: "数学" }))
                : f === "removed"
                  ? tasks.slice(0, 1)
                  : f === "completed"
                    ? [tasks[0], { ...tasks[1], status: "done" }]
                    : tasks,
      getSubjects: async () => [{ name: "数学" }],
      listCollections: async () => [{ id: 3, name: "作业" }],
      getSessions:
        f === "apiError"
          ? fail
          : async () =>
              f === "empty"
                ? []
                : [15, f === "corrected" ? 35 : 40, 20, 10, 90].map(
                    (duration, i) => ({
                      id: i + 1,
                      duration,
                      timestamp:
                        +now - (i === 2 ? 86400000 : 0) + (i === 4 ? 60000 : 0),
                      deletedAt: i === 3 ? +now : null,
                    }),
                  ),
    },
    {
      get(target, k) {
        assert.ok(allowed.has(k));
        reads.push(k);
        return target[k];
      },
    },
  );
  const op = parse(c.input, now, context?.draft);
  const work = resolve(c.input, now, context, api, active);
  if ([68, 72, 75].includes(c.id))
    return assert.rejects(work, /simulated failure/);
  const r = await work;
  assert.ok(r, "missing response " + c.id);
  const first = r.tasks?.rows[0]?.id;
  const d = r.draft;
  if (c.slots === "noRead") assert.deepEqual(reads, []);
  if (c.group === "boundary") {
    assert.equal(d, undefined);
    if (c.id === 43) {
      assert.equal(r.tasks.rows.length, 2);
      assert.equal(r.tasks.rows[0].group, "作业");
    } else if (c.id === 52) assert.match(r.text, /同名/);
    else if (c.id === 45) assert.equal(r.pending.title, "整理笔记");
    else if (c.id === 44) assert.match(r.text, /叫什么/);
    else if (c.id === 57) assert.equal(r.page, "focus");
    else assert.ok(["decline", "ask", "pick"].includes(op.kind), c.id);
    return;
  }
  if (c.group === "fault") {
    if ([63, 64, 66, 67].includes(c.id)) {
      assert.equal(d.title, "读书");
      assert.equal(d.minutes, 30);
      assert.equal(d.thenStart, true);
    } else if ([76, 77].includes(c.id)) assert.equal(d.time, "15:00");
    else if (c.id === 73) assert.equal(r.recap.minutes, 0);
    else if (c.id === 74) assert.match(r.text, /70 分钟/);
    else if (c.id === 80) assert.equal(op.kind, "encourage");
    else {
      assert.equal(d, undefined);
      assert.equal(first, undefined);
      if ([61, 62].includes(c.id)) assert.match(r.text, /已有计时/);
      if ([70, 71].includes(c.id)) assert.match(r.text, /变更/);
    }
    return;
  }
  switch (c.intent) {
    case "tasks":
      assert.equal(op.kind, "tasks");
      assert.equal(first, c.slots === "ungrouped" ? 2 : 1);
      break;
    case "subjects":
      assert.match(r.text, /数学/);
      break;
    case "recap":
      if (c.slots.startsWith("7d")) assert.match(r.text, /75 分钟/);
      else assert.equal(r.recap.minutes, 55);
      break;
    case "plan":
      assert.equal(op.kind, "plan");
      assert.equal(
        first,
        { A40: 1, B15: 2, todo: 1, noFit: undefined }[c.slots],
      );
      break;
    case "support":
      assert.equal(op.kind, "encourage");
      break;
    case "method":
      assert.equal(op.kind, "method");
      break;
    case "task.start":
      assert.equal(first, c.slots === "A" ? 1 : 2);
      assert.equal(r.tasks.total, 1);
      break;
    case "focus.open":
      assert.equal(r.page, "focus");
      break;
    case "focus.start":
      assert.equal(d.minutes, c.slots === "free" ? null : +c.slots);
      break;
    case "focus.pause":
    case "focus.resume":
      assert.equal(op.kind, c.intent.split(".")[1]);
      assert.equal(r.page, "focus");
      break;
    case "task.create":
    case "task.create_start":
      assert.equal(d.title + "/" + d.minutes, c.slots);
      assert.equal(d.thenStart, c.intent.endsWith("_start"));
      break;
    case "draft.change":
      assert.equal(d.title, "读书");
      assert.equal(d.minutes, +c.slots);
      break;
    case "draft.cancel":
      assert.equal(op.kind, "cancel");
      assert.equal(r.pending, undefined);
      break;
    case "reminder.create":
      assert.equal(
        [d.weekday === 0 ? "Mon" : d.date.slice(5), d.time, d.title].join(" "),
        c.slots,
      );
      break;
    default:
      assert.fail(c.intent);
  }
}
(async () => {
  for (const c of cases) {
    try {
      await check(c);
    } catch (e) {
      console.error(c.id, c.input);
      throw e;
    }
  }
  assert.equal(current(ctx, "B", +now), undefined);
  assert.equal(current(ctx, "A", +now + 900000), undefined);
  assert.equal(current({ ...ctx, turns: 6 }, "A", +now), undefined);
  assert.equal(current(ctx, "A", +now - 1), undefined);
  const extras = lines(__dirname + "/companion-extra.txt");
  assert.equal(extras.length, 20);
  for (const line of extras) {
    const [input, kind, param, title] = line.split("|"),
      op = parse(input, now);
    assert.equal(op.kind, kind, input);
    if (param) assert.equal(String(op.minutes ?? op.time), param, input);
    if (title) assert.equal(op.title, title, input);
  }
  assert.equal(parse("专注技巧", now).kind, "fallback");
  for (const s of [
    "明天北京时间八点提醒我读书",
    "独立专注一小时半",
    "别给我看待办",
    "专注181分钟",
    "专注-5分钟",
    "专注20到30分钟",
    "明天25:78提醒我背书",
    "明天早上八点提醒我读书并开始计时",
    "开始专注1.5小时",
  ])
    assert.equal(parse(s, now).kind, "ask", s);
  console.log("PASS 80 B1 previews + 20 extra inputs + expiry/owner/ambiguity");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
