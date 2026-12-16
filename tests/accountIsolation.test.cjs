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
const {
  claimTimer, releaseTimer, getActiveTimer, restoreTimerIfIdle,
} = require(process.argv[2]);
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

// 9. 故障注入：保存失败后的计时恢复必须遵守全局互斥
setActiveAccount("丙");
assert.equal(claimTimer("focus"), true); // 保存进行中已开始新的专注
let restoredWrites = 0;
const writeOld = () => { restoredWrites += 1; };
assert.equal(restoreTimerIfIdle("task", "丙", () => false, writeOld), false);
assert.equal(restoredWrites, 0, "已有新计时时不得写入旧计时");
assert.equal(getActiveTimer("丙"), "focus", "互斥仍应归新计时");
// 同类新计时存在时同样不得覆盖
assert.equal(restoreTimerIfIdle("task", "丙", () => true, writeOld), false);
assert.equal(restoredWrites, 0);
releaseTimer("focus");
// 账号空闲时才允许恢复并重新占用互斥
assert.equal(restoreTimerIfIdle("task", "丙", () => false, writeOld), true);
assert.equal(restoredWrites, 1);
assert.equal(getActiveTimer("丙"), "task");
releaseTimer("task");
assert.equal(getActiveTimer("丙"), null);
// 其他账号的计时不受影响，也不与其互斥
assert.equal(claimTimer("focus", "丁"), true);
assert.equal(restoreTimerIfIdle("task", "丙", () => false, () => {}), true);
assert.equal(getActiveTimer("丁"), "focus");
assert.equal(getActiveTimer("丙"), "task");
releaseTimer("focus", "丁");
releaseTimer("task", "丙");

// 10. 跨标签切号期间，旧页面请求仍绑定自己的会话 token
setToken("token-A");
memory.set("studyneko_token", "token-B"); // 其他标签页已登录新账号
assert.equal(getToken(), "token-A", "旧页面不得借用新账号 token");
assert.equal(shouldHandleUnauthorized("token-A"), true);
// 旧页面登出不得清除新账号的共享 token
setToken(null);
assert.equal(getToken(), null);
assert.equal(memory.get("studyneko_token"), "token-B");

// 11. 旧页面登出不得删除新账号的共享账号键
setActiveAccount("甲");
memory.set("studyflow:active-account:v1", "乙");
setActiveAccount(null);
assert.equal(getActiveAccount(), null);
assert.equal(memory.get("studyflow:active-account:v1"), "乙");

// 12. 整页重载后重新绑定新标签页身份
delete require.cache[require.resolve(process.argv[2])];
const fresh = require(process.argv[2]);
assert.equal(fresh.getToken(), "token-B");
assert.equal(fresh.getActiveAccount(), "乙");

console.log("PASS account isolation: key scoping, per-account timer mutex/restore, reminders/countdowns isolation, legacy key preserved, cross-tab token/account snapshot");
