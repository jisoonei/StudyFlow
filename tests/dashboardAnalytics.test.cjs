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
// The summary no longer supplies a pie chart. Check legacy IDs do not
// accidentally join an unrelated collection with the same numeric ID.
// Per-item aggregation and drill-down are exercised in focusRange.test.cjs.
assert.deepEqual(a.subjects.map(x => [x.key,x.minutes]), [["unclassified",70],["subject:1",30],["subject:-1",20]]);
const tagged = buildDashboardAnalytics(rows.map(e=>({...e,collectionId:e.id===2?3:e.id===7?5:null})),
  tasks,[{id:1,name:"数学",color:"#A78BDC"}],now);
assert.deepEqual(tagged.subjects.map(x=>[x.key,x.minutes]),a.subjects.map(x=>[x.key,x.minutes]));
assert.equal(tagged.weekMinutes,a.weekMinutes);
assert.equal(tagged.calendar("2026-12").totalMinutes,a.calendar("2026-12").totalMinutes);
assert.equal(a.plan.progress, 0.5);
assert.equal(a.plan.total, 2);
assert.deepEqual(a.months, ["2026-12", "2026-11", "2026-10"]);
assert.equal(a.calendar("2026-12").offset, 1);
assert.equal(a.calendar("2026-12").activeDays, 2);
assert.equal(a.calendar("2026-12").cells[7].future, true);
assert.equal(a.calendar("2026-12").cells[7].level, null);
assert.equal(a.calendar("2026-11").totalMinutes, 25);
assert.equal(a.calendar("2026-10").totalMinutes,0);
assert.throws(() => a.calendar("2026-09"), RangeError);
const empty = buildDashboardAnalytics([], [], [], now);
assert.equal(empty.plan.progress, null);
assert.equal(empty.calendar("2026-12").activeDayAverage, null);
assert.equal(empty.streak, 0);
assert.deepEqual(empty.months, ["2026-12", "2026-11", "2026-10"]);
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

const { buildAchievements, selectAchievementHighlights, achievementProgressLabel, advanceAchievementFeedback } = require(process.argv[2]);
assert.deepEqual(a.achievementStats, { longestStreak: 2, studyDays: 3, minutes: 190, completedTasks: 2 });
const zeroAchievements = buildAchievements(empty.achievementStats);
assert.equal(zeroAchievements.length, 18);
assert.equal(new Set(zeroAchievements.map(x => x.id)).size, 18);
assert(zeroAchievements.every(x => x.current === 0 && !x.achieved));
assert.equal(selectAchievementHighlights(zeroAchievements).length, 2);
const reached = buildAchievements({ longestStreak: 7, studyDays: 10, minutes: 599, completedTasks: 1 });
assert.equal(reached.find(x => x.id === "streak-7").achieved, true);
assert.equal(reached.find(x => x.id === "streak-14").achieved, false);
assert.equal(reached.find(x => x.id === "days-10").achieved, true);
assert.equal(reached.find(x => x.id === "minutes-10").achieved, false);
assert.equal(achievementProgressLabel(reached.find(x => x.id === "minutes-10")), "9.9 / 10 小时");
assert.equal(reached.find(x => x.id === "tasks-1").achieved, true);
const all = buildAchievements({ longestStreak: 100, studyDays: 365, minutes: 30000, completedTasks: 100 });
assert(all.every(x => x.achieved && x.progress === 1));
assert.equal(selectAchievementHighlights(all).length, 2);
const corrected = buildAchievements({ longestStreak: 6, studyDays: 9, minutes: 59, completedTasks: 0 });
assert.equal(corrected.find(x => x.id === "streak-7").achieved, false);
assert.equal(corrected.find(x => x.id === "minutes-1").achieved, false);
assert.deepEqual(advanceAchievementFeedback(["a"], null), { newlyAchieved: [], seen: ["a"] });
assert.deepEqual(advanceAchievementFeedback(["a","b"], ["a"]), { newlyAchieved: ["b"], seen: ["a","b"] });
assert.deepEqual(advanceAchievementFeedback(["b"], ["a","b"]), { newlyAchieved: [], seen: ["a","b"] });
assert.deepEqual(advanceAchievementFeedback(["a","b"], ["a","b"]), { newlyAchieved: [], seen: ["a","b"] });
const distinctTasks = buildDashboardAnalytics([], [
  {id: 1, status: "done", createdAt: now-1000, completedAt: now-1},
  {id: 1, status: "done", createdAt: now-1000, completedAt: now-1},
  {id: 2, status: "done", createdAt: now-1000, completedAt: now+1},
  {id: 3, status: "todo", createdAt: now-1000},
], [], now);
assert.equal(distinctTasks.achievementStats.completedTasks, 1);
console.log("PASS: 18 achievement rules, valid event source, exact thresholds, correction, highlights, feedback deduplication and distinct completed tasks.");

// A projected dashboard must match the full-event version, including old streaks.
const archived = [130,131,132,133].map(n => ({
  id:n, timestamp:now-n*86400000, duration:5,
}));
const catalog = [{id:1,name:"数学",color:"#A78BDC"}];
const full = buildDashboardAnalytics([...rows,...archived],tasks,catalog,now);
const start = Date.parse("2026-12-06T16:00:00Z");
const projected = buildDashboardAnalytics([],tasks,catalog,now,{
  asOf:now, studyDays:7, longestStreak:4, totalMinutes:210, streak:2,
  firstDayStart:start-133*86400000,
  days:[
    {dayStart:start-36*86400000, minutes:25},
    {dayStart:start-86400000, minutes:45},
    {dayStart:start, minutes:120},
  ],
  week:[
    {startHour:0,subjectId:1,linked:false,minutes:30,count:1},
    {startHour:6,subjectId:null,linked:true,minutes:60,count:1},
    {startHour:6,subjectId:-1,linked:false,minutes:20,count:1},
    {startHour:6,subjectId:null,linked:false,minutes:10,count:1},
  ],
});
assert.deepEqual({...full,calendar:null},{...projected,calendar:null});
for(const m of full.months) assert.deepEqual(full.calendar(m),projected.calendar(m));
console.log("PASS Web summary parity including all three calendars");
