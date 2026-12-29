import { addDays, daysBetween, numberLabel, clock } from './date'
import type { AppData, Run } from './model'
import { monday } from './insights'

export type JournalPage = { data: AppData; today: string; save: (d: AppData) => Promise<boolean> }

export function weeklyTrend(runs: Run[], today: string) {
  const start = addDays(monday(today), -77)
  const weeks = Array.from({ length: 12 }, (_, i) => ({
    start: addDays(start, i * 7),
    km: 0,
    count: 0,
    seconds: 0,
  }))
  for (const r of runs) {
    if (r.date < start || r.date > today) continue
    const w = weeks[Math.floor(daysBetween(start, r.date) / 7)]
    w.km += r.km
    w.count++
    w.seconds += r.seconds
  }
  return weeks
}
export function monthlyGoals(runs: Run[], today: string) {
  const start = today.slice(0, 7) + '-01'
  const month = runs.filter((r) => r.date >= start && r.date <= today)
  return [
    {
      key: 'distance' as const,
      title: '25 km dalam sebulan',
      unit: 'km',
      target: 25,
      value: month.reduce((n, r) => n + r.km, 0),
    },
    {
      key: 'days' as const,
      title: '8 hari aktif',
      unit: 'hari',
      target: 8,
      value: new Set(month.map((r) => r.date)).size,
    },
    {
      key: 'longest' as const,
      title: '5 km sekali lari',
      unit: 'km',
      target: 5,
      value: month.reduce((n, r) => Math.max(n, r.km), 0),
    },
  ]
}
export function shoeTotals(data: AppData) {
  const totals = new Map((data.shoes ?? []).map((s) => [s.id, s.initial]))
  for (const r of data.runs)
    if (r.shoeId && totals.has(r.shoeId)) totals.set(r.shoeId, totals.get(r.shoeId)! + r.km)
  return (data.shoes ?? []).map((s) => ({ ...s, km: totals.get(s.id)! }))
}
export function publicStats(r: Run) {
  return (
    'Lari · ' +
    numberLabel(r.km, 2) +
    ' km · ' +
    clock(r.seconds) +
    ' · ' +
    clock(r.seconds / r.km) +
    '/km · Tempo'
  )
}
