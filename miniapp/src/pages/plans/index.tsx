import { taskRequestId } from '../../lib/taskWrite'
import {takeStudy} from '../../lib/guideTransfer'
import { useAuth } from '../../lib/auth'
import { openFocus } from '../../lib/openFocus'
import { useCallback, useMemo, useRef, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { api, ApiError } from '../../api/client'
import SubjectField from '../../components/SubjectField'
import type { Subject, Task, TaskCollection } from '../../api/types'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'

type Tab = 'todo' | 'done'
type Filter = 'all' | 'ungrouped' | number

interface Draft {
  id?: number
  version?: string
  requestId?: string
  subjectId?: number|null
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
  const [subjects,setSubjects]=useState<Subject[]>([])
  const [collections, setCollections] = useState<TaskCollection[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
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
    setLoading(true)
    setError('')
    try {
      const [collectionList, taskList, catalog] = await Promise.all([
        api.listCollections(),
        api.listTasks({ status }), api.listSubjects()
      ])
      setSubjects(catalog)
      setCollections(collectionList)
      setTasks(taskList)
    } catch (err) {
      if (isStale(err)) return
      setError((err as Error).message || '加载失败，请重试')
    } finally {
      setLoading(false)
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
    setTab(key)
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
      id: task.id, version: task.version, subjectId:task.subjectId,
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
    const plannedMinutes = Number(draft.plannedMinutes)
    if (!title || !Number.isInteger(plannedMinutes) || plannedMinutes <= 0) {
      Taro.showToast({ title: '请填写标题和正整数分钟数', icon: 'none' })
      return
    }
    const input = { title, plannedMinutes, collectionId: draft.collectionId, subjectId: draft.subjectId ?? null }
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

  const goFocus = (task: Task) => openFocus(username,task.id)

  return (
    <View className="sf-page plan-page">
      <View className="plan-heading">
      <PageHeader title="学习计划" subtitle="待办、集合与任务" />

      <View className="sf-toolbar">
        <View className="sf-chip" onClick={() => Taro.navigateTo({ url: '/pages/collections/index' })}>
          管理集合
        </View>
        <View className="sf-chip" onClick={() => Taro.navigateTo({ url: '/pages/subjects/index' })}>
          科目
        </View>
      </View>

      </View>
      <View className="sf-tabs">
        {(['todo', 'done'] as Tab[]).map((key) => (
          <View
            key={key}
            className={`sf-tab${tab === key ? ' sf-tab--active' : ''}`}
            onClick={() => switchTab(key)}
          >
            {key === 'todo' ? '待办' : '已完成'}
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
        {!loading && !visibleTasks.length ? (
          <EmptyState text={tab === 'todo' ? '还没有待办，先建一个吧' : '暂无已完成任务'} />
        ) : null}

        {visibleTasks.map((task) => (
          <View key={task.id} className="sf-list-row">
            <View className="sf-list-row__main" onClick={() => openEdit(task)}>
              <Text className="sf-list-row__title">{task.title}</Text>
              <Text className="sf-muted">
                {collectionName(task.collectionId)}{task.subjectId ? " · "+(subjects.find(s=>s.id===task.subjectId)?.name||"未归科"):""} · 预计 {task.plannedMinutes} 分钟
                {task.status === 'done' ? ' · 已完成（不可编辑）' : ''}
              </Text>
            </View>

            {task.status === 'todo' ? (
              <View className="sf-list-row__actions">
                <Text className="sf-link" onClick={()=>Taro.navigateTo({url:'/pages/hub/index?mode=bell&task='+task.id})}>提醒</Text>
                <Text className="sf-link" onClick={() => setConfirmId(task.id)}>
                  删除
                </Text>
                <Text className="sf-link begin-task" onClick={() => goFocus(task)}>
                  去专注
                </Text>
              </View>
            ) : null}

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
            ＋ 新建任务
          </AppButton>
        ) : null}
      </Card>

      {draft ? (
        <View id="guide-draft"><Card>
          <Text className="sf-title" style={{ fontSize: '30rpx' }}>
            {draft.id ? '编辑任务' : '新建任务'}
          </Text>
          <Input
            className="sf-input"
            placeholder="任务标题"
            value={draft.title}
            maxlength={40}
            disabled={locked}
            onInput={(e) => !locked && setDraft({ ...draft, title: e.detail.value })}
          />
          <Input
            className="sf-input"
            type="number"
            placeholder="预计分钟数"
            value={draft.plannedMinutes}
            disabled={locked}
            onInput={(e) => !locked && setDraft({ ...draft, plannedMinutes: e.detail.value })}
          />
          <View>集合（选填） · 这件事属于哪个计划？</View>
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

          {locked ? <View>科目 · {subjects.find(s=>s.id===draft.subjectId)?.name || '未选或已移除'}</View> : <SubjectField owner={username||''} items={subjects} value={draft.subjectId}
            onCreated={item=>setSubjects(rows=>[...rows,item])}
            onChange={subjectId=>setDraft(prev=>prev?{...prev,subjectId}:null)}/> }
          {uncertain && !conflict && <View>保存结果尚未确认。请重试同一笔提交，或关闭后先核对列表。</View>}
          {conflict ? <View>
            <View>未覆盖远端任务。请保留需要的内容，关闭后重新打开核对。</View>
            {latest && <View>当前记录 · {latest.title} · {latest.plannedMinutes} 分钟 · {collectionName(latest.collectionId)} · {subjects.find(s=>s.id===latest.subjectId)?.name || '未选科目'}</View>}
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
