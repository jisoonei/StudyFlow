import {takeStudy} from '../../lib/guideTransfer'
import { useEffect, useRef, useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'

import { AppButton, Card, PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { focusBusy } from '../../lib/timerRecovery'
import { focusTaskKey } from '../../lib/focusTask'
import { api, ApiError } from '../../api/client'
import type { Task } from '../../api/types'
import {
  claimTimer,
  elapsedOf,
  formatClock,
  makeClientId,
  releaseTimer,
  restoreTimerIfIdle
} from '../../lib/timer'
import {
  checkpoint,
  onTimerChange,
  onTimerStorageError,
  snapshot,
  storeTimer,
  type FocusMode,
  type FocusTimer
} from '../../lib/timerRecovery'

import SubjectField from '../../components/SubjectField'
import type {Subject} from '../../api/types'
interface FocusTask {
  subjectId?:number|null
  id: number
  title: string
}

interface AskRecord {
  owner: string
  mode: FocusMode
  description: string
  minutes: number
  seconds: number
  clientId: string
  subjectId?:number|null
  taskId: number | null
}

const MODE_OPTIONS: { value: FocusMode; label: string }[] = [
  { value: 'free', label: '自由专注' },
  { value: 'recite', label: '背诵' },
  { value: 'problems', label: '刷题' },
  { value: 'mock', label: '真题模拟' }
]

const DURATION_PRESETS = [25, 45, 60]
const MAX_DURATION = 180
const SHORT_THRESHOLD = 300 // < 5 分钟询问是否记录
const MIN_RECORD = 60 // < 1 分钟不记录

function clampDuration(value: number): number {
  return Math.max(1, Math.min(MAX_DURATION, Math.round(value)))
}

// 同一账号只允许一个保存中的专注记录，避免重复提交与互相覆盖。
const savingFocus = new Set<string>()

export default function FocusPage() {
  const { username, isLoggedIn } = useAuth()
  return isLoggedIn && username ? (
    <AccountFocus key={username} username={username} />
  ) : (
    <View className="sf-page">
      <PageHeader title="专注" subtitle="请先登录后开始计时" />
    </View>
  )
}

function AccountFocus({ username }: { username: string }) {
  const {token:guideToken}=useAuth()
  const owner = username
  const ownerRef = useRef(owner)
  ownerRef.current = owner

  const readTask = (): FocusTask | null => {
    const cached = Taro.getStorageSync(focusTaskKey(owner)) as FocusTask | ''
    return cached && typeof cached === 'object' && cached.id ? cached : null
  }
  const readTimer = (): FocusTimer | null => {
    const saved = snapshot(owner)
    return saved?.kind === 'focus' ? saved.timer : null
  }

  const [catalogReady,setCatalogReady]=useState(false)
  const [subjects,setSubjects]=useState<Subject[]>([])
  const [selected,select]=useState<number|null>(null)
  const [receipt,setReceipt]=useState('')
  const [task, setTask] = useState<FocusTask | null>(readTask)
  const [mode, setMode] = useState<FocusMode>('free')
  const [description, setDescription] = useState('')
  const [targetMin, setTargetMin] = useState<number | null>(25)
  const [customOpen, setCustomOpen] = useState(false)
  const [customMinutes, setCustomMinutes] = useState('25')
  const [timer, setTimer] = useState<FocusTimer | null>(readTimer)
  const [visible, setVisible] = useState(true)
  const [, forceTick] = useState(0)
  const [askRecord, setAskRecord] = useState<AskRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [storageError, setStorageError] = useState(false)

  const refresh = () => {
    setTask(readTask())
    setTimer(readTimer())
  }

  useDidShow(() => {
    setVisible(true)
    setCatalogReady(false)
    void api.listSubjects().then(items=>{
      if(owner!==ownerRef.current)return
      setCatalogReady(true)
      setSubjects(items)
      select(old=>items.some(s=>s.id===old)?old:null)
    }).catch(()=>{if(owner===ownerRef.current){setCatalogReady(true);Taro.showToast({title:'科目暂时无法读取',icon:'none'})}})
    const study=takeStudy('focus',owner,guideToken)
    if(study?.minutes){
      if(focusBusy(owner)||readTask()||askRecord||description.trim()){
        Taro.showToast({title:'保留原专注设置，未替换',icon:'none'})
      }else{
        setDescription(study.title)
        setTargetMin(study.minutes)
        setCustomMinutes(String(study.minutes))
        setCustomOpen(false)
      }
    }
    refresh()
    checkAutoFinish()
  })
  useDidHide(() => setVisible(false))

  useEffect(() => {
    const off1 = onTimerChange(() => setTimer(readTimer()))
    const off2 = onTimerStorageError(() => setStorageError(true))
    return () => {
      off1()
      off2()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 每秒刷新 + 倒计时到点自动结束（仅页面可见时跑 interval；后台用墙钟差值补算）
  useEffect(() => {
    if (!timer || timer.resumedAt === null || !visible) return
    const iv = setInterval(() => {
      forceTick((n) => n + 1)
      checkAutoFinish()
    }, 1000)
    return () => clearInterval(iv)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer, visible])

  const currentFocus = (): FocusTimer | null => {
    const saved = snapshot(owner)
    return saved?.kind === 'focus' ? saved.timer : null
  }

  const saveFocus = (next: FocusTimer | null) => {
    storeTimer(owner, next ? { kind: 'focus', timer: next } : null)
    releaseTimer('focus', owner)
  }

  const checkAutoFinish = () => {
    const f = currentFocus()
    if (f && f.resumedAt !== null && f.targetSec !== null && elapsedOf(f.accumulatedSec, f.resumedAt) >= f.targetSec) {
      finishFocus(true)
    }
  }

  const startFocus = () => {
    if (focusBusy(owner)) {
      Taro.showToast({ title: '已有进行中的计时，请先结束它', icon: 'none' })
      return
    }
    if (!claimTimer('focus', owner)) {
      Taro.showToast({ title: '已有进行中的计时，请先结束它', icon: 'none' })
      return
    }
    setReceipt('')
    saveFocus({
      subjectId:task?task.subjectId??null:selected,
      mode,
      clientId: makeClientId(),
      description: description.trim(),
      targetSec: targetMin ? targetMin * 60 : null,
      accumulatedSec: 0,
      resumedAt: Date.now()
    })
    setTimer(currentFocus())
  }

  const pauseFocus = () => {
    const f = currentFocus()
    if (!f || f.clientId !== timer?.clientId || f.resumedAt === null) return
    saveFocus({
      ...f,
      accumulatedSec: elapsedOf(f.accumulatedSec, f.resumedAt),
      resumedAt: null
    })
    setTimer(currentFocus())
  }

  const resumeFocus = () => {
    const f = currentFocus()
    if (!f || f.clientId !== timer?.clientId || f.resumedAt !== null) return
    saveFocus({ ...f, resumedAt: Date.now() })
    setTimer(currentFocus())
  }

  const notify = (title: string) => {
    if (ownerRef.current !== owner) return
    Taro.showToast({ title, icon: 'none', duration: 2500 })
  }

  const recordFocus = async (rec: AskRecord) => {
    if (savingFocus.has(owner)) return
    const f = snapshot(owner)
    if (!f || f.kind !== 'focus' || f.timer.clientId !== rec.clientId) return
    savingFocus.add(owner)
    setSaving(true)
    const clear = checkpoint(owner, {
      kind: 'focus',
      timer: {
        mode: rec.mode,
        description: rec.description,
        targetSec: null,
        accumulatedSec: rec.seconds,
        resumedAt: null,
        subjectId:rec.subjectId, clientId: rec.clientId
      }
    })
    const restore = (): boolean =>
      restoreTimerIfIdle(
        'focus',
        owner,
        () => snapshot(owner) !== null,
        () => {
          saveFocus({
            mode: rec.mode,
            description: rec.description,
            targetSec: null,
            accumulatedSec: rec.seconds,
            resumedAt: null,
            subjectId:rec.subjectId, clientId: rec.clientId
          })
          if (ownerRef.current === owner) setTimer(currentFocus())
        }
      )
    const succeed = (message: string, id=rec.subjectId, minutes=rec.minutes) => {
      clear()
      saveFocus(null)
      if (ownerRef.current === owner) {
        setTimer(null)
        const label=subjects.find(s=>s.id===id)?.name
        setReceipt(label ? '本次专注 '+minutes+' 分钟，已计入「'+label+'」' : '已记录 '+minutes+' 分钟')
        notify(message)
      }
    }
    try {
      if (ownerRef.current !== owner) {
        // 已切换账号：把时长留在原账号快照下，等原账号回来重试，不写新会话
        clear()
        restore()
        return
      }
      if (rec.taskId !== null) {
        // 关联任务：服务端 complete 同事务写入学习事件（clientId=task:{id} 去重）
        const done=await api.completeTask(rec.taskId, rec.seconds)
        // 任务已完成，清掉关联，避免下次重复尝试完成
        Taro.removeStorageSync(focusTaskKey(owner))
        if (ownerRef.current === owner) setTask(null)
        succeed("已记录，任务完成！",done.subjectId===undefined?rec.subjectId:done.subjectId,done.actualMinutes??rec.minutes)
        return
      }
      const notes = rec.description.trim() ? `${modeLabel(rec.mode)}：${rec.description.trim()}` : modeLabel(rec.mode)
      await api.addSession(rec.subjectId??null, rec.minutes, notes, rec.clientId)
      succeed(`已记录 ${rec.minutes} 分钟专注`)
    } catch (err) {
      clear()
      if (err instanceof ApiError && err.stale) {
        // 迟到响应：账号已切换，结果丢弃；时长已由 checkpoint 留在原账号
        restore()
        return
      }
      // 响应可能已提交但丢失（400/网络等）：关联任务回查任务状态与历史，确认后不再重复
      if (rec.taskId !== null) {
        try {
          const [all, sessions] = await Promise.all([api.listTasks({}), api.getSessions()])
          const done = (all as Task[]).some((t) => t.id === rec.taskId && t.status === 'done')
          const written = sessions.find((s) => s.taskId === rec.taskId)
          if (done && written) {
            Taro.removeStorageSync(focusTaskKey(owner))
            if (ownerRef.current === owner) setTask(null)
            succeed('已确认任务完成，学习记录已保存',written.subjectId??null,written.duration)
            return
          }
        } catch {
          // 回查也失败，落到下面的失败恢复
        }
      }
      const restored = restore()
      if (ownerRef.current === owner) {
        notify(
          err instanceof ApiError && err.status === 401
            ? '登录已失效，已保留本次时长，重新登录后可重试'
            : restored
              ? '记录失败，已保留本次时长，可点「结束」重试'
              : '记录失败，已开始新的计时，本次时长未保留'
        )
      }
    } finally {
      clear()
      savingFocus.delete(owner)
      if (ownerRef.current === owner) setSaving(false)
    }
  }

  const finishFocus = (auto = false) => {
    if (savingFocus.has(owner)) {
      if (!auto) notify('正在保存上一条记录，请稍后再结束')
      return
    }
    const f = currentFocus()
    if (!f || f.clientId !== timer?.clientId) return
    const elapsed = elapsedOf(f.accumulatedSec, f.resumedAt)
    // 倒计时封顶：恢复/迟到时已超过目标也只记目标时长；正计时不封顶
    const seconds = Math.max(1, Math.min(elapsed, f.targetSec ?? elapsed))
    const clientId = f.clientId
    const linked = readTask()
    setTimer(null)
    if (auto) {
      try {
        Taro.vibrateShort?.({ type: 'medium' })
      } catch {
        // 震动不可用忽略
      }
    }
    if (seconds < MIN_RECORD) {
      saveFocus(null)
      notify('时间过短，本次不予记录')
      return
    }
    const minutes = Math.max(1, Math.round(seconds / 60))
    if (seconds < SHORT_THRESHOLD) {
      // 保留暂停快照，等用户确认；不记录则丢弃
      saveFocus({ ...f, accumulatedSec: seconds, resumedAt: null })
      setAskRecord({
        owner,
        mode: f.mode,
        description: f.description,
        minutes,
        seconds,
        clientId,
        subjectId:f.subjectId, taskId: linked ? linked.id : null
      })
      return
    }
    void recordFocus({
      owner,
      mode: f.mode,
      description: f.description,
      minutes,
      seconds,
      clientId,
      subjectId:f.subjectId, taskId: linked ? linked.id : null
    })
  }

  const clearTaskLink = () => {
    if(focusBusy(owner))return
    Taro.removeStorageSync(focusTaskKey(owner))
    setTask(null)
  }

  const cancelAskRecord = () => {
    const current = currentFocus()
    if (askRecord && current?.clientId === askRecord.clientId && current.resumedAt === null) {
      saveFocus(null)
    }
    setAskRecord(null)
  }

  const runningElapsed = timer ? elapsedOf(timer.accumulatedSec, timer.resumedAt) : 0
  const displaySec = timer
    ? timer.targetSec !== null
      ? Math.max(0, timer.targetSec - runningElapsed)
      : runningElapsed
    : 0

  const chooseDuration = (value: number) => setTargetMin(clampDuration(value))

  return (
    <View className="sf-page">
      <PageHeader title="专注" subtitle="计时与学习记录" />

      {storageError ? (
        <View className="sf-focus-warn">本地存储不可用，计时可能无法在退出后恢复。</View>
      ) : null}

      {receipt&&!timer&&<View className="sf-row" onClick={()=>Taro.navigateTo({url:'/pages/subjects/index'})}>
        <Text className="sf-receipt">{receipt}</Text><Text className="sf-link" style={{flexShrink:0}}>查看本周分布 ›</Text></View>}
      {/* 关联任务 */}
      <Card>
        {task ? (
          <View className="sf-focus-linked">
            <View className="sf-row">
              <Text className="sf-muted">关联任务 · {subjects.find(s=>s.id===task.subjectId)?.name||'未选科目'}</Text>
              {!timer&&!saving&&<Text className="sf-link" onClick={clearTaskLink}>
                取消关联
              </Text>}
            </View>
            <Text className="sf-focus-linked__title">{task.title}</Text>
            <Text className="sf-muted">本次专注结束时将完成该任务并记入学习记录</Text>
          </View>
        ) : (
          timer?<Text className="sf-muted">{subjects.find(s=>s.id===timer.subjectId)?.name||'独立专注'}</Text>:
          <SubjectField key={owner} ready={catalogReady} owner={owner} items={subjects} value={selected} onChange={select} onCreated={item=>setSubjects(rows=>[...rows,item])}/>
        )}
      </Card>

      {timer ? (
        /* 进行中 */
        <Card>
          <View className="sf-focus-running">
            <Text className="sf-focus-mode-label">{modeLabel(timer.mode)}</Text>
            {timer.description ? <Text className="sf-focus-desc">{timer.description}</Text> : null}
            <View
              className="sf-focus-ring"
              style={
                timer.targetSec
                  ? {
                      background: `conic-gradient(#7C5CD6 ${Math.min(1, runningElapsed / timer.targetSec) * 360}deg, #EFE9FB 0deg)`
                    }
                  : undefined
              }
            >
              <View className="sf-focus-ring__inner">
                <Text className="sf-focus-ring__hint">
                  {timer.resumedAt === null ? '已暂停' : timer.targetSec ? '剩余时间' : '已专注'}
                </Text>
                <Text className="sf-focus-ring__clock">{formatClock(displaySec)}</Text>
                {timer.targetSec ? (
                  <Text className="sf-focus-ring__sub">共 {timer.targetSec / 60} 分钟</Text>
                ) : null}
              </View>
            </View>
            <View className="sf-focus-actions">
              <AppButton ghost onClick={timer.resumedAt === null ? resumeFocus : pauseFocus}>
                {timer.resumedAt === null ? '继续' : '暂停'}
              </AppButton>
              <AppButton onClick={() => finishFocus(false)}>结束</AppButton>
            </View>
          </View>
        </Card>
      ) : (
        /* 设置中 */
        <>
          <Card>
            <Text className="sf-focus-section">计时方式</Text>
            <View className="sf-tabs">
              <View
                className={`sf-tab${targetMin !== null ? ' sf-tab--active' : ''}`}
                onClick={() => chooseDuration(targetMin ?? 25)}
              >
                倒计时
              </View>
              <View
                className={`sf-tab${targetMin === null ? ' sf-tab--active' : ''}`}
                onClick={() => setTargetMin(null)}
              >
                正计时
              </View>
            </View>

            {targetMin !== null ? (
              <>
                <View className="sf-focus-clock">
                  <Text className="sf-focus-clock__value">{formatClock(targetMin * 60)}</Text>
                  <Text className="sf-focus-clock__sub">计划专注时长（1–{MAX_DURATION} 分钟）</Text>
                </View>
                <View className="sf-chips">
                  {DURATION_PRESETS.map((m) => (
                    <View
                      key={m}
                      className={`sf-chip${targetMin === m ? ' sf-chip--active' : ''}`}
                      onClick={() => chooseDuration(m)}
                    >
                      {m} 分钟
                    </View>
                  ))}
                  <View
                    className={`sf-chip${customOpen ? ' sf-chip--active' : ''}`}
                    onClick={() => {
                      setCustomMinutes(String(targetMin))
                      setCustomOpen((v) => !v)
                    }}
                  >
                    自定义
                  </View>
                </View>
                {customOpen ? (
                  <View className="sf-focus-custom">
                    <Input
                      className="sf-input"
                      type="number"
                      value={customMinutes}
                      onInput={(e) => setCustomMinutes(e.detail.value)}
                      placeholder={`1–${MAX_DURATION}`}
                    />
                    <AppButton
                      ghost
                      onClick={() => {
                        const n = Number(customMinutes)
                        if (!Number.isInteger(n) || n < 1 || n > MAX_DURATION) {
                          notify(`请输入 1–${MAX_DURATION} 的整数`)
                          return
                        }
                        chooseDuration(n)
                        setCustomOpen(false)
                      }}
                    >
                      确认时长
                    </AppButton>
                  </View>
                ) : null}
              </>
            ) : (
              <View className="sf-focus-clock">
                <Text className="sf-focus-clock__value">00:00</Text>
                <Text className="sf-focus-clock__sub">正向计时，由你决定何时结束</Text>
              </View>
            )}
          </Card>

          <Card>
            <Text className="sf-focus-section">学习模式</Text>
            <View className="sf-chips">
              {MODE_OPTIONS.map((m) => (
                <View
                  key={m.value}
                  className={`sf-chip${mode === m.value ? ' sf-chip--active' : ''}`}
                  onClick={() => setMode(m.value)}
                >
                  {m.label}
                </View>
              ))}
            </View>
            <Input
              className="sf-input"
              value={description}
              onInput={(e) => setDescription(e.detail.value)}
              placeholder="专注描述（选填）"
              maxlength={60}
            />
            <AppButton loading={saving} onClick={startFocus}>
              开始专注
            </AppButton>
          </Card>
        </>
      )}

      {/* 1~5 分钟询问是否记录 */}
      {askRecord ? (
        <View className="sf-modal">
          <View className="sf-modal__mask" onClick={cancelAskRecord} />
          <View className="sf-modal__panel">
            <Text className="sf-modal__title">记录这次专注？</Text>
            <Text className="sf-modal__desc">
              本次专注 {askRecord.minutes} 分钟
              {askRecord.taskId !== null ? '，将完成关联任务并记入学习记录' : '，记入历史记录'}
              。是否确认？
            </Text>
            <View className="sf-modal__actions">
              <AppButton ghost onClick={cancelAskRecord}>
                不记录
              </AppButton>
              <AppButton onClick={() => { const rec = askRecord; setAskRecord(null); void recordFocus(rec) }}>
                记录
              </AppButton>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  )
}

function modeLabel(m: FocusMode): string {
  return MODE_OPTIONS.find((x) => x.value === m)?.label ?? '专注'
}
