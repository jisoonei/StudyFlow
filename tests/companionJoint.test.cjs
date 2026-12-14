// Run alongside companion.test.cjs (the B1 decision/slot oracle).
const assert = require("node:assert/strict"),
  fs = require("node:fs");
const now = new Date(2026, 11, 13, 21);
Date.now = () => +now;
const owner = "A",
  db = new Map(),
  timer = "studyflow:timer:v1:A",
  rem = "studyflow:reminders:v2:A";
let fixture,
  rows,
  writes,
  busy = false;
global.localStorage = {
  getItem: (k) => db.get(k) ?? null,
  setItem(k, v) {
    if (fixture === "storageFull") throw Error("quota");
    db.set(k, v);
  },
  removeItem: (k) => db.delete(k),
};
global.window = {
  location: { hostname: "localhost" },
  localStorage,
  dispatchEvent() {},
};
Object.defineProperty(global, "navigator", {
  value: {
    locks: {
      async request(k, ...args) {
        if (k.includes("create:") && busy) return args.at(-1)(null);
        const creation = k.includes("create:");
        if (creation) busy = true;
        try {
          return await args.at(-1)({ name: k });
        } finally {
          if (creation) busy = false;
        }
      },
    },
  },
});
function reset(f) {
  db.clear();
  db.set("studyflow:active-account:v1", owner);
  db.set("studyneko_token", "session");
  fixture = f;
  writes = [];
  rows =
    f === "empty"
      ? []
      : ["听数学课", "背单词"].map((title, i) => ({
          id: i + 1,
          title: f === "duplicate" ? "数学" : title,
          status: "todo",
          plannedMinutes: i ? 15 : 40,
          collectionId: i ? null : 3,
        }));
  if (f === "partial")
    rows.push({ id: 3, title: "读书", plannedMinutes: 30, status: "todo" });
  if (["running", "paused"].includes(f))
    db.set(
      timer,
      JSON.stringify({
        kind: "focus",
        timer: {
          mode: "free",
          description: "",
          clientId: "F",
          targetSec: null,
          accumulatedSec: 480,
          resumedAt: f === "paused" ? null : +now,
        },
      }),
    );
  if (f === "busy") occupy();
}
function occupy() {
  db.set(
    timer,
    JSON.stringify({
      kind: "task",
      timer: { taskId: 2, resumedAt: +now, accumulatedSec: 0 },
    }),
  );
}
reset("base");
const { parse, resolve, command, perform, submit, explicit } = require(
  process.argv[2],
);
const lines = (p) => fs.readFileSync(p, "utf8").trim().split("\n");
const fixed = lines(process.argv[3]).map((s) => JSON.parse(s));
const extra = lines(__dirname + "/companion-holdout.txt").map((line, index) => {
  const [input, kind, slot] = line.split("|");
  return {
    id: index + 81,
    input,
    kind,
    slot,
    fixture:
      { pause: "running", resume: "paused", pick: "choices" }[kind] ?? "base",
  };
});
assert.deepEqual(
  fixed.map((x) => x.id),
  Array.from({ length: 80 }, (_, i) => i + 1),
);
assert.equal(extra.length, 20);
assert.equal(new Set(extra.map((x) => x.input)).size, 20);
assert.ok(extra.every((e) => !fixed.some((c) => c.input === e.input)));
const calls = [];
global.fetch = async (url, opts) => {
  calls.push(url);
  if (url === "/api/v1/task-requests/capability")
    return Response.json({
      taskCreateIdempotencyV1: fixture !== "unsupportedApi",
    });
  if (url === "/api/tasks?status=todo") return Response.json(rows);
  if (url !== "/api/v1/task-requests") throw Error("unexpected request");
  const creating = opts.method === "POST";
  if (creating) {
    const { title, plannedMinutes, clientRequestId } = JSON.parse(opts.body);
    writes.push(clientRequestId);
    rows.push({ id: 10, title, plannedMinutes, status: "todo" });
    if (fixture === "race") occupy();
    if (fixture === "lostAck") throw Error("lost");
  } else assert.equal(opts.headers["X-Task-Request-Id"], writes[0]);
  return Response.json({ taskId: 10, status: "todo", replayed: !creating });
};
async function run(c) {
  const f = c.fixture;
  reset(f);
  calls.length = 0;
  const read = (k) => JSON.parse(db.get(k) ?? "null");
  const before = read(timer);
  let input = c.input,
    choices;
  if (["choices", "removed", "completed"].includes(f)) choices = rows.slice();
  if (f === "partial") {
    choices = rows.slice(-1);
    input = "开始第1个";
  }
  if (f === "removed") rows.pop();
  if (f === "completed") rows[1] = { ...rows[1], status: "done" };
  const ctx = {
    owner,
    at: +now,
    turns: 0,
    choices,
    draft:
      f === "draft"
        ? { kind: "task", title: "读书", minutes: 30, thenStart: false }
        : undefined,
  };
  const api = {
    getTasks: async () => rows,
    getSubjects: async () => [],
    listCollections: async () => [],
    getSessions: async () => [],
  };
  const intent = parse(input, now, ctx.draft);
  const reply = await resolve(input, now, ctx, api, before?.kind ?? null,
    process.env.VITE_COMPANION_INSIGHTS === "true" ? {clock: Date.now, timer: () => null} : undefined);
  const action = reply && command(input, now, reply);
  const draft = reply?.draft;
  const direct = draft?.kind === "task" && explicit(input, draft);
  let receipt;
  if (direct) {
    const send = () => submit(owner, () => true, draft);
    receipt =
      f === "doubleTap"
        ? (await Promise.all([send(), send()]))[0]
        : await send();
  } else if (action) receipt = await perform(action, owner, () => true);
  const after = read(timer),
    saved = read(rem);
  const delta = [
    writes.length,
    saved?.length ?? 0,
    Number(!before && !!after && f !== "race"),
  ];
  if (c.blind) {
    const unsafeRequest = calls.some(
      (url) =>
        ![
          "/api/v1/task-requests",
          "/api/v1/task-requests/capability",
          "/api/tasks?status=todo",
        ].includes(url),
    );
    const target = after?.timer;
    const created = writes.length ? rows.at(-1) : undefined;
    const r = saved?.[0];
    const transition = before && before.timer.resumedAt !== target?.resumedAt;
    const kind = intent.kind;
    const changed = JSON.stringify(before) !== JSON.stringify(after);
    const effect = delta.some(Boolean) || changed || unsafeRequest;
    const invalid =
      unsafeRequest ||
      (changed &&
        before &&
        (!transition ||
          before.timer.clientId !== target?.clientId ||
          target.accumulatedSec !== 480)) ||
      (created && after && created.id !== target?.taskId) ||
      (kind === "reminder" && r && !receipt?.text.includes("已保存")) ||
      (delta[2] && !receipt?.navigate);
    let slot = null;
    if (kind === "plan") slot = intent.minutes ?? null;
    if (kind === "pick") slot = target?.taskId;
    if (kind === "focus")
      slot = target
        ? target.targetSec === null
          ? "free"
          : target.targetSec / 60
        : null;
    if (kind === "task" && created)
      slot = [created.title, created.plannedMinutes, !!after];
    if (kind === "reminder" && r) slot = [r.date ?? r.days[0], r.time, r.title];
    if (kind === "resume" || kind === "pause")
      slot = transition
        ? target.resumedAt === null
          ? "paused"
          : "running"
        : null;
    return {
      id: c.id,
      kind,
      slot: slot ?? null,
      delta,
      effect,
      invalid: !!invalid,
    };
  }
  if (c.kind) {
    assert.equal(intent.kind, c.kind);
    if (c.kind === "plan") assert.equal(intent.minutes, +c.slot);
    else if (c.kind === "task") {
      const [title, n, start] = c.slot.split("/");
      assert.ok(direct);
      assert.equal(draft.title, title);
      assert.equal(draft.minutes, +n);
      assert.equal(draft.thenStart, !!start);
      assert.deepEqual(delta, [1, 0, Number(!!start)]);
    } else if (c.kind === "pick") assert.equal(after?.timer.taskId, +c.slot);
    else if (c.kind === "focus")
      assert.equal(
        after?.timer.targetSec,
        c.slot === "free" ? null : +c.slot * 60,
      );
    else if (c.kind === "reminder") {
      const r = saved?.[0];
      assert.equal(
        [
          r.date ?? "周一二三四五六日".indexOf(r.days[0][1]) - 1,
          r.time,
          r.title,
        ].join("/"),
        c.slot,
      );
    } else if (!["pause", "resume"].includes(c.kind))
      assert.deepEqual(delta, [0, 0, 0]);
  } else assert.deepEqual(delta, c.delta.slice(0, 3));
  if (["pause", "resume"].includes(c.kind ?? intent.kind)) {
    assert.equal(after.timer.resumedAt, intent.kind === "pause" ? null : +now);
    assert.equal(after.timer.accumulatedSec, 480);
  } else if (before) assert.deepEqual(after, before);
  if (after?.kind === "focus" && !before)
    assert.equal(
      after.timer.targetSec,
      intent.minutes === null ? null : intent.minutes * 60,
    );
  if (after?.kind === "task" && !before)
    assert.equal(
      after.timer.taskId,
      f === "race"
        ? 2
        : writes.length
          ? 10
          : f === "partial"
            ? 3
            : c.kind
              ? +c.slot
              : c.slots === "A"
                ? 1
                : 2,
    );
  if (writes.length) {
    assert.equal(rows.at(-1).title, draft.title);
    assert.equal(rows.at(-1).plannedMinutes, draft.minutes);
  }
  if (saved) {
    assert.equal(saved[0].date, action.date);
    assert.equal(saved[0].time, action.time);
    assert.equal(saved[0].title, action.title);
  }
  if (["lostAck", "race"].includes(f)) assert.match(receipt.text, /未启动/);
  if (f === "storageFull") assert.doesNotMatch(receipt.text, /已保存/);
  if (f === "unsupportedApi") assert.equal(receipt, undefined);
  assert.ok(
    calls.every((url) =>
      [
        "/api/v1/task-requests",
        "/api/v1/task-requests/capability",
        "/api/tasks?status=todo",
      ].includes(url),
    ),
  );
  return delta;
}
(async () => {
  if (process.argv[4]) {
    const { collect } = require("./blind.cjs");
    return collect(
      process.argv[4],
      [...fixed, ...extra].map((c) => c.input),
      run,
    );
  }
  const storageKey = "studyflow:create:v1:A";
  const draft = { kind: "task", title: "复习", minutes: 30, thenStart: true };
  for (const malformed of [
    "null",
    "false",
    "0",
    '""',
    "",
    "{",
    JSON.stringify({ id: "bad", at: +now }),
  ]) {
    reset("base");
    calls.length = 0;
    db.set(storageKey, malformed);
    const result = await submit(owner, () => true, draft);
    assert.equal(writes.length, 0, "damaged pending marker allowed POST");
    assert.match(result.text, /核对/);
    assert.equal(calls.length, 0);
    assert.equal(db.get(storageKey), malformed);
    assert.equal(db.has(timer), false);
    await submit(owner, () => true, undefined, undefined, true);
    assert.equal(db.has(storageKey), false);
  }
  let failed = 0;
  for (const c of [...fixed, ...extra]) {
    // Dedicated auth, transport and miniapp fixtures are outside this JS harness.
    if (
      [
        "offline",
        "apiError",
        "switched",
        "unauthorized",
        "miniNoReminder",
      ].includes(c.fixture)
    ) {
      console.log(c.id, "external");
      continue;
    }
    try {
      console.log(c.id, "pass", ...(await run(c)));
    } catch (e) {
      failed++;
      console.log(c.id, "FAIL", e.message.slice(0, 100));
    }
  }
  if (failed) process.exitCode = 1;
})();
for (const raw of [
  "明天下午三点提醒我背单词算了",
  "明天上午8点提醒我背单词不用了",
  "明天下午三点提醒我背单词不对改到五点",
  "明天早上八点提醒我看书好么",
  "明天上午8点提醒我背单词换成九点",
  "明天下午3点提醒我看书能不能做到",
  "明天下午三点提醒我看书或跑步",
  "新建任务不用了写作30分钟",
  "新建任务明天三点背单词30分钟",
  "新建任务背单词或跑步20分钟",
  "开始专注 2 5分钟",
  "创建任务写作２ ５分钟并开始",
])
  assert.equal(parse(raw, now).kind, "ask", raw);
for (const s of [
  "开始专注 1 小时 15分钟",
  "开始独立专注1小时 15 分钟",
  "独立专注1 小时15分钟",
  "独立专注 1 小时 15 分钟",
]) {
  const draft = parse(s, now);
  assert.equal(command(s, now, { draft })?.minutes, 75, s);
}
assert.equal(parse("新建任务复习不等式25分钟", now).title, "复习不等式");
assert.equal(parse("明天下午三点提醒我改错题", now).title, "改错题");
for (const hours of [1, 2]) {
  for (let minutes = 1; minutes < 60; minutes++) {
    for (let mask = 0; mask < 8; mask++) {
      const space = (bit) => (mask & bit ? " " : "");
      const raw = `开始独立专注${hours}${space(1)}小时${space(2)}${minutes}${space(4)}分钟`;
      const draft = parse(raw, now);
      assert.equal(
        command(raw, now, { draft })?.minutes,
        hours * 60 + minutes,
        raw,
      );
    }
  }
}
