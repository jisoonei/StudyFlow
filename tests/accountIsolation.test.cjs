// 本机存储账号隔离专项：计时互斥、提醒、提醒设置、考试倒计时。
// 用法：node tests/accountIsolation.test.cjs <打包后的模块>
const assert = require("node:assert/strict");

const memory = new Map();
const storage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => { memory.set(k, String(v)); },
  removeItem: (k) => { memory.delete(k); },
  clear: () => memory.clear(),
  key: (i) => [...memory.keys()][i] ?? null,
  get length() { return memory.size; },
};
global.localStorage = storage;
global.window = {
  localStorage: storage,
  dispatchEvent: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  location: { hostname: "localhost", search: "" },
};
global.Event = class { constructor(type) { this.type = type; } };

const {
  setActiveAccount, getActiveAccount, accountScopedKey,
} = require(process.argv[2]);
const { claimTimer, releaseTimer, getActiveTimer } = require(process.argv[2]);
const {
  loadReminders, saveReminders, remindersStorageKey,
} = require(process.argv[2]);
const { loadCountdowns, saveCountdowns } = require(process.argv[2]);
const {
  getToken, setToken, shouldHandleUnauthorized,
} = require(process.argv[2]);

const reminder = (id) => ({
  id, title: "复习", time: "09:00", days: ["周一"], message: "", enabled: true,
});

// 1. 账号级键
setActiveAccount("甲");
assert.equal(getActiveAccount(), "甲");
assert.equal(accountScopedKey("base"), `base:${encodeURIComponent("甲")}`);

// 2. 计时互斥按账号独立，同账号重登保留占用
assert.equal(getActiveTimer(), null);
assert.equal(claimTimer("task"), true);
assert.equal(getActiveTimer(), "task");
assert.equal(claimTimer("focus"), false);
setActiveAccount("乙");
assert.equal(getActiveTimer(), null);
assert.equal(claimTimer("focus"), true);
releaseTimer("focus");
assert.equal(getActiveTimer(), null);
setActiveAccount("甲");
assert.equal(getActiveTimer(), "task");
releaseTimer("task");
assert.equal(getActiveTimer(), null);

// 3. 提醒按账号隔离，互不可见
setActiveAccount("甲");
saveReminders([reminder("a1")]);
assert.deepEqual(loadReminders().map((r) => r.id), ["a1"]);
setActiveAccount("乙");
assert.deepEqual(loadReminders(), []);
saveReminders([reminder("b1")]);
assert.deepEqual(loadReminders().map((r) => r.id), ["b1"]);
setActiveAccount("甲");
assert.deepEqual(loadReminders().map((r) => r.id), ["a1"]);
assert.notEqual(remindersStorageKey(), null);

// 4. 旧共享键保留原样，不被读取也不被覆盖
memory.set("studyneko_reminders", JSON.stringify([reminder("legacy")]));
setActiveAccount("丁");
assert.deepEqual(loadReminders(), []);
assert.deepEqual(
  JSON.parse(memory.get("studyneko_reminders")).map((r) => r.id),
  ["legacy"],
);

// 5. 考试倒计时按账号隔离
setActiveAccount("甲");
saveCountdowns([{ id: "e1", name: "期末考试", date: "2027-01-01" }]);
assert.equal(loadCountdowns().length, 1);
setActiveAccount("乙");
assert.equal(loadCountdowns().length, 0);

// 6. 旧 401 不得登出新账号
setToken("token-A");
assert.equal(shouldHandleUnauthorized("token-A"), true);
setToken("token-B");
assert.equal(shouldHandleUnauthorized("token-A"), false);
assert.equal(shouldHandleUnauthorized("token-B"), true);
assert.equal(shouldHandleUnauthorized(null), false);
assert.equal(getToken(), "token-B");

// 7. 计时占用可按指定账号读写，不受当前账号影响
setActiveAccount("甲");
assert.equal(claimTimer("task", "乙"), true);
assert.equal(getActiveTimer("乙"), "task");
assert.equal(getActiveTimer("甲"), null);
releaseTimer("task", "乙");
assert.equal(getActiveTimer("乙"), null);

// 8. 退出登录后不读取任何账号数据
setActiveAccount(null);
assert.deepEqual(loadReminders(), []);
assert.equal(loadCountdowns().length, 0);
assert.equal(accountScopedKey("base"), null);

console.log("PASS account isolation: key scoping, per-account timer mutex/restore, reminders/countdowns isolation, legacy key preserved");
