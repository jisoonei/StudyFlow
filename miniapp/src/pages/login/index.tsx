import HelpSheet from '../../components/HelpSheet'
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
  const [help,setHelp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<Step>('idle')
  const [notice, setNotice] = useState('')

  // 用 reLaunch 保证从非 tab 页进入 tab 页；失败再回退 switchTab
  const goHome = (message:string) => {
    const inform=()=>Taro.showToast({title:message,icon:'none',duration:3200})
    Taro.reLaunch({ url: '/pages/index/index' }).then(inform).catch(() => {
      Taro.switchTab({ url: '/pages/index/index' }).then(inform)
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
      goHome(isNew ? '已创建独立账号，未合并其他账号' : '已登录微信绑定的账号')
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
      const result = await loginWithPassword(username, password, { bindWechat: true })
      goHome(result==='bound'?'已绑定微信，下次可用微信登录':
        result==='conflict'?'网页账号已登录，微信绑定冲突，未改绑':'网页账号已登录，未确认微信绑定')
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
        <View className="gate-title">{step==='choose'?'确认登录方式':step==='account'?'已有账号登录':'欢迎来到萌爪伴学'}</View>
        <View className="gate-note">{step==='choose'?'微信已绑定会直接登录，未绑定会创建独立账号，无法自动合并网页记录。':step==='account'?'用网页端的用户名和密码登录，同时尝试绑定当前微信。':'想同步网页记录？首次请用已有账号登录，绑定后就能用微信登录。'}</View>
        {step==='account'?<>
          <Input className="sf-input" placeholder="用户名" value={username} maxlength={10} onInput={e=>setUsername(e.detail.value)}/>
          <Input className="sf-input" placeholder="密码" password value={password} maxlength={16} onInput={e=>setPassword(e.detail.value)} onConfirm={()=>{if(!busy)onPasswordLogin()}}/>
          <AppButton loading={busy} onClick={onPasswordLogin}>登录并绑定微信</AppButton>
        </>:step==='choose'?<>
          <AppButton disabled={busy} onClick={()=>change('account')}>用网页账号登录</AppButton>
          <AppButton ghost loading={busy} onClick={onCreateWithWechat}>继续使用微信</AppButton>
        </>:<>
          <AppButton onClick={onWechatEntry}>微信登录</AppButton>
          <AppButton ghost onClick={()=>change('account')}>已有账号登录</AppButton>
        </>}
        {notice&&<View className="gate-error">{notice}</View>}
        {step!=='idle'&&!busy&&<View className="back" onClick={()=>change('idle')}>返回登录选择</View>}
      </View>
      <View className="sf-help-link" onClick={()=>setHelp(true)}>账号与同步说明</View>
      <View className="gate-bottom">和你一起，慢慢变好</View>
    </View>
    {help&&<HelpSheet title="怎样同步网页记录？" close={()=>setHelp(false)}>
      <View>登录同一个账号，待办、科目和专注记录可以在网页和小程序间同步。</View>
      <View>已有网页账号？先用原账号登录。绑定成功后，下次用微信就能回到这个账号。</View>
      <View>未绑定时继续使用微信会新建独立账号，旧记录不会自动合并。</View>
      <View className="sf-muted">小程序里的学习提醒和倒数日仅保存在本机。</View>
    </HelpSheet>}
  </View>
}
