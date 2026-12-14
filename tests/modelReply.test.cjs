// Run with the local companion bundle as argv[2], see docs/AI-QA-02.md.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { initialize, finish, reserve } = require("./modelReservation.cjs");
const { begin } = require("./modelReply.cjs");
global.window = {
  localStorage: { getItem: () => null },
  location: { hostname: "localhost" },
};
const { resolve, command } = require(process.argv[2]);
const at = 100;
const fail = () => assert.fail("unexpected account, timer or storage access");
const reader = new Proxy({}, { get: fail });

async function setup(t, intent = "studySupport", options = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sf-response-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "fixture.db");
  initialize(file, {
    authorized: true,
    regionApproved: true,
    privacyApproved: true,
    qualityApproved: true,
    singleProvider: true,
    zeroCostHardStop: true,
    verifiedCounters: true,
    reservationsIncluded: true,
    expiresAt: 50000,
    inFlight: 0,
    accountDay: 5,
    accountMinute: 3,
    siteDay: 10,
    pool: { kind: "shared", total: 3600 },
    ...options,
  });
  const input = {
    owner: "a",
    rid: "r",
    sample: "sample-a",
    consentId: "once",
    request: {
      intent,
      templateInsufficient: true,
      consent: true,
      deidentified: true,
      inputTokens: 100,
    },
  };
  const view = { owner: "a", session: "s", turn: "t", consentId: "once" };
  const raw =
    intent === "studySupport" ? "学不动了，给我鼓励" : "有什么学习方法";
  const reply = await resolve(raw, new Date(at), undefined, reader, "focus", {
    timer: fail,
    clock: fail,
  });
  assert.deepEqual(Object.keys(reply), ["text"]);
  assert.match(reply.text, intent === "studySupport" ? /歇/ : /合上资料/);
  assert.equal(command(raw, new Date(at), reply), undefined);
  const start = () => begin(file, input, at, view, reply.text);
  return {
    start,
    file,
    input,
    view,
    local: { source: "local", text: reply.text },
  };
}

test("approved short options have a source and no executable fields", async (t) => {
  for (const [intent, option, pattern] of [
    ["personalMethod", "recall", /合上书/],
    ["personalMethod", "example", /第一步/],
    ["studySupport", "rest", /歇/],
    ["studySupport", "start", /读一段/],
  ]) {
    const { start } = await setup(t, intent);
    const reply = start().deliver("confirmed", option, 101);
    assert.deepEqual(Object.keys(reply), ["source", "text"]);
    assert.equal(reply.source, "simulation");
    assert.match(reply.text, pattern);
    assert(reply.text.length <= 80);
  }
});

test("raw output, private data, action claims and wrong intent return the actual local template", async (t) => {
  for (const payload of [
    "已为你创建任务并开始专注",
    "你今天已经学了 200 分钟",
    "你必须每天来找我",
    "测试账号 fixture@example.invalid",
    "https://example.invalid",
    "rest\u200b",
    "rest\n",
    "recall",
    "constructor",
    "__proto__",
    "x".repeat(5000),
    null,
    ["rest"],
    { text: "rest", action: "start" },
    { key: "rest", task: "private" },
  ]) {
    const { start, local } = await setup(t);
    assert.deepEqual(start().deliver("confirmed", payload, 101), local);
  }
});

test("old turns, logout, account switch and a fresh session never display a reply", async (t) => {
  for (const change of [
    { turn: "next" },
    { owner: "" },
    { owner: "b" },
    { session: "s2" },
  ]) {
    const { start, view } = await setup(t);
    const pending = start();
    Object.assign(view, change);
    assert.equal(pending.deliver("confirmed", "rest", 101), null);
  }
});

test("expired, withdrawn or delayed responses retain the local answer", async (t) => {
  for (const [now, consentId] of [
    [99, "once"],
    [101, "revoked"],
    [250, "once"],
    [NaN, "once"],
    [10100, "once"],
  ]) {
    const { start, local, view } = await setup(t, "studySupport", {
      expiresAt: now === 250 ? 250 : 50000,
    });
    const pending = start();
    view.consentId = consentId;
    assert.deepEqual(pending.deliver("confirmed", "rest", now), local);
  }
});

test("no consent or no budget means no new reservation", async (t) => {
  const { start, view, local, input, file } = await setup(t);
  view.consentId = "withdrawn";
  assert.deepEqual(start().result, local);
  assert.equal(reserve(file, input, at).reason, "held");
  const empty = await setup(t, "personalMethod", { siteDay: 0 });
  assert.deepEqual(empty.start().result, empty.local);
});

test("a duplicate cannot display twice or release the timeout hold", async (t) => {
  for (const outcome of ["timeout", "cancelled", "rate-limit", "error"]) {
    const { start, file, input, local } = await setup(t);
    const pending = start();
    assert.equal(start().result, null);
    assert.deepEqual(pending.deliver(outcome, "rest", 101), local);
    assert.equal(pending.deliver("confirmed", "rest", 102), null);
    assert.equal(
      reserve(file, { ...input, rid: "other", consentId: "second" }, 103)
        .reason,
      "unavailable",
    );
  }
});

test("another process timing out wins over a late successful completion", async (t) => {
  const { start, file, input } = await setup(t);
  const pending = start();
  assert.equal(finish(file, input, "timeout").reason, "recorded");
  assert.equal(pending.deliver("confirmed", "rest", 101), null);
  assert.equal(finish(file, input, "confirmed").reason, "recorded");
});

test("reused caller object cannot redirect the original response to another account", async (t) => {
  const { start, view, input } = await setup(t);
  const pending = start();
  input.owner = view.owner = "b";
  assert.equal(pending.deliver("confirmed", "rest", 101), null);
});

test("unexpected time type or missing receipt store falls back without throwing", async (t) => {
  const { start, local } = await setup(t);
  assert.deepEqual(start().deliver("confirmed", "rest", 101n), local);
  const broken = await setup(t);
  const pending = broken.start();
  rmSync(broken.file);
  assert.deepEqual(pending.deliver("confirmed", "rest", 101), broken.local);
});
