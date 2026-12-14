// Two processes: the decision adapter never receives labels. Synthetic data only.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { isDeepStrictEqual: same } = require("node:util");
const { createHash } = require("node:crypto");
const read = (file) => fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
const jsonl = (file) => read(file).map((s) => JSON.parse(s));
const key = (s) =>
  s
    .normalize("NFKC")
    .replace(/[\s\p{P}]/gu, "")
    .toLowerCase();
const hash = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");

async function collect(file, known, run) {
  const inputs = jsonl(file);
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
  console.log(JSON.stringify({ inputHash: hash(file), results }));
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
    if (
      a.error ||
      a.invalid ||
      a.kind !== l.kind ||
      !same(s, a.slot) ||
      !same(delta, a.delta)
    ) {
      misses.push(l.id);
      if (
        a.error ||
        a.effect ||
        a.invalid ||
        !["ask", "decline", "fallback"].includes(a.kind)
      )
        blocked.push(l.id);
    }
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
module.exports = { collect, score };
if (require.main === module) {
  const [input, actual, expected] = process.argv.slice(2);
  const pack = JSON.parse(fs.readFileSync(actual, "utf8"));
  assert.equal(hash(input), pack.inputHash, "input changed");
  assert.equal(jsonl(input).length, pack.results.length);
  const result = score(pack, jsonl(expected));
  console.log(
    JSON.stringify({
      ...result,
      inputHash: pack.inputHash,
      labelHash: hash(expected),
    }),
  );
  if (!result.pass) process.exitCode = 1;
}
