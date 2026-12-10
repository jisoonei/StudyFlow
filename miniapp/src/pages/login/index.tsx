import { useState } from 'react'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'

import mascot from '../../assets/mascot.webp'
import { AppButton, Card } from '../../components/ui'
import { useAuth } from '../../lib/auth'

export default function LoginPage() {
  const { loginWithWechat, loginWithPassword } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  const goHome = () => Taro.switchTab({ url: '/pages/index/index' })

  const onWechatLogin = async () => {
    try {
      setBusy(true)
      const { isNew } = await loginWithWechat()
      if (isNew) {
        await Taro.showModal({
          title: '已创建新账号',
          content: '之后用同一微信可直接登录。若你已有网页账号，请退出后用「账号密码登录」，系统会把微信绑定到该账号。',
          showCancel: false
        })
      }
      goHome()
    } catch (err) {
      Taro.showToast({ title: (err as Error).message || '微信登录失败', icon: 'none' })
    } finally {
      setBusy(false)
    }
  }

  const onPasswordLogin = async () => {
    if (!username.trim() || !password) {
      Taro.showToast({ title: '请输入账号和密码', icon: 'none' })
      return
    }
    try {
      setBusy(true)
      // 登录后尝试绑定当前微信；冲突时后端返回 409，仅提示不打断登录
      await loginWithPassword(username, password, { bindWechat: true })
      goHome()
    } catch (err) {
      Taro.showToast({ title: (err as Error).message || '登录失败', icon: 'none' })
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

      <Card>
        <Text className="sf-title" style={{ fontSize: '32rpx' }}>
          微信一键登录
        </Text>
        <View className="sf-subtitle">没有网页账号的新同学，从这里创建账号</View>
        <AppButton loading={busy} onClick={onWechatLogin}>
          微信一键登录
        </AppButton>
      </Card>

      <Card>
        <Text className="sf-title" style={{ fontSize: '32rpx' }}>
          已有账号登录
        </Text>
        <View className="sf-subtitle">登录你已有的账号，并把当前微信绑定到它，避免出现两个账号</View>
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
          说明：绑定只有在微信尚未绑定其他账号时才生效；已绑定的账号不会自动改绑。
        </View>
      </Card>
    </View>
  )
}
