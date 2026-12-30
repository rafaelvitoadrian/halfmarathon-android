import { bestWindow } from './routes'
import { addDays, weekday } from './date'
import { RACE_KM, type AppData, type Run } from './model'

export type Entry = Pick<Run, 'date' | 'km' | 'seconds' | 'rpe' | 'pain'> & { id?: string; gps?: boolean }
export const monday = (day: string) => addDays(day, -((weekday(day) + 6) % 7))
export const distances = [0.4, 1, 3, 5, 10, 15, RACE_KM, 42.195]

export function journal(data: AppData, today: string, includeRecords=true) {
  const days = new Map<string, Entry[]>()
  const records = new Map<number, Entry[]>()
  function add(entry: Entry & Pick<Run,'track'>) {
    if (entry.date > today) return
    const list = days.get(entry.date) ?? []
    list.push(entry)
    days.set(entry.date, list)
    if(!includeRecords)return
    // Accept the 21.1 km display rounding used in manual entries.
    const distance = entry.km === 21.1 ? RACE_KM : entry.km
    for (const d of distances) {
      const gps = entry.track && bestWindow(entry.track,d*1000)
      if (!gps && distance!==d) continue
      const results = records.get(d) ?? []
      results.push(gps ? { id:entry.id, date:entry.date, km:d, seconds:gps, gps:true, pain:entry.pain } : entry)
      records.set(d, results)
    }
  }
  data.runs.forEach(add)
  if (data.raceFinish) add({ date: data.profile.race, km: RACE_KM, seconds: data.raceFinish, pain: false })
  for (const results of records.values()) results.sort((a,b) => a.seconds - b.seconds || a.date.localeCompare(b.date))
  return { days, records, first: [...days.keys()].sort()[0] ?? today }
}

export function weekStats(days: Map<string, Entry[]>, start: string) {
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const entries = dates.flatMap(date => days.get(date) ?? [])
  let km = 0, seconds = 0, effort = 0, missing = 0
  for (const entry of entries) {
    km += entry.km
    seconds += entry.seconds
    if (entry.rpe === undefined) missing++
    else effort += entry.seconds / 60 * entry.rpe
  }
  return { start, dates, entries, km: +km.toFixed(4), seconds, effort: Math.round(effort), missing }
}
