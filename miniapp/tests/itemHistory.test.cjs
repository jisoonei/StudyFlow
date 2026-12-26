const test=require('node:test')
const assert=require('node:assert/strict')
const load=require('./load-typescript.cjs')

for(const [platform,root] of [['web','../../src/frontend/src/lib/'],['mini','../src/lib/']]){
  const {distribution}=load(root+'focusItems.ts')
  test(platform+' preserves recorded labels across rename, item reassignment and free focus',()=>{
    const tasks=[{id:1,title:'阅读'}]
    const subjects=[{id:1,name:'运动',archived:true},{id:2,name:'阅读'}]
    const rows=[
      {taskId:1,title:'运动',duration:10},
      {taskId:1,title:'阅读',subjectId:1,duration:20},
      {taskId:1,title:'阅读',subjectId:2,duration:30},
      {notes:'自由专注：运动',duration:5},
      {taskId:1,title:'  ',duration:2},
      {notes:'运动',duration:3}
    ]
    const groups=distribution(rows,subjects,tasks)
    assert.deepEqual(groups.map(g=>[g.name,g.count,g.minutes]),[['运动',3,35],['阅读',2,32],['自由专注',1,3]])
  })
}
