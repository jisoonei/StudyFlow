import {summarize, studyDay} from '../../lib/study'
import {totals, shortTime} from '../../lib/focusItems'
import { taskRequestId } from '../../lib/taskWrite'
import {takeStudy} from '../../lib/guideTransfer'
import { useAuth } from '../../lib/auth'
import { openFocus } from '../../lib/openFocus'
import { useCallback, useMemo, useRef, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { api, ApiError } from '../../api/client'
import {focusBusy} from '../../lib/timerRecovery'
import type { Subject, Task, TaskCollection } from '../../api/types'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'

type Tab = 'todo' | 'done'
type Filter = 'all' | 'ungrouped' | number

interface Draft {
  id?: number
  version?: string
  requestId?: string
  timerMode?: 'up'|'down'
  title: string
  plannedMinutes: string
  collectionId: number | null
}

const EMPTY_DRAFT: Draft = { title: '', plannedMinutes: '30', collectionId: null }

function isStale(err: unknown): boolean {
  return err instanceof ApiError && err.stale
}

export default function PlansPage() {
  const { username, isLoggedIn } = useAuth()
  return isLoggedIn && username
    ? <AccountPlans key={username} username={username} />
    : <View className="sf-page">请先登录</View>
}

function AccountPlans({ username }: { username: string }) {
  const {token}=useAuth()
  const [tab, setTab] = useState<Tab>('todo')
  const [filter, setFilter] = useState<Filter>('all')

  const [collections, setCollections] = useState<TaskCollection[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [counts,setCounts]=useState<ReturnType<typeof totals>>()
  const generation=useRef(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const saving = useRef(false)
  const [uncertain, setUncertain] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const collectionName = useMemo(() => {
    const map = new Map(collections.map((item) => [item.id, item.name]))
    return (id?: number | null) => (id ? map.get(id) || '未分组' : '未分组')
  }, [collections])

  const load = useCallback(async (status: Tab) => {
    const seq=++generation.current
    setLoading(true)
    setError('')
    try {
      const [collectionList, taskList,events] = await Promise.all([
        api.listCollections(),
        api.listTasks({ status }),status==="done"?api.getSessions().catch(()=>null):null
      ])

      if(seq!==generation.current)return
      const now=Date.now()
      setCounts(events?totals(summarize(events,now).rows,studyDay(now)):undefined)
      setCollections(collectionList)
      setTasks(taskList)
    } catch (err) {
      if (seq!==generation.current||isStale(err)) return
      setError((err as Error).message || '加载失败，请重试')
    } finally {
      if(seq===generation.current)setLoading(false)
    }
  }, [])

  useDidShow(() => {
    const study=takeStudy('plans',username,token)
    if(study?.minutes && !draft && !loading){
      setTab('todo')
      setFilter('all')
      setConfirmId(null)
      setDraft({...EMPTY_DRAFT,requestId:taskRequestId(),title:study.title,plannedMinutes:String(study.minutes)})
      void load('todo')
      setTimeout(()=>{void Taro.pageScrollTo({selector:'#guide-draft',duration:0})},160)
      return
    }
    if(study)Taro.showToast({title:'请先处理已有编辑，再试一次',icon:'none'})
    load(tab)
  })

  const switchTab = (key: Tab) => {
    setConfirmId(null);setTasks([]);setTab(key)
    setFilter('all')
    load(key)
  }

  const visibleTasks = useMemo(() => {
    if (filter === 'all') return tasks
    if (filter === 'ungrouped') return tasks.filter((task) => !task.collectionId)
    return tasks.filter((task) => task.collectionId === filter)
  }, [tasks, filter])

  const openCreate = () => !draft && setDraft({ ...EMPTY_DRAFT, requestId:taskRequestId(), collectionId: typeof filter === 'number' ? filter : null })

  const openEdit = (task: Task) => {
    if (draft || task.status === 'done') return
    setConfirmId(null)
    setDraft({
      id: task.id, version: task.version, timerMode:task.timerMode,
      title: task.title,
      plannedMinutes: String(task.plannedMinutes),
      collectionId: task.collectionId ?? null
    })
  }

  const locked = loading || uncertain || conflict
  const latest = !error && !loading && tasks.find(t => t.id === draft?.id)
  const closeDraft = () => {
    if (saving.current) return
    if (uncertain) void load(tab)
    setConflict(false)
    setUncertain(false)
    setDraft(null)
  }

  const saveDraft = async () => {
    if (!draft || loading || saving.current || conflict) return
    const title = draft.title.trim()
    const plannedMinutes = draft.timerMode==='up'?25:Number(draft.plannedMinutes)
    if (!title || !Number.isInteger(plannedMinutes) || plannedMinutes <= 0) {
      Taro.showToast({ title: '请填写标题和正整数分钟数', icon: 'none' })
      return
    }
    const input = { title, plannedMinutes, collectionId: draft.collectionId, timerMode: draft.timerMode ?? 'down' }
    saving.current = true
    setLoading(true)
    try {
      if (draft.id) {
        if (!draft.version) throw new ApiError(409, '缺少版本')
        await api.updateTask(draft.id, { ...input, expectedVersion: draft.version }, token)
      } else {
        if (!draft.requestId) throw new Error('请重新打开表单')
        await api.createTask({ ...input, clientRequestId: draft.requestId }, token)
      }
      setUncertain(false)
      setDraft(null)
      await load(tab)
    } catch (err) {
      if (isStale(err)) return
      if (err instanceof ApiError && (err.status === 409 || (draft.id && (err.status === 404 || (err.status === 400 && String(err.message).includes("已完成")))))) {
        setConflict(true)
        await load(tab)
        return
      }
      if (!draft.id && (!(err instanceof ApiError) || !err.status || err.status >= 500 || err.status === 408)) {
        setUncertain(true)
        return
      }
      Taro.showToast({ title: (err as Error).message || '保存失败', icon: 'none' })
    } finally {
      saving.current = false
      setLoading(false)
    }
  }

  const removeTask = async (id: number) => {
    try {
      setLoading(true)
      await api.deleteTask(id)
      setConfirmId(null)
      await load(tab)
    } catch (err) {
      if (isStale(err)) return
      Taro.showToast({ title: (err as Error).message || '删除失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  async function more(task:Task) {
    const items=task.status==='done'?['删除待办']:['编辑待办','设置提醒','完成并归档','删除待办']
    const result=await Taro.showActionSheet({itemList:items}).catch(()=>null)
    if(!result)return
    switch(items[result.tapIndex]){
      case '编辑待办':openEdit(task);break
      case '设置提醒':Taro.navigateTo({url:'/pages/hub/index?mode=bell&task='+task.id});break
      case '删除待办':setConfirmId(task.id);break
      case '完成并归档':
        if(focusBusy(username)){Taro.showToast({title:'请先结束计时',icon:'none'});return}
        try{await api.markDone(task.id);await load(tab)}
        catch{Taro.showToast({title:'未确认归档，请重试',icon:'none'})}
    }
  }
  async function restore(task:Task){
    try{await api.restoreTask(task);switchTab('todo')}
    catch{Taro.showToast({title:'恢复失败，请刷新重试',icon:'none'});await load(tab)}
  }
  const goFocus = (task: Task) => openFocus(username,task.id)

  return (
    <View className="sf-page plan-page">
      <View className="plan-heading">
      <PageHeader title="专注" />

      <View className="sf-toolbar">
        <View className="sf-chip" onClick={() => Taro.navigateTo({ url: '/pages/collections/index' })}>
          管理分组
        </View>
        <View className="sf-chip" onClick={()=>openFocus(username)}>{focusBusy(username)?'返回计时':'自由专注'}</View>
      </View>

      </View>
      <View className="sf-tabs">
        {(['todo', 'done'] as Tab[]).map((key) => (
          <View
            key={key}
            className={`sf-tab${tab === key ? ' sf-tab--active' : ''}`}
            onClick={() => switchTab(key)}
          >
            {key === 'todo' ? '待办' : '已归档'}
          </View>
        ))}
      </View>

      <View className="sf-chips">
        <View
          className={`sf-chip${filter === 'all' ? ' sf-chip--active' : ''}`}
          onClick={() => setFilter('all')}
        >
          全部
        </View>
        <View
          className={`sf-chip${filter === 'ungrouped' ? ' sf-chip--active' : ''}`}
          onClick={() => setFilter('ungrouped')}
        >
          未分组
        </View>
        {collections.map((item) => (
          <View
            key={item.id}
            className={`sf-chip${filter === item.id ? ' sf-chip--active' : ''}`}
            onClick={() => setFilter(item.id)}
          >
            {item.name}
          </View>
        ))}
      </View>

      {error ? (
        <Card>
          <View className="sf-muted">{error}</View>
          <AppButton ghost onClick={() => load(tab)}>
            重试
          </AppButton>
        </Card>
      ) : null}

      <Card>
        {loading && !visibleTasks.length ? <EmptyState text="加载中…" /> : null}
        {!loading && tab==='done' && !visibleTasks.length ? (
          <EmptyState text="暂无归档" />
        ) : null}

        {visibleTasks.map((task) => (
          <View key={task.id} className="sf-list-row">
            <View className="sf-list-row__main" onClick={() => openEdit(task)}>
              <Text className="sf-list-row__title">{task.title}</Text>
              <Text className="sf-muted">
                {task.status==='todo'?collectionName(task.collectionId)+' · '+(task.timerMode==='up'?'正向计时':task.plannedMinutes+' 分钟'):
                  (task.completedAt?new Date(studyDay(task.completedAt)*86400000).toISOString().slice(5).replace('-','/'):'')+
                  (counts?' · '+(counts.byTask.get(task.id)?.count??0)+' 次 · '+shortTime(counts.byTask.get(task.id)?.minutes??0):'')}
              </Text>
            </View>
            <View className="sf-list-row__actions">
              {task.status==='todo'?<Text className="sf-link begin-task" onClick={()=>goFocus(task)}>开始</Text>:
                <Text className="sf-link begin-task" onClick={()=>restore(task)}>恢复</Text>}
              <Text className="sf-link" style={{padding:'18rpx 8rpx'}} onClick={()=>more(task)}>•••</Text>
            </View>
            {confirmId === task.id ? (
              <View className="sf-confirm">
                <Text className="sf-muted">确认删除「{task.title}」？</Text>
                <View className="sf-list-row__actions">
                  <Text className="sf-link" onClick={() => setConfirmId(null)}>
                    取消
                  </Text>
                  <Text className="sf-link sf-link--danger" onClick={() => removeTask(task.id)}>
                    删除
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ))}

        {tab === 'todo' ? (
          <AppButton ghost onClick={openCreate}>
            ＋ 新建待办
          </AppButton>
        ) : null}
      </Card>

      {draft ? (
        <View id="guide-draft"><Card>
          <Text className="sf-title" style={{ fontSize: '30rpx' }}>
            {draft.id ? '编辑待办' : '新建待办'}
          </Text>
          <Input
            className="sf-input"
            placeholder="任务标题"
            value={draft.title}
            maxlength={40}
            disabled={locked}
            onInput={(e) => !locked && setDraft({ ...draft, title: e.detail.value })}
          />
          <View className="sf-chips">
            {(['up','down'] as const).map(m=><View key={m} className={'sf-chip'+((draft.timerMode??'down')===m?' sf-chip--active':'')}
              onClick={()=>!locked&&setDraft({...draft,timerMode:m})}>{m==='up'?'正向计时':'倒计时'}</View>)}
          </View>
          {draft.timerMode!=='up'&&<Input
            className="sf-input"
            type="number"
            placeholder="倒计时分钟数"
            value={draft.plannedMinutes}
            disabled={locked}
            onInput={(e) => !locked && setDraft({ ...draft, plannedMinutes: e.detail.value })}
          />}
          <View>分组（选填）</View>
          <View className="sf-chips">
            <View
              className={`sf-chip${draft.collectionId === null ? ' sf-chip--active' : ''}`}
              onClick={() => !locked && setDraft({ ...draft, collectionId: null })}
            >
              未分组
            </View>
            {collections.map((item) => (
              <View
                key={item.id}
                className={`sf-chip${draft.collectionId === item.id ? ' sf-chip--active' : ''}`}
                onClick={() => !locked && setDraft({ ...draft, collectionId: item.id })}
              >
                {item.name}
              </View>
            ))}
          </View>

          {uncertain && !conflict && <View>保存结果尚未确认。请重试同一笔提交，或关闭后先核对列表。</View>}
          {conflict ? <View>
            <View>未覆盖远端任务。请保留需要的内容，关闭后重新打开核对。</View>
            {latest && <View>当前记录 · {latest.title} · {latest.plannedMinutes} 分钟 · {collectionName(latest.collectionId)}</View>}
          </View> : <AppButton loading={loading} onClick={saveDraft}>
            {uncertain ? '重试保存' : '保存'}
          </AppButton>}
          <AppButton ghost onClick={closeDraft}>
            {conflict || uncertain ? '关闭草稿' : '取消'}
          </AppButton>
        </Card></View>
      ) : null}
    </View>
  )
}
