import { useCallback, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'

import { api, ApiError } from '../../api/client'
import type { TaskCollection } from '../../api/types'
import { AppButton, Card, EmptyState, PageHeader } from '../../components/ui'

export default function CollectionsPage() {
  const [items, setItems] = useState<TaskCollection[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setItems(await api.listCollections())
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
      Taro.showToast({ title: '请输入集合名称', icon: 'none' })
      return
    }
    try {
      setLoading(true)
      await api.createCollection(value)
      setName('')
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '创建失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const rename = async (id: number) => {
    const value = editingName.trim()
    if (!value) {
      Taro.showToast({ title: '名称不能为空', icon: 'none' })
      return
    }
    try {
      setLoading(true)
      await api.renameCollection(id, value)
      setEditingId(null)
      await load()
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '重命名失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const remove = async (id: number) => {
    try {
      setLoading(true)
      await api.deleteCollection(id)
      setConfirmId(null)
      await load()
      Taro.showToast({ title: '已删除，任务转为未分组', icon: 'none' })
    } catch (err) {
      if (err instanceof ApiError && err.stale) return
      Taro.showToast({ title: (err as Error).message || '删除失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="sf-page">
      <PageHeader title="集合管理" subtitle="删除集合后，里面的任务会回到「未分组」" />

      <Card>
        <Input
          className="sf-input"
          placeholder="新集合名称"
          value={name}
          maxlength={20}
          onInput={(e) => setName(e.detail.value)}
        />
        <AppButton loading={loading} onClick={create}>
          新建集合
        </AppButton>
      </Card>

      <Card>
        {error ? <View className="sf-muted">{error}</View> : null}
        {!loading && !items.length ? <EmptyState text="还没有集合" /> : null}

        {items.map((item) => (
          <View key={item.id} className="sf-list-row">
            {editingId === item.id ? (
              <View className="sf-list-row__main">
                <Input
                  className="sf-input"
                  value={editingName}
                  maxlength={20}
                  onInput={(e) => setEditingName(e.detail.value)}
                />
                <View className="sf-list-row__actions">
                  <Text className="sf-link" onClick={() => setEditingId(null)}>
                    取消
                  </Text>
                  <Text className="sf-link" onClick={() => rename(item.id)}>
                    保存
                  </Text>
                </View>
              </View>
            ) : (
              <View className="sf-list-row__main">
                <Text className="sf-list-row__title">{item.name}</Text>
                <View className="sf-list-row__actions">
                  <Text
                    className="sf-link"
                    onClick={() => {
                      setEditingId(item.id)
                      setEditingName(item.name)
                      setConfirmId(null)
                    }}
                  >
                    重命名
                  </Text>
                  <Text className="sf-link sf-link--danger" onClick={() => setConfirmId(item.id)}>
                    删除
                  </Text>
                </View>
              </View>
            )}

            {confirmId === item.id ? (
              <View className="sf-confirm">
                <Text className="sf-muted">删除「{item.name}」？其中任务会转为未分组</Text>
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
