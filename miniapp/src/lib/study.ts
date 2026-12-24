import type { Session } from '../api/types'

const DAY = 86400000
const OFFSET = 8 * 3600000
// WeChat runtimes may not provide Intl with timezone support.
export const studyDay = (ms: number) => Math.floor((ms + OFFSET) / DAY)
const pad = (n: number) => String(n).padStart(2, '0')
export function studyTime(ms: number) {
  const d = new Date(ms + OFFSET)
  return (
    d.getUTCFullYear() +
    '/' +
    pad(d.getUTCMonth() + 1) +
    '/' +
    pad(d.getUTCDate()) +
    ' ' +
    pad(d.getUTCHours()) +
    ':' +
    pad(d.getUTCMinutes())
  )
}

export function summarize(events: Session[], now: number) {
  const today = studyDay(now)
  const weekday = new Date(today * DAY).getUTCDay()
  const monday = today - ((weekday + 6) % 7)
  const daily = new Map<number, number>()
  const bySubject = new Map<number | null, number>()
  let week = 0
  let total = 0
  const rows = events
    .flatMap((e) => {
      const at = e.occurredAt ?? e.timestamp
      if (
        e.deletedAt != null ||
        !Number.isFinite(at) ||
        at < 0 ||
        at > now ||
        !Number.isFinite(e.duration) ||
        e.duration <= 0
      )
        return []
      const day = studyDay(at)
      daily.set(day, (daily.get(day) || 0) + e.duration)
      total += e.duration
      if (day >= monday) week += e.duration
      if (day >= today - 6) {
        // Legacy subject lookup only. The visible pie uses focusItems.
        const key = e.subjectId ?? null
        bySubject.set(key, (bySubject.get(key) || 0) + e.duration)
      }
      return [{ ...e, at }]
    })
    .sort((a, b) => b.at - a.at || b.id - a.id)
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = today - 6 + i
    const d = new Date(day * DAY)
    return {
      day,
      label: i === 6 ? '今天' : d.getUTCMonth() + 1 + '/' + d.getUTCDate(),
      minutes: daily.get(day) || 0
    }
  })
  let streak = 0
  while (daily.has(today - streak)) streak++
  return {
    rows,
    total,
    week,
    streak,
    today: daily.get(today) || 0,
    days,
    seven: days.reduce((sum, d) => sum + d.minutes, 0),
    subjects: Array.from(bySubject.entries()).sort((a, b) => b[1] - a[1])
  }
}
