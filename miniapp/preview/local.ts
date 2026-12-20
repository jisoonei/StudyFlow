// Included only in a temporary copy of the preview project.
import Taro from '@tarojs/taro'
import type { Task, TaskCollection, Session, Subject, UserProfile, Goal, TaskInput, TaskPatch } from './types'

export class ApiError extends Error {
  stale = false
  constructor(public status: number, message: string) { super(message) }
}

interface State {
  receipts?: Record<string, {id:number, body:string}>
  next: number
  profile: UserProfile
  goal: Goal
  tasks: Task[]
  subjects: Subject[]
  collections: TaskCollection[]
  events: (Session & { clientId?: string })[]
}
const key = 'sf_preview_n_data'
function seed(): State {
  const now = Date.now()
  const yesterday = Math.floor((now + 28800000) / 86400000) * 86400000 - 28800000 - 86400000
  return {
    next: 100,
    profile: { name: '小爪', signature: '每天进步一点点' },
    goal: { dailyMinutes: 60 },
    subjects: [{ id: 1, name: '计算机网络', color: '#A78BDC' }, { id: 2, name: '英语', color: '#F58FA6' }],
    collections: [{ id: 3, name: '期末复习', createdAt: now }],
    tasks: [
      { id: 4, subjectId:1, title: '画一张网络分层图', status: 'todo', plannedMinutes: 15, collectionId: 3, createdAt: now },
      { id: 5, subjectId:2, title: '复习十个单词', status: 'todo', plannedMinutes: 10, createdAt: now },
      { id: 6, title: '读一篇英语短文', status: 'done', plannedMinutes: 20, actualMinutes: 20,
        createdAt: now - 1200000, completedAt: now }
    ],
    events: [
      // Deterministic older sessions for the N preview only. Leave recent fixtures unchanged.
      ...Array.from({length:173},(_,i)=>i+7).flatMap(i=>i%8===0?[]:[8,10,15,20].map((hour,j)=>({
        id:100000+i*4+j,subjectId:j===0||j===3?2:1,
        title:['精听练习','网络层复习','计网真题','英语阅读'][j],
        timestamp:yesterday-(i-1)*86400000+hour*3600000,
        duration:30+(i*37+j*11)%60
      }))),
      { id: 7, duration: 20, taskId: 6, title: '读一篇英语短文', timestamp: now },
      { id: 8, duration: 10, subjectId: null, timestamp: yesterday + 9 * 3600000, notes: '刷题：复习传输层' },
      { id: 13, duration: 15, subjectId: null, timestamp: yesterday + 19 * 3600000, notes: '刷题：复习传输层' },
      { id: 9, duration: 42, subjectId: 2, timestamp: now - 2*86400000, notes: '英语阅读' },
      { id: 10, duration: 15, subjectId: 1, timestamp: now - 3*86400000, notes: '整理错题' },
      { id: 11, duration: 60, subjectId: 1, timestamp: now - 5*86400000, notes: '复习网络层' },
      { id: 12, duration: 35, subjectId: 2, timestamp: now - 6*86400000, notes: '听力练习' }
    ]
  }
}

// One synchronous read/modify/write per action. A failed save must not advance the in-memory state.
function access<T>(fn: (s: State) => T, write = false): T {
  const raw = Taro.getStorageSync(key)
  const state: State = raw ? JSON.parse(raw) : seed()
  const result = fn(state)
  if (write || !raw) Taro.setStorageSync(key, JSON.stringify(state))
  return result
}
function item<T extends { id: number }>(rows: T[], id: number) {
  const value = rows.find(x => x.id === id)
  if (!value) throw new ApiError(404, '记录不存在')
  return value
}
function pending(s: State, id: number) {
  const task = item(s.tasks, id)
  if (task.status === 'done') throw new ApiError(400, '任务已完成')
  return task
}
export const api = {
  getDashboardSummary: async (): Promise<import("./types").HomeSummary | null> => null,
  getProfile: async () => access(s => s.profile),
  getGoal: async () => access(s => s.goal),
  updateProfile: async (data: UserProfile, _token: string) => access(s => s.profile = data, true),
  updateGoal: async (dailyMinutes: number, _token: string) => access(s => s.goal = { dailyMinutes }, true),
  listSubjects: async () => access(s => s.subjects),
  createSubject: async (name: string, color: string) => access(s => {
    const id = s.next++
    s.subjects.push({ id, name, color })
    return id
  }, true),
  updateSubject: async (id:number,name:string,color:string) => access(s=>{
    const item=s.subjects.find(x=>x.id===id)
    if(!item)throw new ApiError(404,'科目不存在')
    return Object.assign(item,{name,color})
  },true),
  deleteSubject: async (id: number) => access(s => {
    s.subjects = s.subjects.filter(x => x.id !== id)
    for(const t of s.tasks) if(t.subjectId===id){ t.subjectId=null; t.version=String(Number(t.version||0)+1) }
    for (const e of s.events) if (e.subjectId === id) e.subjectId = null
  }, true),
  listCollections: async () => access(s => s.collections),
  createCollection: async (name: string) => access(s => {
    const id = s.next++
    s.collections.push({ id, name, createdAt: Date.now() })
    return id
  }, true),
  renameCollection: async (id: number, name: string) => access(s =>
    Object.assign(item(s.collections, id), { name }), true),
  deleteCollection: async (id: number) => access(s => {
    s.collections = s.collections.filter(x => x.id !== id)
    for (const t of s.tasks) if (t.collectionId === id) { t.collectionId = null; t.version=String(Number(t.version||0)+1) }
  }, true),
  listTasks: async (q: { status?: Task['status']; collectionId?: number } = {}) =>
    access(s => s.tasks.filter(t => (!q.status || q.status === t.status) &&
      (q.collectionId === undefined || q.collectionId === t.collectionId)).map(t => ({...t, version:t.version || "0"}))),
  createTask: async (data: TaskInput, _token?: string) => access(s => {
    const key = data.clientRequestId
    const body = JSON.stringify(data)
    const old = key && s.receipts?.[key]
    if (old) {
      if (old.body !== body) throw new ApiError(409, '请求内容已变化')
      return old.id
    }
    const id = s.next++
    if (key) (s.receipts ??= {})[key] = {id, body}
    s.tasks.unshift({ ...data, id, status: 'todo', createdAt: Date.now() })
    return id
  }, true),
  updateTask: async (id: number, patch: TaskPatch, _token?: string) => access(s => {
    const task = pending(s, id)
    const {expectedVersion, ...fields} = patch
    const version = task.version || '0'
    if (expectedVersion !== undefined && version !== expectedVersion) throw new ApiError(409, '任务已更新')
    return Object.assign(task, fields, {version:String(Number(version)+1)})
  }, true),
  deleteTask: async (id: number) => access(s => {
    pending(s, id)
    s.tasks = s.tasks.filter(x => x.id !== id)
  }, true),
  completeTask: async (id: number, seconds: number) => access(s => {
    const t = pending(s, id)
    const whole = Math.floor(seconds / 60)
    const duration = Math.max(1, seconds % 60 === 30 ? whole + whole % 2 : Math.round(seconds / 60))
    t.status = 'done'
    t.completedAt = Date.now()
    t.actualMinutes = duration
    s.events.unshift({ id: s.next++, taskId: id, subjectId:t.subjectId??null, duration, timestamp: t.completedAt, title: t.title })
    return t
  }, true),
  addSession: async (subjectId: number | null, duration: number, notes: string | null, clientId: string) =>
    access(s => {
      const prior = s.events.find(e => e.clientId === clientId)
      if (prior) return prior.id
      const id = s.next++
      s.events.unshift({ id, subjectId, duration, notes, clientId, timestamp: Date.now() })
      return id
    }, true),
  getSessions: async () => access(s => s.events)
}
