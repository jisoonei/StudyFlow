import { useEffect } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'

export default function IndexPage() {
  const { username, ready, isLoggedIn, logout } = useAuth()

  // 未登录时引导到登录页（放在 onShow，避免启动期 token 未读完）
  useDidShow(() => {
    if (ready && !isLoggedIn) {
      Taro.navigateTo({ url: '/pages/login/index' })
    }
  })

  useEffect(() => {
    if (ready && !isLoggedIn) {
      Taro.navigateTo({ url: '/pages/login/index' })
    }
  }, [ready, isLoggedIn])

  return (
    <View className="sf-page">
      <PageHeader
        title={isLoggedIn ? `你好，${username}` : '欢迎来到 StudyFlow'}
        subtitle="今天也按自己的节奏来"
      />

      <Card>
        <View className="sf-row">
          <Text className="sf-muted">今日专注</Text>
          <Text className="sf-muted">0 分钟</Text>
        </View>
        <View className="sf-empty">学习记录将在下一步接入（F3-03）</View>
      </Card>

      <Card>
        <View className="sf-row">
          <Text className="sf-muted">快速开始</Text>
        </View>
        <AppButton onClick={() => Taro.switchTab({ url: '/pages/focus/index' })}>开始专注</AppButton>
        <AppButton ghost onClick={() => Taro.switchTab({ url: '/pages/plans/index' })}>
          查看学习计划
        </AppButton>
      </Card>

      {isLoggedIn ? null : (
        <Card>
          <EmptyState text="请先登录后使用" />
          <AppButton ghost onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}>
            去登录
          </AppButton>
          <AppButton ghost onClick={logout}>
            清除本地登录态
          </AppButton>
        </Card>
      )}
    </View>
  )
}
