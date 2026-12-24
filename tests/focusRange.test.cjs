// Bundle src/frontend/src/lib/focusRange.ts as CommonJS and pass its path.
const assert = require("node:assert/strict");
const {validRecords,focusRange} = require(process.argv[2]);
const midnight = Date.parse("2025-01-01T00:00:00+08:00");
const event = {id:1, timestamp:midnight-1, duration:30, subjectId:2};
const rows = validRecords([event,{id:2,timestamp:midnight-1,occurredAt:midnight,duration:60},
  {...event,deletedAt:midnight},{...event,duration:0},{...event,timestamp:midnight+1}],midnight);
assert.equal(rows.length,2);
const {groups,...summary}=focusRange(rows,"2024-12-30","2025-01-01");
assert.deepEqual(groups.map(g=>[g.id,g.minutes]),[["自由专注",60],["历史专注",30]]);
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
const sample=[45,37,25,3,1].map((duration,i)=>({
  ...study(i+10,duration,i+1),id:i+1,title:["计网来听课"," 计网来听课　","计网来听课","背单词","计算机网络"][i]
}));
const result=slices(sample);
assert.deepEqual(result.map(g=>[g.name,g.minutes,g.count]),[
  ["计网来听课",107,3],["背单词",3,1],["计算机网络",1,1]
]);
assert.equal(new Set(result.map(g=>g.color)).size,3);
assert.deepEqual(result[0].records.map(x=>x.id),[1,2,3]);
assert.equal(result[0].color,slices([sample[1]])[0].color);
assert.equal(result[2].end,111);
assert.equal((result[0].minutes*100/111).toFixed(1),"96.4");
const mixed=slices([study(1,8),{...event,title:"计网"},{...event,subjectId:null,notes:"自由专注：计网"}]);
assert.equal(mixed.length,1);
assert.equal(mixed[0].records.length,3);
console.log("PASS focus range");
const linked = focusRange([{...study(1,45),title:"听课"},{...study(2,30,9),title:"做题"}],
  "2024-12-30","2025-01-01",[{id:2,name:"计算机网络",color:"#94DFCC",archived:true}],tasks).groups;
assert.deepEqual(linked.map(g=>[g.name,g.minutes,g.count,g.color]),[["计算机网络",75,2,"#94DFCC"]]);
assert.deepEqual(linked[0].records.map(x=>x.title),["听课","做题"]);
