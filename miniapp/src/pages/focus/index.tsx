import { useAuth } from '../../lib/auth'
import { focusTaskKey } from '../../lib/focusTask'
import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { AppButton, Card, PageHeader } from '../../components/ui'

interface FocusTask {
  id: number
  title: string
}

export default function FocusPage() {
  const { username, isLoggedIn } = useAuth()
  return isLoggedIn && username
    ? <AccountFocus key={username} username={username} />
    : <View className="sf-page">请先登录</View>
}

function AccountFocus({ username }: { username: string }) {
  const readTask = (): FocusTask | null => {
    const cached = Taro.getStorageSync(focusTaskKey(username)) as FocusTask | ''
    return cached && typeof cached === 'object' && cached.id ? cached : null
  }
  const [task, setTask] = useState(readTask)
  useDidShow(() => setTask(readTask()))

  const clear = () => {
    Taro.removeStorageSync(focusTaskKey(username))
    setTask(null)
  }

  return (
    <View className="sf-page">
      <PageHeader title="专注" subtitle="计时与学习记录将在 F3-03B 接入" />

      <Card>
        {task ? (
          <>
            <View className="sf-row">
              <Text className="sf-muted">关联任务</Text>
              <Text className="sf-muted">#{task.id}</Text>
            </View>
            <Text className="sf-list-row__title">{task.title}</Text>
            <AppButton ghost onClick={clear}>
              取消关联
            </AppButton>
          </>
        ) : (
          <View className="sf-muted">未关联任务，可从「计划」页点击「去专注」</View>
        )}
      </Card>

      <Card>
        <View className="sf-empty">25:00</View>
        <AppButton disabled>开始专注（F3-03B 开放）</AppButton>
        <View className="sf-muted" style={{ marginTop: '12rpx' }}>
          A 阶段不产生计时与学习事件，避免写入假数据。
        </View>
      </Card>
    </View>
  )
}
