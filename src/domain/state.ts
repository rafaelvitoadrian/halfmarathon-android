import { addDays, daysBetween, weekIndex } from './date'
import { appSchema, DEFAULT_COT, DEFAULT_START, RACE_KM, type AppData, type Profile, type Run, type Session, type Week, type Phase, phaseInfo } from './model'
import { generatePlan } from './plan'
import { defaultTraining, trainingRules, type TrainingConfig } from './config'

export const STORAGE_KEY = 'tempo-half-marathon-v1'

export function emptyData(profile: Profile, preferences?: Pick<AppData, 'theme' | 'reduceMotion' | 'followSystem'>): AppData {
  return {
    version: 1, demo: false, profile, training: defaultTraining, runs: [], tests: [], skipped: [], restarts: [], reducedWeeks: [],
    adaptDismissed: '', raceFinish: null, followSystem: preferences?.followSystem ?? true, theme: preferences?.theme ?? 'light', reduceMotion: preferences?.reduceMotion ?? false,
  }
}

export function demoData(): AppData {
  const data = emptyData({
    name: 'Raka', start: DEFAULT_START, race: addDays(DEFAULT_START, 32 * 7 - 1), fiveK: 2700, cot: DEFAULT_COT, days: 3, longDay: 0,
  })
  const weeks = generatePlan(data).slice(0, 6)
  const scheduled = weeks.flatMap(week => week.sessions.filter(session => session.km > 0 && session.date < '2027-01-22'))
  const runs = scheduled.map((session, index): Run => ({
    id: 'demo-' + index, sessionId: session.id, date: session.date,
    km: session.km, seconds: session.kind === 'test' ? 2610 : Math.round(session.km * (620 - index * 3 + index % 3 * 7)),
    rpe: index % 3 + 3, pain: false, nonstop: index >= 5, retest: session.kind === 'test',
    notes: index % 4 === 0 ? 'Ritme terasa nyaman. Kaki masih segar setelah selesai.' : '',
  }))
  return { ...data, demo: true, runs, tests: runs.filter(run => run.retest).map(({ id, date, seconds }) => ({ id, date, seconds })) }
}

export function loadData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = appSchema.safeParse(JSON.parse(saved))
      if (parsed.success) return parsed.data
    }
  } catch {
    return demoData()
  }
  return demoData()
}

export const runsFor = (week: Week) => week.sessions.filter(session => session.km > 0)
// Runs and plans are immutable snapshots. Keep their indexes only while the snapshot is live.
const runIndexes = new WeakMap<Run[], Map<string, Run>>()
const planIndexes = new WeakMap<Week[], Map<string, Session>>()
const checkIndexes = new WeakMap<string[], Set<string>>()

export function runFor(data: AppData, session: Session) {
  let index = runIndexes.get(data.runs)
  if (!index) {
    index = new Map()
    for (const run of data.runs) if (run.sessionId) index.set(run.sessionId, run)
    runIndexes.set(data.runs, index)
  }
  return index.get(session.id)
}

export function checkedManually(data: AppData, id: string) {
  const checks = data.checkedSessions
  if (!checks?.length) return false
  let index = checkIndexes.get(checks)
  if (!index) {
    index = new Set(checks)
    checkIndexes.set(checks, index)
  }
  return index.has(id)
}

export const isDone = (data: AppData, session: Session) =>
  session.kind === 'race' ? data.raceFinish !== null : checkedManually(data, session.id) || !!runFor(data, session)

// A check records attendance only. Distance, pace and test results always come from actual logs.
export function checkSessions(data: AppData, sessions: Session[], today: string, checked: boolean): AppData {
  const checks = new Set(data.checkedSessions)
  const changed = new Set<string>()
  for (const session of sessions) {
    if (session.date > today || session.kind === 'race' || runFor(data, session)) continue
    if (checks.has(session.id) === checked) continue
    if (checked) checks.add(session.id)
    else checks.delete(session.id)
    changed.add(session.id)
  }
  if (!changed.size) return data
  return {
    ...data, checkedSessions: [...checks],
    skipped: checked ? data.skipped.filter(id => !changed.has(id)) : data.skipped,
  }
}

export const weekDone = (data: AppData, week: Week) => {
  const runs = runsFor(week)
  return runs.length > 0 && runs.every(session => isDone(data, session))
}
export function sessionFor(weeks: Week[], id?: string) {
  if (!id) return undefined
  let index = planIndexes.get(weeks)
  if (!index) {
    index = new Map()
    for (const week of weeks) for (const session of week.sessions) index.set(session.id, session)
    planIndexes.set(weeks, index)
  }
  return index.get(id)
}
export const weekForDate = (weeks: Week[], date: string) => weeks.find(week => week.start <= date && week.end >= date)

export function lastTraining(data: AppData, date: string) {
  let last: Run | undefined
  for (const run of data.runs) if (run.date <= date && (!last || run.date > last.date)) last = run
  return last
}

export function trainingStreak(data: AppData, weeks: Week[], date: string) {
  const current = Math.max(0, weekIndex(data.profile.start, date))
  const eligible = weeks.filter(week => week.index <= current && (week.index < current || weekDone(data, week)))
  let streak = 0
  for (const week of eligible.reverse()) {
    if (!weekDone(data, week)) break
    streak++
  }
  return streak
}

function longestStreak(data: AppData, weeks: Week[]) {
  let best = 0
  let current = 0
  for (const week of weeks) {
    current = weekDone(data, week) ? current + 1 : 0
    best = Math.max(best, current)
  }
  return best
}

export function adaptation(data: AppData, date: string) {
  let latest = lastTraining(data, date)?.date ?? data.profile.start
  for (const id of data.checkedSessions ?? []) {
    const day = id.slice(0, 10)
    if (!id.endsWith('-strength') && day <= date && day > latest) latest = day
  }
  const gap = daysBetween(latest, date)
  const target = weekIndex(data.profile.start, date) + 1
  const rules = trainingRules(data.training)
  const back = gap > rules.rewindAfter ? 2 : 1
  const source = Math.max(0, target - 1 - back)
  const key = latest + '-' + back
  if (gap <= rules.repeatAfter || target < 1 || addDays(data.profile.start, target * 7) >= addDays(data.profile.race, 1 - rules.taperWeeks * 7)
    || data.adaptDismissed === key) return null
  return { target, source, back, gap, key }
}

export function recentPain(data: AppData) {
  let first: Run | undefined
  let second: Run | undefined
  for (const run of data.runs) {
    if (!first || run.date > first.date) {
      second = first
      first = run
    } else if (!second || run.date > second.date) second = run
  }
  return Boolean(first?.pain && second?.pain)
}

export function saveRun(data: AppData, run: Run): AppData {
  const nextRuns = data.runs.filter(item => item.id !== run.id && (!run.sessionId || item.sessionId !== run.sessionId))
  const nextTests = data.tests.filter(test => test.id !== run.id)
  const result: AppData = {
    ...data,
    runs: [run, ...nextRuns],
    tests: run.retest ? [{ id: run.id, date: run.date, seconds: run.seconds }, ...nextTests] : nextTests,
    skipped: data.skipped.filter(id => id !== run.sessionId),
    checkedSessions: data.checkedSessions?.filter(id => id !== run.sessionId),
  }
  if (!recentPain(result) || !run.pain) return result
  const laterDate = lastTraining(result, '9999-12-31')!.date
  const index = weekIndex(data.profile.start, laterDate) + 1
  return index >= 0 && addDays(data.profile.start, index * 7) < data.profile.race
    ? { ...result, reducedWeeks: [...new Set([...result.reducedWeeks, index])] }
    : result
}

export const badges = [
  { id: '30', title: '30 menit nonstop', detail: 'Lari kontinu selama 30 menit.', icon: 'timer' },
  { id: '5', title: '5 km nonstop', detail: 'Lari 5 km tanpa jeda jalan.', icon: 'footprints' },
  { id: '10', title: '10 km pertama', detail: 'Tempuh 10 km dalam satu sesi.', icon: 'route' },
  { id: '15', title: '15 km pertama', detail: 'Tempuh 15 km dalam satu sesi.', icon: 'mountain' },
  { id: 'streak', title: 'Streak 4 minggu', detail: 'Selesaikan sesi wajib selama 4 minggu berturut-turut.', icon: 'flame' },
  { id: 'pb', title: 'Rekor baru 5 km', detail: 'Perbaiki waktu terbaik 5 km.', icon: 'zap' },
  ...(['base', 'build', 'peak', 'taper'] as const).map(phase => ({
    id: phase, title: 'Lulus ' + phaseInfo[phase].name, detail: 'Selesaikan semua lari wajib di fase ' + phaseInfo[phase].name + '.', icon: 'medal',
  })),
  { id: 'finish', title: 'Finis half marathon', detail: 'Catat waktu finis race kamu.', icon: 'trophy' },
]

export function phaseComplete(data: AppData, weeks: Week[], phase: Phase) {
  const sessions = weeks.filter(week => week.phase === phase).flatMap(runsFor)
  return sessions.length > 0 && sessions.every(session => isDone(data, session))
}

export function earned(data: AppData, weeks: Week[]) {
  return new Set(badges.filter(badge => {
    switch (badge.id) {
      case '30': return data.runs.some(run => run.nonstop && run.seconds >= 1800)
      case '5': return data.runs.some(run => run.nonstop && run.km >= 5)
      case '10': return data.runs.some(run => run.km >= 10) || data.raceFinish !== null
      case '15': return data.runs.some(run => run.km >= 15) || data.raceFinish !== null
      case 'streak': return longestStreak(data, weeks) >= 4
      case 'pb': return data.tests.some(test => test.seconds < data.profile.fiveK)
      case 'finish': return data.raceFinish !== null
      default: return phaseComplete(data, weeks, badge.id as Phase)
    }
  }).map(badge => badge.id))
}

export function exportFile(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = name
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function updateTraining(data: AppData, profile: Profile, training: TrainingConfig): AppData {
  const maxIndex = weekIndex(profile.start, profile.race)
  const mapIndex = (index: number) => weekIndex(profile.start, addDays(data.profile.start, index * 7))
  const reducedWeeks = [...new Set(data.reducedWeeks.map(mapIndex).filter(index => index >= 0 && index <= maxIndex))]
  const restartsByWeek = new Map<number, AppData['restarts'][number]>()
  for (const current of data.restarts) {
    const target = mapIndex(current.target)
    if (target < 0 || target > maxIndex) continue
    restartsByWeek.set(target, {
      target, source: Math.max(0, target - (current.target - current.source)), from: addDays(profile.start, target * 7),
    })
  }
  const history = data.raceFinish !== null && data.profile.race !== profile.race ? {
    id: 'finis-' + data.profile.race,
    date: data.profile.race,
    km: RACE_KM,
    seconds: data.raceFinish,
    notes: 'Waktu finis race yang sebelumnya tercatat.',
    pain: false,
    nonstop: false,
    retest: false,
  } : null
  return {
    ...data, profile, training, reducedWeeks, restarts: [...restartsByWeek.values()],
    adaptDismissed: profile.start === data.profile.start ? data.adaptDismissed : '',
    racePlan: profile.race === data.profile.race ? data.racePlan : undefined,
    raceFinish: history ? null : data.raceFinish,
    runs: history ? [history, ...data.runs.filter(run => run.id !== history.id)] : data.runs,
  }
}
