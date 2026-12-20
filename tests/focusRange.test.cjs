// Bundle src/frontend/src/lib/focusRange.ts as CommonJS and pass its path.
const assert = require("node:assert/strict");
const {validRecords,focusRange} = require(process.argv[2]);
const midnight = Date.parse("2025-01-01T00:00:00+08:00");
const event = {id:1, timestamp:midnight-1, duration:30, subjectId:2};
const rows = validRecords([event,{id:2,timestamp:midnight-1,occurredAt:midnight,duration:60},
  {...event,deletedAt:midnight},{...event,duration:0},{...event,timestamp:midnight+1}],midnight);
assert.equal(rows.length,2);
assert.deepEqual(focusRange(rows,"2024-12-30","2025-01-01"),{
  total:90,count:2,days:3,active:2,average:30,activeAverage:45,groups:[[null,60],[2,30]]
});
assert.equal(focusRange(rows,"2025-01-01","2025-01-01").total,60);
assert.equal(focusRange(rows,"2025-01-02","2025-01-02").activeAverage,null);
assert.equal(focusRange(rows,"2025-01-02","2025-01-01"),null);
assert.equal(focusRange(rows,"2024-02-01","2024-02-29").days,29);
console.log("PASS focus range");
