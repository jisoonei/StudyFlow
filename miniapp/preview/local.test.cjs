const assert = require('node:assert/strict')
const test = require('node:test')
const ts = require('typescript')
const fs = require('node:fs')

test('offline storage, retries and completed task invariants', async () => {
  const data = new Map()
  let fail = false
  const storage = {
    getStorageSync: key => data.get(key),
    setStorageSync(key, value) {
      if (fail) throw Error('storage full')
      data.set(key, value)
    }
  }
  const source = fs.readFileSync(require.resolve('./local.ts'), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
  })
  const mod = {}
  new Function('exports', 'require', outputText)(mod, name => {
    assert.equal(name, '@tarojs/taro')
    return { default: storage }
  })
  const { api } = mod
  const initial = (await api.getSessions()).length
  const collectionId = await api.createCollection('复习')
  const dataIn = { title: '练习', plannedMinutes: 5, collectionId, clientRequestId:'test-id' }
  const id = await api.createTask(dataIn)
  assert.equal(await api.createTask(dataIn),id)
  await assert.rejects(api.createTask({...dataIn,title:'不同'}),{status:409})
  const old = (await api.listTasks()).find(t => t.id === id).version
  assert.ok(old)
  await api.renameCollection(collectionId, '练习')
  await api.updateTask(id, { title: '题目',expectedVersion:old })
  await assert.rejects(api.updateTask(id,{title:'旧页面',expectedVersion:old}),{status:409})
  await api.deleteCollection(collectionId)
  assert.equal((await api.listTasks()).find(t => t.id === id).collectionId, null)
  fail = true
  await assert.rejects(api.completeTask(id, 150), /storage full/)
  fail = false
  assert.equal((await api.getSessions()).length, initial)
  await api.completeTask(id, 150)
  await assert.rejects(api.completeTask(id, 150), { status: 400 })
  await assert.rejects(api.updateTask(id, { title: '修改' }), { status: 400 })
  const add = () => api.addSession(null, 3, null, 'retry')
  assert.equal(await add(), await add())
  const events = await api.getSessions()
  assert.equal(events.length, initial + 2)
  assert.equal(events.find(e => e.taskId === id).duration, 2)
  await api.updateGoal(45, 'offline')
  assert.equal((await api.getGoal()).dailyMinutes, 45)
  const subject = await api.createSubject('数学', '#ffffff')
  await api.updateSubject(subject,"高数","#123456")
  const linked=await api.createTask({title:"test",plannedMinutes:30,subjectId:subject})
  await api.completeTask(linked,1080)
  assert.equal((await api.getSessions()).find(r=>r.taskId===linked).subjectId,subject)
  await api.deleteSubject(subject)
  const kept=(await api.getSessions()).find(r=>r.taskId===linked)
  assert.equal(kept.subjectId,null)
  assert.equal(kept.duration,18)
  assert.equal((await api.listSubjects()).length, 2)
  assert.deepEqual([...data.keys()], ['sf_preview_v1_data'])
})
