import { useState } from 'react'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'

import mascot from '../../assets/mascot.webp'
import { AppButton } from '../../components/ui'
import { useAuth } from '../../lib/auth'

type Step = 'idle' | 'choose' | 'account'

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

  const change = (next: Step) => { setNotice(''); setStep(next) }
  return <View className="sf-page gate">
    <View className="gate-wrap">
      <View className="gate-art">
        <View className="wordmark">萌爪伴学 <Text>StudyFlow</Text></View>
        <View className="hero-copy">慢慢积累，<View>每天进步一点。</View></View>
        <Image className="gate-pal" src={mascot} mode="aspectFit"/>
      </View>
      <View className="gate-panel">
        <View className="kicker">WELCOME TO STUDYFLOW</View>
        <View className="gate-title">{step==='choose'?'是否已有网页账号？':step==='account'?'已有账号登录':'欢迎来到萌爪伴学'}</View>
        <View className="gate-note">{step==='choose'?'已有账号请用原账号登录，以保留学习记录。':step==='account'?'登录后尝试绑定当前微信，不会自动改绑。':'把计划变成行动，把专注变成看得见的成长。'}</View>
        {step==='account'?<>
          <Input className="sf-input" placeholder="用户名" value={username} maxlength={10} onInput={e=>setUsername(e.detail.value)}/>
          <Input className="sf-input" placeholder="密码" password value={password} maxlength={16} onInput={e=>setPassword(e.detail.value)} onConfirm={()=>{if(!busy)onPasswordLogin()}}/>
          <AppButton loading={busy} onClick={onPasswordLogin}>登录并绑定微信</AppButton>
        </>:step==='choose'?<>
          <AppButton disabled={busy} onClick={()=>change('account')}>我有账号，去登录</AppButton>
          <AppButton ghost loading={busy} onClick={onCreateWithWechat}>新用户，用微信创建账号</AppButton>
        </>:<>
          <AppButton onClick={onWechatEntry}>微信一键登录</AppButton>
          <AppButton ghost onClick={()=>change('account')}>已有账号登录</AppButton>
        </>}
        {notice&&<View className="gate-error">{notice}</View>}
        {step!=='idle'&&!busy&&<View className="back" onClick={()=>change('idle')}>返回登录选择</View>}
      </View>
      <View className="gate-bottom">和你一起，慢慢变好</View>
    </View>
  </View>
}
