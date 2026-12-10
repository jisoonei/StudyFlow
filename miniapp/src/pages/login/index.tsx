import { useState } from 'react'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'

import mascot from '../../assets/mascot.webp'
import { AppButton, Card } from '../../components/ui'
import { useAuth } from '../../lib/auth'

type Step = 'idle' | 'choose'

export default function LoginPage() {
  const { loginWithWechat, loginWithPassword } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<Step>('idle')
  const [notice, setNotice] = useState('')

  // 用 reLaunch 保证从非 tab 页进入 tab 页；失败再回退 switchTab
  const goHome = () => {
    Taro.reLaunch({ url: '/pages/index/index' }).catch(() => {
      Taro.switchTab({ url: '/pages/index/index' })
    })
  }

  // 第一步只做分流，不调用微信登录，避免已有账号的人误建第二个账号
  const onWechatEntry = () => {
    setNotice('')
    setStep('choose')
  }

  const onCreateWithWechat = async () => {
    try {
      setBusy(true)
      const { isNew } = await loginWithWechat()
      setStep('idle')
      if (isNew) {
        setNotice('已用微信创建账号。该微信已绑定此新账号，系统不会自动与旧账号合并；如确有旧账号，请联系管理员处理。')
      }
      goHome()
    } catch (err) {
      setNotice((err as Error).message || '微信登录失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  const onPasswordLogin = async () => {
    if (!username.trim() || !password) {
      setNotice('请输入账号和密码')
      return
    }
    try {
      setBusy(true)
      setNotice('')
      // 登录后尝试绑定当前微信；绑定失败只提示，不影响登录结果
      await loginWithPassword(username, password, { bindWechat: true })
      goHome()
    } catch (err) {
      setNotice((err as Error).message || '登录失败，请检查账号密码')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View className="sf-page">
      <View className="sf-brand">
        <Image className="sf-brand__logo" src={mascot} mode="aspectFit" />
        <Text className="sf-brand__name">StudyFlow</Text>
        <Text className="sf-brand__slogan">和你一起，慢慢变好</Text>
      </View>

      {step === 'choose' ? (
        <Card>
          <Text className="sf-title" style={{ fontSize: '32rpx' }}>
            是否已有网页账号？
          </Text>
          <View className="sf-subtitle">已有账号请先去下方登录，登录后会自动绑定当前微信，不会新建账号。</View>
          <AppButton ghost onClick={() => setStep('idle')}>
            我有账号，去登录
          </AppButton>
          <AppButton loading={busy} onClick={onCreateWithWechat}>
            新用户，用微信创建账号
          </AppButton>
        </Card>
      ) : (
        <Card>
          <Text className="sf-title" style={{ fontSize: '32rpx' }}>
            微信登录
          </Text>
          <View className="sf-subtitle">新用户可用微信创建账号；已有账号请用下方账号密码登录</View>
          <AppButton loading={busy} onClick={onWechatEntry}>
            微信一键登录
          </AppButton>
        </Card>
      )}

      <Card>
        <Text className="sf-title" style={{ fontSize: '32rpx' }}>
          已有账号登录
        </Text>
        <View className="sf-subtitle">登录已有账号，并把当前微信绑定到它，避免出现两个账号</View>
        <Input
          className="sf-input"
          placeholder="用户名"
          value={username}
          maxlength={10}
          onInput={(e) => setUsername(e.detail.value)}
        />
        <Input
          className="sf-input"
          placeholder="密码"
          password
          value={password}
          maxlength={16}
          onInput={(e) => setPassword(e.detail.value)}
        />
        <AppButton ghost loading={busy} onClick={onPasswordLogin}>
          登录并绑定微信
        </AppButton>
        <View className="sf-muted" style={{ marginTop: '16rpx' }}>
          绑定只在微信尚未绑定其他账号时生效；已绑定的账号不会自动改绑。
        </View>
      </Card>

      {notice ? <View className="sf-card sf-muted">{notice}</View> : null}
    </View>
  )
}
