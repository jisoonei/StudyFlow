const assert = require("node:assert/strict");
const { estimate } = require("./modelBudget.cjs");
const req = {
  intent: "personalMethod",
  templateInsufficient: true,
  consent: true,
  deidentified: true,
  inputTokens: 1500,
};
const snapshot = {
  authorized: true,
  regionApproved: true,
  privacyApproved: true,
  qualityApproved: true,
  singleProvider: true,
  zeroCostHardStop: true,
  verifiedCounters: true,
  reservationsIncluded: true,
  expiresAt: 101,
  accountDay: 5,
  accountMinute: 3,
  siteDay: 20,
  inFlight: 0,
  pool: { kind: "shared", total: 5400 },
};
function check(capacity, b = {}, r = {}) {
  const result = estimate({ ...req, ...r }, { ...snapshot, ...b }, 100);
  assert.equal(result.route, "local");
  assert.equal(result.capacity, capacity);
}
assert.equal(estimate(req).capacity, 0);
check(3);
check(3, {}, { intent: "studySupport" });
for (const key of Object.keys(snapshot)) check(0, { [key]: undefined });
for (const key of Object.keys(req)) check(0, {}, { [key]: undefined });
for (const intent of [
  "tasks",
  "task",
  "reminder",
  "focus",
  "pick",
  "recap",
  "week",
  "plan",
  "clarify",
  "retry",
  "encourage",
  "method",
  "homework",
  "tool",
  "file",
  "unknown",
])
  check(0, {}, { intent });
for (const bad of [0, 1501, NaN, 1.5, "1", -1])
  check(0, {}, { inputTokens: bad });
for (const bad of [NaN, Infinity, 0, 1.5, "1", -1, Number.MAX_SAFE_INTEGER + 1])
  for (const key of ["siteDay", "accountDay", "accountMinute"])
    check(0, { [key]: bad });
check(0, { expiresAt: 100 });
check(0, { inFlight: 1 });
check(0, { zeroCostHardStop: "true" });
check(1, { siteDay: 1 });
check(1, { accountMinute: 1 });
check(2, { accountDay: 2 });
check(0, { pool: { kind: "shared", total: 1799 } });
check(1, { pool: { kind: "shared", total: 1800 } });
check(0, { pool: { kind: "shared", total: 5400, input: 10000 } });
check(2, { pool: { kind: "split", input: 3000, output: 1000 } });
check(1, { pool: { kind: "split", input: 9999, output: 599 } });
check(0, { pool: { kind: "split", input: 9999, output: 299 } });
check(0, { pool: { kind: "split", input: 9999, output: 900, total: 9999 } });
console.log(
  "PASS local-only model budget, consent, unknowns, caps, expiry and pool accounting",
);
