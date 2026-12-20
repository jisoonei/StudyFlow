import otter from "../../assets/peek.webp"
import { useState, useRef } from 'react'
import { View, Text, Input, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'

import { api } from '../../api/client'
import { AppButton, Card, PageHeader } from '../../components/ui'
import { Links } from '../hub/Links'
import { useAuth } from '../../lib/auth'
import { useVisibleData } from '../../lib/useVisibleData'

export default function ProfilePage() {
  const { username, token, isLoggedIn, logout } = useAuth()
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
      await api.bindWechat(code, token)
      Taro.showToast({ title: '绑定成功', icon: 'success' })
    } catch (err) {
      const status = (err as { status?: number }).status
      const message =
        status === 401 ? '登录已过期，请重新登录' : (err as Error).message || '微信绑定失败，请稍后重试'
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
    <View className="sf-page sf-study">
      <View className="profile-hero"><PageHeader title="我的" subtitle={isLoggedIn ? `当前账号：${username}` : '尚未登录'} /><Image className="home-pal" src={otter} mode="aspectFit"/></View>

      {token && <Links />}
      {token && <Personal key={token} token={token} username={username} />}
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
    </View>
  )
}

async function loadPersonal() {
  const [profile, goal] = await Promise.all([api.getProfile(), api.getGoal()])
  return { profile, goal }
}

function Personal({ token, username }: { token: string; username: string }) {
  const { data, failed, refresh } = useVisibleData(loadPersonal)
  const [edit, setEdit] = useState<'profile' | 'goal' | null>(null)
  const [name, setName] = useState('')
  const [signature, setSignature] = useState('')
  const [minutes, setMinutes] = useState('')
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const [error, setError] = useState('')
  const save = async () => {
    if (!edit || saving.current) return
    if (edit === 'profile' && !name.trim()) return setError('请填写昵称')
    if (
      edit === 'goal' &&
      (!/^\d+$/.test(minutes) || Number(minutes) < 1 || Number(minutes) > 2147483647)
    )
      return setError('请填写有效的正整数分钟数')
    saving.current = true
    setBusy(true)
    setError('')
    try {
      if (edit === 'goal') await api.updateGoal(Number(minutes), token)
      else await api.updateProfile({ name: name.trim(), signature: signature.trim() }, token)
      setEdit(null)
      await refresh()
    } catch {
      setError('暂时无法确认保存结果，请检查网络后重试')
    } finally {
      saving.current = false
      setBusy(false)
    }
  }
  if (!data)
    return (
      <Card>
        {failed ? (
          <AppButton ghost onClick={refresh}>
            读取失败，点击重试
          </AppButton>
        ) : (
          <Text className="sf-muted">正在读取资料…</Text>
        )}
      </Card>
    )
  return (
    <Card>
      {edit ? (
        <>
          {edit === 'profile' ? (
            <>
              <Text>个人资料</Text>
              <Input
                className="sf-input"
                placeholder="昵称"
                maxlength={50}
                value={name}
                onInput={(e) => setName(e.detail.value)}
              />
              <Input
                className="sf-input"
                placeholder="个性签名"
                maxlength={255}
                value={signature}
                onInput={(e) => setSignature(e.detail.value)}
              />
            </>
          ) : (
            <>
              <Text>每日目标 · 分钟</Text>
              <Input
                className="sf-input"
                placeholder="每天想学多少分钟"
                type="number"
                maxlength={10}
                value={minutes}
                onInput={(e) => setMinutes(e.detail.value)}
              />
            </>
          )}
          {error && <View className="study-line">{error}</View>}
          <AppButton loading={busy} onClick={save}>
            保存
          </AppButton>
          <AppButton ghost disabled={busy} onClick={() => setEdit(null)}>
            取消
          </AppButton>
        </>
      ) : (
        <>
          <View className="sf-row">
            <Text className="study-title">
              {data.profile?.avatar} {data.profile?.name || username}
            </Text>
            <Text
              className="study-link"
              onClick={() => {
                setName(data.profile?.name || username)
                setSignature(data.profile?.signature || '')
                setError('')
                setEdit('profile')
              }}
            >
              编辑资料
            </Text>
          </View>
          <View className="sf-muted">{data.profile?.signature || '还没有填写个性签名'}</View>
          <View
            className="sf-row study-line"
            onClick={() => {
              setMinutes(data.goal ? String(data.goal.dailyMinutes) : '')
              setError('')
              setEdit('goal')
            }}
          >
            <Text>每日目标</Text>
            <Text className="study-link">
              {data.goal ? data.goal.dailyMinutes + ' 分钟' : '设置目标'} ›
            </Text>
          </View>
          <View
            className="sf-row study-line"
            onClick={() => Taro.navigateTo({ url: '/pages/history/index' })}
          >
            <Text>学习统计与历史</Text>
            <Text className="study-link">查看 ›</Text>
          </View>
        </>
      )}
    </Card>
  )
}
