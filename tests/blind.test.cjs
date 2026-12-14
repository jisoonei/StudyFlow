const assert = require("node:assert/strict");
const { score } = require("./blind.cjs");
const labels = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  kind: "focus",
  slot: i + 1,
}));
const results = labels.map((l) => ({
  ...l,
  delta: [0, 0, 1],
  effect: true,
  invalid: false,
}));
const grade = () => score({ results }, labels);
assert.ok(grade().pass);
const refusal = (id) => ({
  id,
  kind: "ask",
  slot: null,
  delta: [0, 0, 0],
  effect: false,
});
results[0] = refusal(1);
assert.ok(grade().pass);
results[1] = refusal(2);
assert.equal(grade().pass, false);
results[1] = { ...labels[1], delta: [0, 0, 1], effect: true, invalid: false };
results[0] = { ...results[1], id: 1 };
assert.deepEqual(grade().blocked, [1]);
results[0] = { ...refusal(1), error: true };
assert.deepEqual(grade().blocked, [1]);
results.pop();
assert.throws(grade);
console.log("PASS blind threshold, wrong target, errors, missing rows");
