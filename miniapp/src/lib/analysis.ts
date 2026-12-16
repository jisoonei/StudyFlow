import type { Subject, Task } from '../api/types'
import { studyDay, summarize } from './study'
import { buildAchievements } from './achievements'

export function analyze(stats: ReturnType<typeof summarize>, subjects: Subject[], tasks: Task[] | null, now: number) {
  const today = studyDay(now)
  const monday = today - ((new Date(today * 86400000).getUTCDay() + 6) % 7)
  const days = new Set<number>()
  const subjectsById = new Map(subjects.map(s => [s.id,s]))
  const groups = new Map<string,{key:string;name:string;color:string;minutes:number}>()
  const periods = ['上午','下午','晚上','深夜'].map(name => ({name,count:0}))
  let count = 0
  for (const row of stats.rows) {
    const day = studyDay(row.at)
    days.add(day)
    if (day < monday) continue
    const hour = new Date(row.at + 28800000).getUTCHours()
    periods[(Math.floor(hour / 6) + 3) % 4].count++
    count++
    const subject = row.subjectId == null ? undefined : subjectsById.get(row.subjectId)
    const kind = row.subjectId != null ? 'missing' : row.taskId != null ? 'task' : 'free'
    const key = subject ? String(subject.id) : kind
    const name = subject?.name ?? {missing:'已删除或未知科目', task:'任务学习（未归科）',free:'自由专注'}[kind]
    const color = subject && /^#[0-9a-f]{6}$/i.test(subject.color) ? subject.color :
      {missing:'#E9E7F3',task:'#FFD6E4',free:'#CDB8F5'}[kind]
    const group = groups.get(key) || {key,name,color,minutes:0}
    group.minutes += row.duration
    groups.set(key,group)
  }
  let longestStreak = 0
  for (const day of days) {
    if (days.has(day - 1)) continue
    let end = day + 1
    while (days.has(end)) end++
    longestStreak = Math.max(longestStreak,end-day)
  }
  const completedTasks = new Set(tasks?.filter(t => t.status==='done' && t.completedAt != null &&
    Number.isFinite(t.completedAt) && t.completedAt<=now).map(t=>t.id)).size
  const badges = buildAchievements({longestStreak,studyDays:days.size,minutes:stats.total,completedTasks})
    .filter(b => tasks !== null || b.kind !== 'tasks')
  return {periods,count,groups:[...groups.values()].sort((a,b)=>b.minutes-a.minutes),badges,partial:tasks===null}
}
