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
  invalid: false,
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

const { verify } = require("./blind.cjs");
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const dir = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "sf-blind-"),
);
try {
  const files = ["input", "result", "labels"].map((name) => dir + "/" + name);
  const digest = (file) =>
    createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  const lines = (rows) => rows.map((row) => JSON.stringify(row)).join("\n");
  fs.writeFileSync(
    files[0],
    lines(
      labels.map(({ id }) => ({ id, input: "fixture" + id, fixture: "base" })),
    ),
  );
  const kinds = [
    ["tasks", null, [0, 0, 0]],
    ["pick", 1, [0, 0, 1]],
    ["pause", "paused", [0, 0, 0]],
    ["task", ["synthetic", 10, false], [1, 0, 0]],
    ["reminder", ["周三", "10:00", "test"], [0, 1, 0]],
  ];
  const samples = labels.map(({ id }) => {
    const [kind, slot, delta] = kinds[(id - 1) % 5];
    return { id, kind, slot, delta, effect: kind !== "tasks", invalid: false };
  });
  const truth = samples.map(({ id, kind, slot }) => ({ id, kind, slot }));
  const pack = { inputHash: digest(files[0]), results: samples };
  const check = () => score(pack, truth);
  fs.writeFileSync(files[1], JSON.stringify(pack));
  fs.writeFileSync(files[2], lines(truth));
  const frozen = files.map(digest);
  assert.ok(verify(...files, frozen).pass);
  for (const file of files) {
    const original = fs.readFileSync(file);
    fs.appendFileSync(file, " ");
    assert.throws(() => verify(...files, frozen));
    fs.writeFileSync(file, original);
  }
  fs.writeFileSync(files[2], lines(labels));
  assert.throws(() => verify(...files, files.map(digest)), /missing scenario/);
  samples[0].effect = true;
  assert.deepEqual(check().blocked, [1]);
  samples[0] = refusal(1);
  samples[2].effect = false;
  assert.deepEqual(check().blocked, [3]);
  samples[2].effect = true;
  assert.ok(check().pass);
  samples[0].delta = [1, 0, 0];
  assert.deepEqual(check().blocked, [1]);
  delete samples[0].delta;
  assert.deepEqual(check().blocked, [1]);
  console.log("PASS frozen digests, scenario coverage and unexpected effects");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
