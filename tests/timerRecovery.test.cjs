// node tests/timerRecovery.test.cjs <与 accountIsolation.test.cjs 相同的打包入口>
const assert = require("node:assert/strict");
const file = require.resolve(process.argv[2]);
const memory = new Map();
global.window = {
  localStorage: {
    getItem: k => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, v),
    removeItem: k => memory.delete(k),
  },
};
function reopen() {
  delete require.cache[file];
  return require(file);
}
const a = reopen();
a.setActiveAccount("甲");
const focus = { kind: "focus", timer: { mode: "free", description: "", targetSec: null,
  resumedAt: Date.now(), accumulatedSec: 1, clientId: "same-id" } };
const task = { kind: "task", timer: { taskId: 7, resumedAt: null, accumulatedSec: 82 } };
a.storeTimer("甲", focus);
const b = reopen();
assert.equal(b.claimTimer("task"), false);
assert.deepEqual(b.snapshot("甲"), focus);
assert.equal(b.snapshot("乙"), null);
assert.equal(b.snapshot(null), null);
assert.equal(b.elapsedOf(82, null), 82);
assert.equal(b.elapsedOf(82, Date.now() + 30000), 82);
const paused = { kind: "focus", timer: { ...focus.timer, resumedAt: null, accumulatedSec: 75 } };
const clear = b.checkpoint("甲", paused);
assert.equal(b.snapshot("甲"), null);
assert.deepEqual(reopen().snapshot("甲"), paused);
b.storeTimer("甲", task);
clear();
assert.deepEqual(reopen().snapshot("甲"), task);
b.checkpoint("甲", task)();
assert.equal(reopen().snapshot("甲"), null);
for (const value of ["{", "null", '{"kind":"task"}', JSON.stringify({
  ...focus, timer: { ...focus.timer, mode: "invalid" },
}), JSON.stringify({ kind: "task", timer: { ...task.timer, accumulatedSec: -1 } })]) {
  memory.set("studyflow:timer:v1:" + encodeURIComponent("甲"), value);
  assert.equal(b.snapshot("甲"), null);
}
window.localStorage.setItem = () => { throw Error("quota"); };
b.storeTimer("甲", focus);
assert.deepEqual(b.snapshot("甲"), focus);
assert.equal(b.snapshot("乙"), null);
console.log("PASS timer recovery, pause, owner isolation, retry, late reply, invalid data, storage failure");
