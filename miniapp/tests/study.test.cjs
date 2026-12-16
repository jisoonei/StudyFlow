const assert = require('node:assert/strict')
const { summarize, studyTime } = process.argv[2] ? require(process.argv[2]) : require('./load-typescript.cjs')('../src/lib/study.ts')
const now = Date.parse('2026-12-13T21:00:00+08:00')
const day = 86400000
const event = (id, duration, timestamp = now) => ({ id, duration, timestamp })
const rows = [
  { ...event(1, 40), taskId: 8, subjectId: 3 },
  event(2, 15),
  event(3, 20, now - day),
  { ...event(4, 10), deletedAt: now },
  event(5, 90, now + 1),
  event(6, -2),
  event(7, 0),
  event(8, 8, NaN)
]
const report = summarize(rows, now)
assert.deepEqual([report.today, report.week, report.seven, report.streak], [55, 75, 75, 2])
assert.deepEqual(
  report.days.map((d) => d.minutes),
  [0, 0, 0, 0, 0, 20, 55]
)
assert.deepEqual(report.subjects, [
  [3, 40],
  [null, 35]
])
rows[0].duration = 35
assert.equal(summarize(rows, now).today, 50)
const midnight = Date.parse('2026-12-14T00:00:00+08:00')
assert.equal(studyTime(midnight - 1), '2026/12/13 23:59')
const monday = summarize([...rows, event(9, 6, midnight), event(10, 11, midnight - 7 * day)], midnight)
// Event 5 becomes valid when its timestamp is reached.
assert.deepEqual([monday.today, monday.week, monday.seven, monday.streak], [6, 6, 166, 3])
assert.equal(monday.total, 177)
assert.equal(summarize([], now).streak, 0)
assert.equal(summarize([{ ...event(11, 5, now), occurredAt: now - day }], now).today, 0)
console.log('PASS study events', process.env.TZ)
