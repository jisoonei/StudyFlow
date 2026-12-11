import { useCallback, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { api, ApiError } from '../../api/client'
import type { Subject } from '../../api/types'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'

const PALETTE = ['#7C5CD6', '#F2A0B6', '#7BC7B0', '#F5C26B', '#8FB8F0', '#B9A6E8']

export default function SubjectsPage() {
  const [items, setItems] = useState<Subject[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [color, setColor] = useState(PALETTE[0])
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setItems(await api.listSubjects())
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      setError((err as Error).message || '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useDidShow(() => {
    load()
  })

  const create = async () => {
    const value = name.trim()
    if (!value) {
      Taro.showToast({ title: '请输入科目名称', icon: 'none' })
      return
    }
    try {
      setLoading(true)
      await api.createSubject(value, color)
      setName('')
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '创建失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id: number) => {
    try {
      setLoading(true)
      await api.deleteSubject(id)
      setConfirmId(null)
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '删除失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="sf-page">
      <PageHeader title="科目" subtitle="用于归类专注记录；本章暂不支持编辑名称" />

      <Card>
        <Input
          className="sf-input"
          placeholder="科目名称"
          value={name}
          maxlength={12}
          onInput={(e) => setName(e.detail.value)}
        />
        <View className="sf-chips">
          {PALETTE.map((item) => (
            <View
              key={item}
              className={`sf-color${color === item ? ' sf-color--active' : ''}`}
              style={{ background: item }}
              onClick={() => setColor(item)}
            />
          ))}
        </View>
        <AppButton loading={loading} onClick={create}>
          新建科目
        </AppButton>
      </Card>

      <Card>
        {error ? <View className="sf-muted">{error}</View> : null}
        {!loading && !items.length ? <EmptyState text="还没有科目" /> : null}

        {items.map((item) => (
          <View key={item.id} className="sf-list-row">
            <View className="sf-list-row__main">
              <View className="sf-row">
                <View className="sf-color" style={{ background: item.color }} />
                <Text className="sf-list-row__title">{item.name}</Text>
              </View>
            </View>
            <View className="sf-list-row__actions">
              <Text className="sf-link sf-link--danger" onClick={() => setConfirmId(item.id)}>
                删除
              </Text>
            </View>

            {confirmId === item.id ? (
              <View className="sf-confirm">
                <Text className="sf-muted">删除科目「{item.name}」？历史记录不会删除</Text>
                <View className="sf-list-row__actions">
                  <Text className="sf-link" onClick={() => setConfirmId(null)}>
                    取消
                  </Text>
                  <Text className="sf-link sf-link--danger" onClick={() => remove(item.id)}>
                    确认删除
                  </Text>
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </Card>
    </View>
  )
}
