// 小程序 HTTP 客户端：与网页端同一套 /api 契约，使用 Taro.request + Bearer JWT。
import Taro from '@tarojs/taro'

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
  constructor(status: number, message: string) {
    super(message)
    this.status = status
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

async function request<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; data?: unknown } = {}): Promise<T> {
  const token = await getToken()
  const res = await Taro.request({
    url: `${API_BASE}/api${path}`,
    method: init.method || 'GET',
    data: init.data,
    header: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  })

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

export const api = {
  health: () => request<{ status: string }>('/v1/health'),
  login: (username: string, password: string) =>
    request<AuthResult>('/auth/login', { method: 'POST', data: { username, password } }),
  register: (username: string, password: string) =>
    request<AuthResult>('/auth/register', { method: 'POST', data: { username, password } }),
  wechatLogin: (code: string) =>
    request<WechatAuthResult>('/auth/wechat/login', { method: 'POST', data: { code } }),
  bindWechat: (code: string) => request<{ username: string }>('/auth/bind', { method: 'POST', data: { code } }),
  me: () => request<{ username: string }>('/auth/me')
}
