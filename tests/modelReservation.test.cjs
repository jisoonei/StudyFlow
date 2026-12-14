const { initialize, reserve, finish } = require("./modelReservation.cjs");
const assert = require("node:assert/strict");
const { fork } = require("node:child_process");
const { once } = require("node:events");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");

if (process.argv[2] === "race") {
  process.once("message", ({ file, input }) => {
    process.send(reserve(file, input, 100), () => process.disconnect());
  });
  process.send("ready");
} else {
  const test = require("node:test");
  const day = 86400000;
  const request = {
    intent: "studySupport",
    templateInsufficient: true,
    consent: true,
    deidentified: true,
    inputTokens: 1500,
  };
  const row = (rid, owner = "a") => ({
    owner,
    rid,
    consentId: rid,
    sample: "sample-a",
    request,
  });
  function fixture(t, options = {}) {
    const dir = mkdtempSync(join(tmpdir(), "sf-model-"));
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
      expiresAt: day * 3,
      inFlight: 0,
      accountDay: 99,
      accountMinute: 99,
      siteDay: 10,
      pool: { kind: "shared", total: 18000 },
      ...options,
    });
    return file;
  }
  function check(file, input, now, reason) {
    assert.deepEqual(reserve(file, input, now), { route: "local", reason });
  }
  function count(file) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return db.prepare("SELECT count(*) AS n FROM receipts").get().n;
    } finally {
      db.close();
    }
  }

  async function race(t, file, inputs) {
    const children = inputs.map(() =>
      fork(__filename, ["race"], { timeout: 20000 }),
    );
    t.after(() =>
      children.forEach((c) => {
        if (c.exitCode === null) c.kill();
      }),
    );
    const exits = children.map((c) => once(c, "exit"));
    const ready = await Promise.all(children.map((c) => once(c, "message")));
    assert(ready.every(([value]) => value === "ready"));
    const replies = children.map((c) => once(c, "message"));
    children.forEach((c, i) => c.send({ file, input: inputs[i] }));
    const results = (await Promise.all(replies)).map(([value]) => value);
    for (const [code] of await Promise.all(exits)) assert.equal(code, 0);
    assert(results.every((r) => r.route === "local"));
    assert.equal(count(file), 1);
    return results.map((r) => r.reason).sort();
  }

  for (const mode of ["same-key", "same-owner", "shared-pool", "site-limit"]) {
    test("eight processes: " + mode, { timeout: 30000 }, async (t) => {
      const file = fixture(
        t,
        mode === "site-limit"
          ? { siteDay: 1 }
          : mode === "shared-pool"
            ? { pool: { kind: "shared", total: 1800 } }
            : {},
      );
      const same = mode === "same-key";
      const inputs = Array.from({ length: 8 }, (_, i) =>
        mode === "same-owner" ? row("r" + i) : row("one", same ? "a" : "a" + i),
      );
      const results = await race(t, file, inputs);
      assert.deepEqual(
        results,
        ["held", ...Array(7).fill(same ? "duplicate" : "unavailable")].sort(),
      );
    });
  }

  test("timeout, crash, cancellation and late reconciliation preserve holds", (t) => {
    for (const outcome of ["timeout", "cancelled", "rate-limit", "crash"]) {
      const file = fixture(t, { pool: { kind: "shared", total: 3600 } });
      const a = row("x");
      check(file, a, 1, "held");
      if (outcome !== "crash") finish(file, a, outcome);
      check(file, a, day + 1, "duplicate");
      check(file, { ...a, sample: "other" }, day + 1, "conflict");
      assert.equal(finish(file, row("x", "b"), "confirmed").reason, "ignored");
      check(file, row("y"), day + 2, "unavailable");
      assert.equal(finish(file, a, "confirmed").reason, "recorded");
      assert.equal(finish(file, a, "confirmed").reason, "ignored");
      check(file, row("y"), day + 3, "held");
      check(file, row("x", "b"), day + 4, "unavailable");
      assert.equal(count(file), 2);
    }
  });

  test("rolling caps, backwards clock and expiry", (t) => {
    const file = fixture(t);
    for (const [i, at] of [100, 101, 102, 60100, 60101].entries()) {
      if (i === 3) check(file, row("early"), 60099, "unavailable");
      const r = row("r" + i);
      check(file, r, at, "held");
      finish(file, r, "confirmed");
    }
    check(file, row("skew"), 9, "clock");
    check(file, row("six"), day + 99, "unavailable");
    check(file, row("six"), day + 100, "held");
    check(file, row("expired", "b"), day * 3, "unavailable");
    assert.equal(count(file), 6);
  });

  test("split pool, eligibility and cross-account scope", (t) => {
    for (const pool of [
      { kind: "split", input: 4500, output: 599 },
      { kind: "split", input: 2999, output: 900 },
    ]) {
      const file = fixture(t, { pool });
      for (const bad of [
        { consent: false },
        { intent: "task" },
        { deidentified: false },
      ])
        check(
          file,
          { ...row("a"), request: { ...request, ...bad } },
          10,
          "unavailable",
        );
      assert.equal(count(file), 0);
      check(file, row("a"), 11, "held");
      check(file, row("a", "b"), 12, "unavailable");
    }
    const file = fixture(t);
    check(file, row("a"), 1, "held");
    check(file, row("a", "b"), 2, "held");
  });

  test("one consent cannot fund a new request, late reply cannot release another lock", (t) => {
    const file = fixture(t);
    const first = row("one");
    const second = row("two");
    check(file, first, 1, "held");
    finish(file, first, "timeout");
    assert.equal(
      finish(file, { ...first, sample: "wrong" }, "confirmed").reason,
      "ignored",
    );
    check(file, second, 2, "unavailable");
    finish(file, first, "confirmed");
    check(file, { ...second, consentId: first.consentId }, 3, "consent-used");
    check(file, second, 4, "held");
    assert.equal(finish(file, first, "confirmed").reason, "ignored");
    check(file, row("three"), 5, "unavailable");
    assert.equal(count(file), 2);
  });

  test("unavailable ledger and unverifiable evidence always stay local", (t) => {
    const file = fixture(t, { zeroCostHardStop: false });
    check(file, row("none"), 10, "unavailable");
    check(file, { ...row("missing"), consentId: "" }, 10, "invalid");
    assert.equal(count(file), 0);
    check(join(file, "invalid"), row("bad"), 10, "storage-error");
  });
}
