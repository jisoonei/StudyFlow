// Offline fixture only. No network, provider, real text, or production database.
const { DatabaseSync } = require("node:sqlite");
const {
  estimate,
  inputMax,
  outputMax,
  dayMax,
  minuteMax,
} = require("./modelBudget.cjs");

const local = (reason) => ({ route: "local", reason });
const minute = 60_000;
const day = 86_400_000;

function open(file) {
  const db = new DatabaseSync(file, { timeout: 10000 });
  db.exec("PRAGMA busy_timeout=10000");
  return db;
}

function initialize(file, syntheticBudget) {
  const db = open(file);
  try {
    db.exec(`
      CREATE TABLE fixture (id INTEGER PRIMARY KEY CHECK (id=1), snapshot TEXT NOT NULL);
      CREATE TABLE receipts (
        owner TEXT NOT NULL, rid TEXT NOT NULL, sample TEXT NOT NULL, consent_id TEXT NOT NULL,
        at INTEGER NOT NULL, state TEXT NOT NULL CHECK (state IN ('pending','unknown','closed')),
        PRIMARY KEY(owner, rid), UNIQUE(owner, consent_id)
      );
    `);
    db.prepare("INSERT INTO fixture VALUES (1,?)").run(
      JSON.stringify(syntheticBudget),
    );
  } finally {
    db.close();
  }
}

// Snapshot is the initial allowance after historical holds. Only new rows count here.
// Use rolling windows and charge the maximum for every row, including closed rows.
function reserve(file, { owner, rid, sample, consentId, request }, now) {
  if (
    ![owner, rid, sample, consentId].every(
      (s) => typeof s === "string" && /^[a-z0-9-]{1,48}$/.test(s),
    ) ||
    !Number.isSafeInteger(now) ||
    now < 0
  )
    return local("invalid");
  let db;
  try {
    db = open(file);
    db.exec("BEGIN IMMEDIATE");
    const prior = db
      .prepare("SELECT sample FROM receipts WHERE owner=? AND rid=?")
      .get(owner, rid);
    if (prior) return local(prior.sample === sample ? "duplicate" : "conflict");
    if (
      db
        .prepare("SELECT 1 FROM receipts WHERE owner=? AND consent_id=?")
        .get(owner, consentId)
    )
      return local("consent-used");
    const b = JSON.parse(
      db.prepare("SELECT snapshot FROM fixture WHERE id=1").get().snapshot,
    );
    // Reject missing/invalid evidence before doing arithmetic on untrusted units.
    if (!estimate(request, b, now).capacity) return local("unavailable");
    const held = db
      .prepare(`
      SELECT count(*) AS total, max(at) AS last,
        count(*) FILTER (WHERE at>?) AS site,
        count(*) FILTER (WHERE owner=? AND at>?) AS daily,
        count(*) FILTER (WHERE owner=? AND at>?) AS recent,
        count(*) FILTER (WHERE owner=? AND state!='closed') AS active
      FROM receipts
    `)
      .get(now - day, owner, now - day, owner, now - minute, owner);
    if (held.last !== null && now < held.last) return local("clock");
    // Cap before subtracting usage, otherwise an oversized snapshot resets the cap.
    b.accountDay = Math.min(dayMax, b.accountDay) - held.daily;
    b.accountMinute = Math.min(minuteMax, b.accountMinute) - held.recent;
    b.siteDay -= held.site;
    b.inFlight = held.active;
    if (b.pool.kind === "shared")
      b.pool.total -= held.total * (inputMax + outputMax);
    else {
      b.pool.input -= held.total * inputMax;
      b.pool.output -= held.total * outputMax;
    }
    if (!estimate(request, b, now).capacity) return local("unavailable");
    db.prepare("INSERT INTO receipts VALUES (?,?,?,?,?,'pending')").run(
      owner,
      rid,
      sample,
      consentId,
      now,
    );
    db.exec("COMMIT");
    return local("held");
  } catch {
    return local("storage-error");
  } finally {
    if (db?.isTransaction) db.exec("ROLLBACK");
    db?.close();
  }
}

// Uncertain outcomes keep both the token hold and the account lock.
// Only simulated authoritative reconciliation can clear the lock.
function finish(file, { owner, rid, sample }, outcome, pendingOnly = false) {
  const db = open(file);
  try {
    const closed = outcome === "confirmed";
    const result = db
      .prepare(`UPDATE receipts SET state=?
      WHERE owner=? AND rid=? AND sample=? AND (state='pending' OR (state='unknown' AND ?=1))`)
      .run(
        closed ? "closed" : "unknown",
        owner,
        rid,
        sample,
        Number(closed && !pendingOnly),
      );
    return local(result.changes === 1 ? "recorded" : "ignored");
  } finally {
    db.close();
  }
}

module.exports = { initialize, reserve, finish };
