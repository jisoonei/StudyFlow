const assert = require("node:assert/strict");
const { buildDashboardAnalytics } = require(process.argv[2]);
const now = Date.parse("2026-12-07T04:00:00Z"); // Monday, noon China time
const e = (id, ts, duration, extra = {}) => ({
	id,
	timestamp: Date.parse(ts),
	duration,
	...extra,
});
const rows = [
	e(1, "2026-12-06T16:00:00Z", 30, { subjectId: 1 }),
	e(2, "2026-12-07T01:00:00Z", 60, { taskId: 3 }),
	e(3, "2026-12-06T15:59:59Z", 45, { subjectId: 1 }),
	e(4, "2026-11-01T10:00:00Z", 25),
	e(5, "2026-12-07T02:00:00Z", 100, { deletedAt: now }),
	e(6, "2026-12-07T05:00:00Z", 999),
	e(7, "2026-12-07T00:00:00Z", 20, { subjectId: 99 }),
	e(8, "2026-12-07T00:01:00Z", 10),
];
const tasks = [
	{
		id: 3,
		status: "done",
		createdAt: now - 86400000,
		completedAt: now - 1000,
		actualMinutes: 60,
	},
	{ id: 4, status: "todo", createdAt: now - 86400000 },
	{
		id: 5,
		status: "done",
		createdAt: now - 86400000,
		completedAt: Date.parse("2026-12-06T10:00:00Z"),
	},
];
const a = buildDashboardAnalytics(
	rows,
	tasks,
	[{ id: 1, name: "数学", color: "#A78BDC" }],
	now,
);
assert.equal(a.today, "2026-12-07");
assert.equal(a.weekStart, a.today);
assert.equal(a.todayMinutes, 120);
assert.equal(a.weekMinutes, 120);
assert.equal(
	a.trend.reduce((n, d) => n + d.minutes, 0),
	165,
);
assert.equal(a.streak, 2);
assert.equal(
	a.subjects.reduce((n, d) => n + d.minutes, 0),
	120,
);
assert.equal(
	a.periods.reduce((n, d) => n + d.minutes, 0),
	120,
);
assert.equal(a.subjects.find((x) => x.key === "task-unclassified").minutes, 60);
assert.equal(a.subjects.find((x) => x.key === "missing-subject").minutes, 20);
assert.equal(a.subjects.find((x) => x.key === "free").minutes, 10);
assert.equal(a.plan.progress, 0.5);
assert.equal(a.plan.total, 2);
assert.deepEqual(a.months, ["2026-12", "2026-11"]);
assert.equal(a.calendar("2026-12").offset, 1);
assert.equal(a.calendar("2026-12").activeDays, 2);
assert.equal(a.calendar("2026-12").cells[7].future, true);
assert.equal(a.calendar("2026-12").cells[7].level, null);
assert.equal(a.calendar("2026-11").totalMinutes, 25);
assert.throws(() => a.calendar("2026-10"), RangeError);
const empty = buildDashboardAnalytics([], [], [], now);
assert.equal(empty.plan.progress, null);
assert.equal(empty.calendar("2026-12").activeDayAverage, null);
assert.equal(empty.streak, 0);
assert.deepEqual(empty.months, ["2026-12"]);
const feb = buildDashboardAnalytics(
	[e(10, "2024-12-30T08:00:00Z", 10)],
	[],
	[],
	Date.parse("2025-02-01T01:00:00Z"),
);
assert.deepEqual(feb.months, ["2025-02", "2025-01", "2024-12"]);
assert.equal(feb.calendar("2025-02").cells.length, 28);
assert.equal(feb.calendar("2024-12").totalMinutes, 10);
const leap = buildDashboardAnalytics(
	[],
	[],
	[],
	Date.parse("2024-02-29T01:00:00Z"),
);
assert.equal(leap.calendar("2024-02").cells.length, 29);
console.log(
	"PASS: Shanghai midnight, calendar week vs rolling trend, single event source, deleted/future exclusion, category totals, time buckets, plan progress, month bounds, empty state, year boundary, leap year.",
);
const pastStreak = buildDashboardAnalytics(
	Array.from({ length: 7 }, (_, i) =>
		e(100 + i, `2026-11-${String(i + 1).padStart(2, "0")}T05:00:00Z`, 10),
	),
	[],
	[],
	now,
);
assert.equal(pastStreak.streak, 0);
assert.equal(pastStreak.milestones[0].current, 7);
console.log(
	"PASS: prior seven-day achievement remains achieved after a break (computed from existing history).",
);
const buckets = buildDashboardAnalytics(
	[0, 6, 12, 18].map((h, id) => ({
		id,
		timestamp: Date.parse("2026-12-07T00:00:00+08:00") + h * 3600000,
		duration: id + 1,
	})),
	[],
	[],
	Date.parse("2026-12-07T23:00:00+08:00"),
);
assert.deepEqual(
	buckets.periods.map((p) => p.count),
	[1, 1, 1, 1],
);
assert.deepEqual(
	buckets.periods.map((p) => p.minutes),
	[2, 3, 4, 1],
);
assert.equal(
	buildDashboardAnalytics(
		[{ id: 1, timestamp: 0, occurredAt: now, duration: 2 }],
		[],
		[],
		now,
	).todayMinutes,
	2,
);
assert.equal(
	buildDashboardAnalytics(
		[{ id: 1, timestamp: now, duration: 0 }],
		[],
		[],
		now,
	).calendar("2026-12").activeDays,
	0,
);
console.log("PASS: period counts, occurrence priority and invalid duration");
