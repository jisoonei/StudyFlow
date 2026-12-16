// C 方案迁移脚本的异常与归属测试：用内存 localStorage 执行真实脚本源码。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(
  path.join(__dirname, "..", "scripts", "migrate-legacy-local-data.js"),
  "utf8",
);

function run(store, { apply = false, account = "甲" } = {}) {
  const code = source
    .replace('const ACCOUNT = "";', `const ACCOUNT = ${JSON.stringify(account)};`)
    .replace("const APPLY = false;", `const APPLY = ${apply};`);
  const memory = new Map(Object.entries(store));
  const localStorage = {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k),
  };
  const logs = [];
  const sink = (...args) => logs.push(args.map(String).join(" "));
  const consoleStub = { log: sink, warn: sink, error: sink, table: () => {} };
  const Event = class { constructor(type) { this.type = type; } };
  new Function("localStorage", "window", "Event", "console", code)(
    localStorage,
    { dispatchEvent: () => {} },
    Event,
    consoleStub,
  );
  return { memory, logs };
}

const reminder = (id, owner) => ({
  id,
  title: "复习",
  time: "09:00",
  days: ["周一"],
  message: "",
  enabled: true,
  link: { kind: "task", taskId: 1, owner },
});

const targetKey = "studyflow:reminders:v2:%E7%94%B2";
const active = { "studyflow:active-account:v1": "甲" };

// 1. 目标键损坏时中止，不写入
{
  const { memory } = run({ ...active, [targetKey]: "{bad json" });
  assert.equal(memory.get(targetKey), "{bad json");
}

// 2. 账号与当前登录不一致时中止
{
  const { memory } = run({ "studyflow:active-account:v1": "乙", [targetKey]: "[]" }, { apply: true });
  assert.equal(memory.get(targetKey), "[]");
}

// 3. 预览模式不写入
{
  const { memory } = run({
    ...active,
    studyneko_reminders: JSON.stringify([reminder("r1", "甲")]),
  });
  assert.equal(memory.has(targetKey), false);
}

// 4. 只迁移归属匹配的提醒，去重、保留旧键、忽略损坏条目
{
  const legacy = [
    reminder("r1", "甲"),
    reminder("r2", "乙"),
    { foo: "bar" },
  ];
  const { memory } = run(
    {
      ...active,
      studyneko_reminders: JSON.stringify(legacy),
      [targetKey]: JSON.stringify([reminder("r1", "甲")]),
    },
    { apply: true },
  );
  const saved = JSON.parse(memory.get(targetKey));
  assert.deepEqual(saved.map((r) => r.id), ["r1"]);
  assert.equal(memory.get("studyneko_reminders"), JSON.stringify(legacy));
}

// 5. 未确认 Mock 归属时不复制
{
  const { memory } = run({
    ...active,
    "studyflow:mock:v2": JSON.stringify({ tasks: [] }),
  }, { apply: true });
  assert.equal(memory.has("studyflow:mock:v2:%E7%94%B2"), false);
}

console.log("PASS migration script: corrupt target abort, account mismatch abort, dry-run, owner filter/dedupe/legacy keep, mock opt-in");
