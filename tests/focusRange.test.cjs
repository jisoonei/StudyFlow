// Bundle src/frontend/src/lib/focusRange.ts as CommonJS and pass its path.
const assert = require("node:assert/strict");
const {validRecords,focusRange} = require(process.argv[2]);
const midnight = Date.parse("2025-01-01T00:00:00+08:00");
const event = {id:1, timestamp:midnight-1, duration:30, subjectId:2};
const rows = validRecords([event,{id:2,timestamp:midnight-1,occurredAt:midnight,duration:60},
  {...event,deletedAt:midnight},{...event,duration:0},{...event,timestamp:midnight+1}],midnight);
assert.equal(rows.length,2);
const {groups,...summary}=focusRange(rows,"2024-12-30","2025-01-01");
assert.deepEqual(groups.map(g=>[g.id,g.minutes]),[["event:自由专注",60],["subject:2",30]]);
assert.deepEqual(summary,{
  total:90,count:2,days:3,active:2,average:30,activeAverage:45
});
assert.equal(focusRange(rows,"2025-01-01","2025-01-01").total,60);
assert.equal(focusRange(rows,"2025-01-02","2025-01-02").activeAverage,null);
assert.equal(focusRange(rows,"2025-01-02","2025-01-01"),null);
assert.equal(focusRange(rows,"2024-02-01","2024-02-29").days,29);
const tasks=[{id:1,title:"计网"},{id:2,title:"计组"}];
const study=(taskId,duration,collectionId=4)=>({...event,taskId,collectionId,duration});
const slices=events=>focusRange(events,"2024-12-30","2025-01-01",[],tasks).groups;
const both=slices([study(1,8),study(2,23),study(1,6,7)]);
assert.deepEqual(both.map(g=>[g.name,g.minutes]),[["计组",23],["计网",14]]);
assert.notEqual(both[0].color,both[1].color);
assert.equal(both[1].color,slices([study(1,55,9)])[0].color);
console.log("PASS focus range");
