import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { api } from '../../api/client'
import { AppButton, Card, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'

const API_BASE = process.env.TARO_APP_API_BASE || '(未配置)'

export default function ProfilePage() {
  const { username, isLoggedIn, logout } = useAuth()
  const [binding, setBinding] = useState(false)

  const goLogin = () => Taro.navigateTo({ url: '/pages/login/index' })

  const bindWechat = async () => {
    if (!isLoggedIn) {
      goLogin()
      return
    }
    let code = ''
    try {
      const res = await Taro.login()
      code = res.code || ''
    } catch {
      code = ''
    }
    if (!code) {
      Taro.showToast({ title: '当前环境无法获取微信身份，请在小程序内操作', icon: 'none' })
      return
    }
    try {
      setBinding(true)
      await api.bindWechat(code)
      Taro.showToast({ title: '绑定成功', icon: 'success' })
    } catch (err) {
      const status = (err as { status?: number }).status
      const message =
        status === 401
          ? '登录已过期，请重新登录'
          : (err as Error).message || '微信绑定失败，请稍后重试'
      Taro.showToast({ title: message, icon: 'none', duration: 3000 })
    } finally {
      setBinding(false)
    }
  }

  const onLogout = async () => {
    await logout()
    Taro.showToast({ title: '已退出登录', icon: 'none' })
    goLogin()
  }

  return (
    <View className="sf-page">
      <PageHeader title="我的" subtitle={isLoggedIn ? `当前账号：${username}` : '尚未登录'} />

      <Card>
        <AppButton ghost loading={binding} onClick={bindWechat}>
          绑定当前微信
        </AppButton>
        {isLoggedIn ? (
          <AppButton onClick={onLogout}>退出登录</AppButton>
        ) : (
          <AppButton onClick={goLogin}>去登录</AppButton>
        )}
      </Card>

      <Card>
        <View className="sf-row">
          <Text className="sf-muted">本地测试后端</Text>
        </View>
        <Text className="sf-muted">{API_BASE}</Text>
      </Card>
    </View>
  )
}
