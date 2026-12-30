import { addDays, daysBetween } from './date'
import type { AppData, Run, Point } from './model'
import { splits } from './routes'
import { terrain } from './terrain'

export function zonesOf(samples: [number, number][], seconds: number, max: number) {
  const bins = [0, 0, 0, 0, 0]
  for (let i = 0; i < samples.length; i++) {
    const [time, pulse] = samples[i]
    const zone = Math.min(4, Math.max(0, Math.floor((pulse * 10) / max) - 5))
    bins[zone] += Math.max(0, Math.min(10, (samples[i + 1]?.[0] ?? time + 5) - time, seconds - time))
  }
  return bins
}
export function effort(r: Run, max?: number) {
  if (max && r.pulse?.length) {
    const zones = zonesOf(r.pulse, r.seconds, max)
    const total = zones.reduce((a, b) => a + b, 0)
    if (total >= r.seconds * 0.7)
      return {
        load: zones.reduce((a, b, i) => a + b * (i * 2 + 1), 0) / 60,
        easy: zones[0] + zones[1],
        seconds: total,
        source: 'Detak jantung',
      }
  }
  return r.rpe
    ? { load: (r.rpe * r.seconds) / 60, easy: r.rpe <= 4 ? r.seconds : 0, seconds: r.seconds, source: 'RPE' }
    : undefined
}
export function paceStats(track: Point[]) {
  const times = splits(track)
  const avg = times.reduce((s, x) => s + x, 0) / times.length
  const consistency =
    times.length > 1 && avg > 0
      ? (Math.sqrt(times.reduce((s, x) => s + (x - avg) ** 2, 0) / times.length) / avg) * 100
      : undefined
  let adjusted = 0,
    metres = 0
  for (const leg of terrain(track)?.paths ?? []) {
    let last = leg[0]
    for (const p of leg) {
      const d = p.distance - last.distance
      if (d < 50) continue
      const slope = Math.min(0.18, Math.max(-0.18, (p.height - last.height) / d))
      adjusted += d * (1 + (slope > 0 ? 4.5 : 1.6) * slope)
      metres += d
      last = p
    }
  }
  const end = track.at(-1)!
  return {
    consistency,
    gap: metres > 0 && metres >= end[3] * 0.8 ? (end[2] * 1000) / (adjusted + end[3] - metres) : undefined,
  }
}
export function fitness(runs: Run[], today: string, max?: number) {
  const daily = new Map<string, number>()
  let previous = 0,
    current = 0,
    seconds = 0,
    easy = 0,
    count = 0
  for (const r of runs) {
    const age = daysBetween(r.date, today)
    if (age < 0 || age >= 126) continue
    if (age < 7) current += r.km
    else if (age < 14) previous += r.km
    const e = effort(r, max)
    if (!e) continue
    count++
    daily.set(r.date, (daily.get(r.date) ?? 0) + e.load)
    if (age < 28) {
      seconds += e.seconds
      easy += e.easy
    }
  }
  let fitness = 0,
    fatigue = 0
  const series = Array.from({ length: 126 }, (_, i) => {
    const date = addDays(today, i - 125),
      load = daily.get(date) ?? 0
    fitness += (load - fitness) * (1 - Math.exp(-1 / 42))
    fatigue += (load - fatigue) * (1 - Math.exp(-1 / 7))
    return { date, fitness, fatigue, fresh: fitness - fatigue }
  }).slice(-42)
  return {
    series,
    count,
    current,
    previous,
    spike: previous > 0 && current > previous * 1.1,
    easy: seconds ? Math.round((easy / seconds) * 100) : undefined,
  }
}
export function readiness(data: AppData, today: string) {
  const check = data.readiness?.find((c) => c.date === today)
  const days = data.wellness ?? [],
    d = days.find((s) => s.date === today)
  if (!d && !check) return
  let score = 100
  const factors: string[] = []
  function deduct(n: number, why: string) {
    score -= n
    factors.push(why)
  }
  if (check?.body === 'pain') deduct(100, 'Nyeri')
  if (check?.body === 'stiff') deduct(20, 'Otot kaku')
  if (check?.energy === 'low') deduct(25, 'Energi rendah')
  if (check?.sleep === 'poor' || (d?.sleep != null && d.sleep < 360)) deduct(25, 'Tidur kurang')
  for (const key of ['rest', 'hrv'] as const) {
    const history = days.filter((x) => x.date < today && daysBetween(x.date, today) < 14 && x[key] != null)
    const avg = history.reduce((n, x) => n + x[key]!, 0) / history.length
    if (d?.[key] && history.length >= 5 && (key === 'rest' ? d.rest! > avg * 1.1 : d.hrv! < avg * 0.8))
      deduct(15, key === 'rest' ? 'Denyut istirahat meningkat' : 'HRV menurun')
  }
  if (data.runs.some((r) => r.date === addDays(today, -1) && ((r.rpe ?? 0) >= 8 || r.km >= 10)))
    deduct(15, 'Sesi berat kemarin')
  return { score: Math.max(0, score), factors, d, check }
}
export function raceEstimate(active: number, meters: number, elapsed: number, cot: number) {
  const left = Math.max(0, 21097.5 - meters)
  const finish = meters >= 100 ? elapsed + (active * left) / meters : undefined
  return { left, remaining: cot - elapsed, finish, margin: finish === undefined ? undefined : cot - finish }
}
