import { useCallback, useEffect, useRef, useState } from 'react'
import { useDidHide, useDidShow } from '@tarojs/taro'
import { studyDay } from './study'

// Mounted inside an account-keyed component. Discard results from earlier visits.
export function useVisibleData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [failed, setFailed] = useState(false)
  const version = useRef(0)
  const active = useRef(false)
  const day = useRef(studyDay(Date.now()))
  const refresh = useCallback(async () => {
    const id = ++version.current
    day.current = studyDay(Date.now())
    setData(undefined)
    setFailed(false)
    try {
      const value = await load()
      if (id === version.current) setData(value)
    } catch {
      if (id === version.current) setFailed(true)
    }
  }, [load])
  const timer = useRef<ReturnType<typeof setInterval>>()
  const show = () => {
    if (active.current) return
    active.current = true
    void refresh()
    timer.current = setInterval(() => {
      if (studyDay(Date.now()) !== day.current) void refresh()
    }, 15000)
  }
  const hide = () => {
    clearInterval(timer.current)
    active.current = false
    version.current++
  }
  useDidShow(show)
  useDidHide(hide)
  useEffect(() => {
    show()
    return hide
  }, [refresh])
  return { data, failed, refresh }
}
