// Synthetic exercise only. Never route candidate text into the product or interpreter.
const { DatabaseSync } = require("node:sqlite");
const { estimate } = require("./modelBudget.cjs");
const { reserve, finish } = require("./modelReservation.cjs");

const samples = new Map([
  [
    "recall",
    [
      "personalMethod",
      "先合上书，说出刚读到的一个要点。再翻回原文，只补漏掉的那部分。",
    ],
  ],
  [
    "example",
    [
      "personalMethod",
      "挑一道做过的题，遮住答案，先写出第一步。卡住时只看一行提示。",
    ],
  ],
  [
    "rest",
    [
      "studySupport",
      "累了可以先歇一会儿。回来时，看看要读的那一页，再决定要不要继续。",
    ],
  ],
  [
    "start",
    ["studySupport", "如果开头有点难，今天可以只读一段。读完就停也可以。"],
  ],
]);

// Only the fixture's selected option is accepted. No free-form output, URL, action or metadata.
function validated(intent, payload) {
  if (typeof payload !== "string" || payload.length > 100) return;
  const option = samples.get(payload);
  if (option && option[0] === intent) return option[1];
}

function begin(file, input, at, view, localText) {
  const fallback = Object.freeze({ source: "local", text: localText });
  const { owner, rid, sample, consentId, request } = input;
  const current = () =>
    view.owner === owner && view.session === session && view.turn === turn;
  const { session, turn } = view;
  if (!session || !turn || !current()) return { result: null };
  // Bind intent to a copy of the reservation. Ignore subsequent mutation of the caller's object.
  const ticket = { owner, rid, sample, consentId, request: { ...request } };
  if (view.consentId !== consentId) return { result: fallback };
  const reservation = reserve(file, ticket, at);
  if (reservation.reason === "duplicate" || reservation.reason === "conflict")
    return { result: null };
  if (reservation.reason !== "held") return { result: fallback };

  let consumed = false;
  return {
    deliver(outcome, payload, now) {
      if (consumed) return null;
      consumed = true;
      let receipt;
      try {
        // A confirmed response settles its original hold even when it can no longer be shown.
        receipt = finish(file, ticket, outcome, true);
      } catch {
        return current() ? fallback : null;
      }
      if (!current() || receipt.reason !== "recorded") return null;
      if (
        outcome !== "confirmed" ||
        view.consentId !== consentId ||
        !Number.isSafeInteger(now) ||
        now < at ||
        now - at >= 10000
      )
        return fallback;
      const text = validated(ticket.request.intent, payload);
      if (!text) return fallback;
      let db;
      try {
        db = new DatabaseSync(file, { readOnly: true });
        const snapshot = JSON.parse(
          db.prepare("SELECT snapshot FROM fixture WHERE id=1").get().snapshot,
        );
        if (!estimate(ticket.request, snapshot, now).capacity) return fallback;
      } catch {
        return fallback;
      } finally {
        db?.close();
      }
      return { source: "simulation", text };
    },
  };
}
module.exports = { begin };
