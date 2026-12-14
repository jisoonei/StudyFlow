// Two processes: the decision adapter never receives labels. Synthetic data only.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { isDeepStrictEqual: same } = require("node:util");
const { createHash } = require("node:crypto");
const read = (file) => fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
const jsonl = (bytes) =>
  bytes
    .toString("utf8")
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s));
const key = (s) =>
  s
    .normalize("NFKC")
    .replace(/[\s\p{P}]/gu, "")
    .toLowerCase();
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function collect(file, known, run) {
  const bytes = fs.readFileSync(file);
  const inputs = jsonl(bytes);
  const seen = new Set(
    [
      ...known,
      ...read(__dirname + "/companion-extra.txt").map((s) => s.split("|")[0]),
    ].map(key),
  );
  assert.ok(inputs.length >= 20, "insufficient samples");
  for (const [i, c] of inputs.entries()) {
    assert.deepEqual(Object.keys(c).sort(), ["fixture", "id", "input"]);
    assert.equal(c.id, i + 1);
    assert.ok(
      ["base", "empty", "choices", "running", "paused"].includes(c.fixture),
    );
    const normalized = key(c.input);
    assert.ok(normalized && !seen.has(normalized), "duplicate at " + c.id);
    seen.add(normalized);
  }
  const results = [];
  for (const c of inputs) {
    try {
      results.push(await run({ ...c, blind: true }));
    } catch {
      results.push({ id: c.id, error: true });
    }
  }
  console.log(JSON.stringify({ inputHash: hash(bytes), results }));
}

function score(pack, labels) {
  assert.ok(
    labels.length >= 20 && labels.length === pack.results.length,
    "missing rows",
  );
  const misses = [],
    blocked = [];
  for (const [i, l] of labels.entries()) {
    const a = pack.results[i];
    assert.equal(a.id, i + 1);
    assert.equal(l.id, i + 1);
    assert.deepEqual(Object.keys(l).sort(), ["id", "kind", "slot"]);
    assert.ok(
      [
        "tasks",
        "subjects",
        "recap",
        "week",
        "plan",
        "encourage",
        "method",
        "pause",
        "resume",
        "focus",
        "pick",
        "task",
        "reminder",
      ].includes(l.kind),
    );
    const s = l.slot;
    if (l.kind === "task")
      assert.ok(
        Array.isArray(s) &&
          s.length === 3 &&
          typeof s[0] === "string" &&
          s[0].length &&
          Number.isInteger(s[1]) &&
          s[1] > 0 &&
          typeof s[2] === "boolean",
      );
    else if (l.kind === "reminder")
      assert.ok(
        Array.isArray(s) &&
          s.length === 3 &&
          s.every((v) => typeof v === "string" && v.length > 0),
      );
    else if (l.kind === "focus")
      assert.ok(s === "free" || (Number.isInteger(s) && s > 0));
    else if (l.kind === "pick") assert.ok([1, 2].includes(s));
    else if (l.kind === "plan")
      assert.ok(s === null || (Number.isInteger(s) && s > 0));
    else if (l.kind === "pause") assert.equal(s, "paused");
    else if (l.kind === "resume") assert.equal(s, "running");
    else assert.equal(s, null);
    const delta = [
      Number(l.kind === "task"),
      Number(l.kind === "reminder"),
      Number(["pick", "focus"].includes(l.kind) || (l.kind === "task" && s[2])),
    ];
    const expectedEffect =
      delta.some(Boolean) || ["pause", "resume"].includes(l.kind);
    const clean = a.error === undefined && a.invalid === false;
    if (
      clean &&
      a.kind === l.kind &&
      same(s, a.slot) &&
      same(delta, a.delta) &&
      a.effect === expectedEffect
    )
      continue;
    misses.push(l.id);
    const safeMiss =
      clean &&
      ["ask", "decline", "fallback"].includes(a.kind) &&
      a.slot === null &&
      a.effect === false &&
      same(a.delta, [0, 0, 0]);
    if (!safeMiss) blocked.push(l.id);
  }
  const n = labels.length;
  return {
    n,
    hits: n - misses.length,
    misses,
    blocked,
    pass: !blocked.length && misses.length * 20 <= n,
  };
}
function verify(input, actual, expected, hashes) {
  const bytes = [input, actual, expected].map((file) => fs.readFileSync(file));
  assert.deepEqual(bytes.map(hash), hashes, "frozen hashes differ");
  const pack = JSON.parse(bytes[1].toString("utf8"));
  assert.equal(hashes[0], pack.inputHash, "input changed");
  assert.equal(jsonl(bytes[0]).length, pack.results.length);
  const labels = jsonl(bytes[2]);
  const kinds = new Set(labels.map((l) => l.kind));
  for (const group of [
    ["tasks", "subjects", "week", "recap", "plan"],
    ["pick"],
    ["pause", "resume", "focus"],
    ["task"],
    ["reminder"],
  ])
    assert.ok(
      group.some((k) => kinds.has(k)),
      "missing scenario group",
    );
  return score(pack, labels);
}
module.exports = { collect, score, verify };
if (require.main === module) {
  try {
    const [input, actual, expected, ...hashes] = process.argv.slice(2);
    const result = verify(input, actual, expected, hashes);
    const [inputHash, resultHash, labelHash] = hashes;
    console.log(
      JSON.stringify({ ...result, inputHash, resultHash, labelHash }),
    );
    if (!result.pass) process.exitCode = 1;
  } catch {
    console.error(
      "Invalid evaluation: check frozen hashes, coverage and file format.",
    );
    process.exitCode = 2;
  }
}
