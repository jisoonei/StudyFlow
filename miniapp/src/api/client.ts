import type { Organizer } from '../lib/focusStart'
// 小程序 HTTP 客户端：与网页端同一套 /api 契约，直连和微信云托管共用 Bearer JWT。
import Taro from '@tarojs/taro'

import type { HomeSummary, Goal, UserProfile, Session, Subject, Task, TaskCollection, TaskInput, TaskPatch } from './types'

const API_BASE = (process.env.TARO_APP_API_BASE || '').replace(/\/+$/, '')
const TOKEN_KEY = 'sf_token'
const USERNAME_KEY = 'sf_username'

export async function getToken(): Promise<string> {
  return (await Taro.getStorage({ key: TOKEN_KEY }).catch(() => ({ data: '' }))).data || ''
}

export async function setSession(token: string, username: string): Promise<void> {
  await Taro.setStorage({ key: TOKEN_KEY, data: token })
  await Taro.setStorage({ key: USERNAME_KEY, data: username })
}

export async function clearSession(): Promise<void> {
  await Taro.removeStorage({ key: TOKEN_KEY })
  await Taro.removeStorage({ key: USERNAME_KEY })
}

export async function getUsername(): Promise<string> {
  return (await Taro.getStorage({ key: USERNAME_KEY }).catch(() => ({ data: '' }))).data || ''
}

export class ApiError extends Error {
  status: number
  /** 迟到的响应：请求发出后账号已切换/登出，结果必须丢弃 */
  stale: boolean
  constructor(status: number, message: string, stale = false) {
    super(message)
    this.status = status
    this.stale = stale
  }
}

// 401 全局广播：让登录态与界面同步失效（避免“已登出但仍显示已登录”）
type UnauthorizedListener = () => void
const unauthorizedListeners = new Set<UnauthorizedListener>()

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

function emitUnauthorized() {
  unauthorizedListeners.forEach((listener) => {
    try {
      listener()
    } catch {
      // 单个订阅异常不影响其他订阅
    }
  })
}

// Cloud calls never fall back to HTTP or automatically replay a failed write.
declare const wx: { cloud?: Pick<typeof Taro.cloud, 'init' | 'callContainer'> }
let initialized = false
async function send(path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE', data: unknown, token: string) {
  const header = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
  if (process.env.TARO_APP_TRANSPORT !== 'container') {
    return Taro.request({ url: `${API_BASE}/api${path}`, method, data, header })
  }
  const env = process.env.TARO_APP_CLOUD_ENV
  const service = process.env.TARO_APP_CLOUD_SERVICE
  const cloud = typeof wx !== 'undefined' && wx.cloud
  if (!env || !service || !cloud || typeof cloud.callContainer !== 'function') {
    throw new ApiError(0, '微信云服务暂不可用')
  }
  const route = path.replace(/^\/v1\//, '/')
  if (!/^\/[a-z0-9]+(?:\/[a-z0-9]+)*(?:\?[a-zA-Z0-9=&]+)?$/.test(route)) {
    throw new ApiError(0, '请求路径无效')
  }
  if (!initialized) {
    cloud.init({ env })
    initialized = true
  }
  const result = await cloud.callContainer({
    config: { env }, path: '/api/v1' + route, method,
    header: { ...header, 'X-WX-SERVICE': service },
    ...(data === undefined ? {} : { data: data as Record<string, unknown> }),
    timeout: 10000
  })
  if (!Number.isInteger(result?.statusCode) || result.statusCode < 100 || result.statusCode > 599) {
    throw new ApiError(0, '云服务响应无效')
  }
  return { statusCode: result.statusCode, data: result.statusCode === 204 ? undefined : result.data }
}

export async function request<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; data?: unknown; expectedToken?: string } = {}): Promise<T> {
  const token = await getToken()
  if (init.expectedToken !== undefined && (!token || token !== init.expectedToken)) {
    throw new ApiError(0, '会话已切换，请重新打开页面', true)
  }
  const res = await send(path, init.method || 'GET', init.data, token)

  // 晚到响应：请求期间已退出或切换账号，丢弃结果，避免污染新会话
  const latestToken = await getToken()
  if (latestToken !== token) {
    throw new ApiError(0, '会话已切换，已丢弃过期响应', true)
  }

  if (res.statusCode === 401) {
    await clearSession()
    emitUnauthorized()
    throw new ApiError(401, '登录已过期，请重新登录')
  }
  if (res.statusCode < 200 || res.statusCode >= 300) {
    const detail = (res.data as { detail?: string } | undefined)?.detail
    throw new ApiError(res.statusCode, detail || `API ${path} -> ${res.statusCode}`)
  }
  return res.data as T
}

export interface AuthResult {
  token: string
  username: string
}

export interface WechatAuthResult extends AuthResult {
  isNew: boolean
}

function deviceZone(){
  try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Shanghai'}catch{return 'Asia/Shanghai'}
}
export const api = {
  pushConfig:(expectedToken:string)=>request<{templateId:string|null}>('/v1/push/config',{expectedToken}),
  subscribeReminder:(expectedToken:string,reminderId:string,templateId:string)=>
    request('/v1/push/wechat',{method:'POST',expectedToken,data:{reminderId,templateId,zone:deviceZone()}}),
  readOrganizer: (expectedToken:string) => request<Organizer>('/v1/organizer',{expectedToken}),
  writeOrganizer: (expectedToken:string, data:Organizer) =>
    request<{revision:number}>('/v1/organizer',{method:'PUT',data,expectedToken}),
  health: () => request<{ status: string }>('/v1/health'),
  login: (username: string, password: string) =>
    request<AuthResult>('/auth/login', { method: 'POST', data: { username, password } }),
  register: (username: string, password: string) =>
    request<AuthResult>('/auth/register', { method: 'POST', data: { username, password } }),
  wechatLogin: (code: string) =>
    request<WechatAuthResult>('/auth/wechat/login', { method: 'POST', data: { code } }),
  bindWechat: (code: string, expectedToken?: string) => request<{ username: string }>('/auth/bind', { method: 'POST', data: { code }, expectedToken }),
  me: (expectedToken?:string) => request<{ username: string }>('/auth/me',{expectedToken}),

  getDashboardSummary: async (): Promise<HomeSummary> => {
    const s = await request<HomeSummary>('/v1/dashboard/summary')
    if (![s.todayMinutes, s.weekMinutes, s.streak, s.doneToday].every(n => Number.isSafeInteger(n) && n >= 0)) {
      throw new ApiError(0, '学习摘要格式异常')
    }
    return s
  },
  getProfile: () => request<UserProfile | null>('/profile'),
  getGoal: () => request<Goal | null>('/goal'),
  updateProfile: (data: Pick<UserProfile, 'name' | 'signature'>, expectedToken: string) =>
    request<UserProfile>('/profile', { method: 'PUT', data, expectedToken }),
  updateGoal: (dailyMinutes: number, expectedToken: string) =>
    request<Goal>('/goal', { method: 'PUT', data: { dailyMinutes }, expectedToken }),

  // ---- 科目：仅查询/创建/删除（不提供编辑接口） ----
  collectionCatalog: async () => (await request<TaskCollection[]>('/collections')).map((c,i)=>({
    ...c,color:['#8B63CC','#CDB8F5','#F58FA6','#FFE08A','#A78BDC'][i%5]
  })),
  listSubjects: () => request<Subject[]>('/subjects'),
  createSubject: (name: string, color: string) =>
    request<number>('/subjects', { method: 'POST', data: { name, color } }),
  updateSubject: (id:number, name:string, color:string, archived?:boolean) => request<Subject>(`/subjects/${id}`, {method:'PUT',data:{name,color,archived}}),
  deleteSubject: (id: number) => request<void>(`/subjects/${id}`, { method: 'DELETE' }),

  // ---- 集合 ----
  listCollections: () => request<TaskCollection[]>('/collections'),
  createCollection: (name: string) =>
    request<number>('/collections', { method: 'POST', data: { name } }),
  renameCollection: (id: number, name: string) =>
    request<TaskCollection>(`/collections/${id}`, { method: 'PUT', data: { name } }),
  deleteCollection: (id: number) => request<void>(`/collections/${id}`, { method: 'DELETE' }),

  // ---- 任务（F3-03B 起调用 complete：服务端同事务写入学习事件，clientId=task:{id} 去重） ----
  listTasks: (query: { status?: 'todo' | 'done'; collectionId?: number } = {}) => {
    const params = [
      query.status ? `status=${query.status}` : '',
      typeof query.collectionId === 'number' ? `collectionId=${query.collectionId}` : ''
    ]
      .filter(Boolean)
      .join('&')
    return request<Task[]>(`/v1/reliable/tasks?includeSubject=true${params ? `&${params}` : ''}`)
  },
  createTask: (input: TaskInput & { clientRequestId: string }, expectedToken: string) =>
    request<number>('/v1/reliable/tasks', { method: 'POST', data: input, expectedToken }),
  updateTask: (id: number, patch: TaskPatch & { expectedVersion: string }, expectedToken: string) =>
    request<Task>(`/v1/reliable/tasks/${id}`, { method: 'PUT', data: patch, expectedToken }),
  deleteTask: (id: number) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),
  restoreTask: (t: Task) => request<Task>(`/v1/tasks/${t.id}/restore?completedAt=${t.completedAt??0}`,{method:'POST',data:{}}),
  markDone: (id:number) => request<Task>(`/v1/tasks/${id}/mark-done`,{method:'POST',data:{}}),
  recordRound: (id:number,duration:number,clientId:string) =>
    request<number>(`/v1/tasks/${id}/sessions`,{method:'POST',data:{duration,clientId}}),
  completeTask: (id: number, actualSeconds: number) =>
    request<Task>(`/tasks/${id}/complete`, { method: 'POST', data: { actualSeconds } }),

  // ---- 学习事件（study_events 唯一时长来源；clientId 幂等，重复返回原记录 id） ----
  addSession: (subjectId: number | null, duration: number, notes: string | null, clientId: string) =>
    request<number>('/sessions', {
      method: 'POST',
      data: { subjectId, duration, notes, clientId }
    }),
  getSessions: () => request<Session[]>('/sessions?focus=1')
}
