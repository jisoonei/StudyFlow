// 登录态与登录动作：区分「新用户微信建号」与「已有账号登录 + 绑定微信」。
import { createContext, useCallback, useContext, useEffect, useMemo, useState, PropsWithChildren } from 'react'
import Taro from '@tarojs/taro'

import { api, clearSession, getToken, getUsername, onUnauthorized, setSession } from '../api/client'

interface AuthState {
  token: string
  username: string
  ready: boolean
}

interface AuthContextValue extends AuthState {
  isLoggedIn: boolean
  loginWithPassword: (username: string, password: string, options?: { bindWechat?: boolean }) => Promise<void>
  loginWithWechat: () => Promise<{ isNew: boolean }>
  logout: () => Promise<void>
  requireLogin: () => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** 获取微信临时 code；H5/开发工具不可用时返回空串。 */
async function getWechatCode(): Promise<string> {
  try {
    const res = await Taro.login()
    return res.code || ''
  } catch {
    return ''
  }
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>({ token: '', username: '', ready: false })

  useEffect(() => {
    ;(async () => {
      const [token, username] = await Promise.all([getToken(), getUsername()])
      if (!token) {
        setState({ token: '', username: '', ready: true })
        return
      }
      // 启动时校验会话：令牌失效（401）后由全局广播清理，界面同步退出登录
      try {
        const me = await api.me()
        setState({ token, username: me.username || username, ready: true })
      } catch (err) {
        if ((err as { status?: number }).status === 401) {
          setState({ token: '', username: '', ready: true })
        } else {
          // 网络异常不强制登出，保留本地登录态
          setState({ token, username, ready: true })
        }
      }
    })()
  }, [])

  // 任意请求返回 401 时，立即同步登录态并跳回登录页
  useEffect(() => {
    return onUnauthorized(() => {
      setState({ token: '', username: '', ready: true })
      Taro.navigateTo({ url: '/pages/login/index' }).catch(() => {})
    })
  }, [])

  const loginWithPassword = useCallback(
    async (username: string, password: string, options?: { bindWechat?: boolean }) => {
      const result = await api.login(username.trim(), password)
      await setSession(result.token, result.username)
      setState({ token: result.token, username: result.username, ready: true })

      // 已有账号登录后顺带绑定当前微信；绑定失败不影响登录结果
      if (options?.bindWechat) {
        const code = await getWechatCode()
        if (code) {
          try {
            await api.bindWechat(code)
          } catch (err) {
            const message =
              (err as { status?: number }).status === 401
                ? '登录状态已失效，请重新登录'
                : (err as Error).message || '微信绑定失败，可稍后在「我的」页重试'
            Taro.showToast({ title: message, icon: 'none', duration: 3000 })
          }
        }
      }
    },
    []
  )

  const loginWithWechat = useCallback(async () => {
    const code = await getWechatCode()
    if (!code) {
      throw new Error('当前环境无法获取微信登录凭证，请在小程序内使用')
    }
    const result = await api.wechatLogin(code)
    await setSession(result.token, result.username)
    setState({ token: result.token, username: result.username, ready: true })
    return { isNew: result.isNew }
  }, [])

  const logout = useCallback(async () => {
    await clearSession()
    setState({ token: '', username: '', ready: true })
  }, [])

  const requireLogin = useCallback(() => {
    if (state.token) return true
    Taro.navigateTo({ url: '/pages/login/index' })
    return false
  }, [state.token])

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      isLoggedIn: Boolean(state.token),
      loginWithPassword,
      loginWithWechat,
      logout,
      requireLogin
    }),
    [state, loginWithPassword, loginWithWechat, logout, requireLogin]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
