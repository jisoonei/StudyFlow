// Offline worksheet only. No credentials, provider SDK, network or runtime imports.
// Counters are remaining units AFTER all unresolved reservations.
const local = (reason) => ({ route: "local", capacity: 0, reason });
const units = (n) => Number.isSafeInteger(n) && n >= 0;
const inputMax = 1500,
  outputMax = 300,
  dayMax = 5,
  minuteMax = 3;
function estimate(request, budget, now = Date.now()) {
  if (
    !["personalMethod", "studySupport"].includes(request?.intent) ||
    request.templateInsufficient !== true ||
    request.consent !== true ||
    request.deidentified !== true
  )
    return local("local-only");
  if (
    !budget ||
    ![
      "authorized",
      "regionApproved",
      "privacyApproved",
      "qualityApproved",
      "singleProvider",
      "zeroCostHardStop",
      "verifiedCounters",
      "reservationsIncluded",
    ].every((key) => budget[key] === true)
  )
    return local("missing-evidence");
  const { expiresAt, accountDay, accountMinute, siteDay, inFlight, pool } =
    budget;
  if (
    ![
      now,
      expiresAt,
      accountDay,
      accountMinute,
      siteDay,
      inFlight,
      request.inputTokens,
    ].every(units) ||
    now >= expiresAt ||
    inFlight !== 0 ||
    request.inputTokens < 1 ||
    request.inputTokens > inputMax
  )
    return local("unavailable");
  let allowance;
  if (
    pool?.kind === "shared" &&
    units(pool.total) &&
    !("input" in pool || "output" in pool)
  )
    allowance = Math.floor(pool.total / (inputMax + outputMax));
  else if (
    pool?.kind === "split" &&
    units(pool.input) &&
    units(pool.output) &&
    !("total" in pool)
  )
    allowance = Math.min(
      Math.floor(pool.input / inputMax),
      Math.floor(pool.output / outputMax),
    );
  else return local("unknown-pool");
  const capacity = Math.min(
    dayMax,
    accountDay,
    minuteMax,
    accountMinute,
    siteDay,
    allowance,
  );
  // Capacity is a hypothetical upper bound in this minute, never permission to send.
  return {
    route: "local",
    capacity,
    reason: capacity ? "simulation-only" : "exhausted",
  };
}
module.exports = { estimate, inputMax, outputMax, dayMax, minuteMax };
