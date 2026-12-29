import type { AppData, Point } from './model'
import { apart, bestWindow } from './routes'
import { clock, dateLabel, numberLabel } from './date'

export function terrain(track: Point[]) {
  const segments: { distance: number; height: number }[][] = []
  let missing = false
  let last: Point | undefined,
    up = 0,
    down = 0,
    high = -Infinity,
    low = Infinity
  for (const p of track) {
    if (p[5] === undefined) {
      missing = true
      continue
    }
    if (!last || last[4] !== p[4] || (missing && p[3] - last[3] > 150)) segments.push([])
    segments.at(-1)!.push({ distance: p[3], height: p[5] })
    missing = false
    last = p
  }
  const paths = segments.filter((s) => s.length >= 2)
  if (!paths.length) return
  for (const path of paths) {
    // Median suppresses isolated vertical GPS spikes. A 3 m dead band reduces noise.
    const values = path.map((p, i) =>
      !i || i === path.length - 1
        ? p.height
        : [path[i - 1].height, p.height, path[i + 1].height].sort((a, b) => a - b)[1],
    )
    let anchor = values[0]
    for (const [i, h] of values.entries()) {
      path[i].height = h
      high = Math.max(high, h)
      low = Math.min(low, h)
      if (Math.abs(h - anchor) < 3) continue
      if (h > anchor) up += h - anchor
      else down += anchor - h
      anchor = h
    }
  }
  return { paths, up: Math.round(up), down: Math.round(down), high, low }
}

export function suggestions(data: Pick<AppData, 'courses' | 'runs'>, target: number, loop: boolean) {
  if (!Number.isFinite(target) || target < 0.1 || target > 150) return []
  const choices = [
    ...(data.courses ?? []).map((c) => ({ id: c.id, name: c.name, track: c.points, source: 'Rute tersimpan' })),
    ...data.runs.flatMap((r) =>
      r.track
        ? [
            {
              id: r.id,
              track: r.track,
              name:
                r.routeName || 'Lari ' + dateLabel(r.date, { day: 'numeric', month: 'short', year: 'numeric' }),
              source: 'Riwayat · ' + clock(r.seconds / r.km) + '/km',
            },
          ]
        : [],
    ),
  ]
  const eligible = choices
    .flatMap((c) => {
      const end = c.track.at(-1)!
      const km = end[3] / 1000
      const delta = Math.abs(km - target)
      if (delta > Math.max(0.2, target * 0.25) || (loop && apart(c.track[0], end) > Math.min(100, km * 100)))
        return []
      return [{ ...c, delta, km }]
    })
    .sort((a, b) => a.delta - b.delta)
  const results: typeof eligible = []
  for (const c of eligible) {
    if (c.track.some((p, i) => i > 0 && p[4] !== c.track[i - 1][4] && apart(p, c.track[i - 1]) > 50)) continue
    if (
      results.some(
        (r) =>
          Math.abs(c.km - r.km) < 0.05 &&
          [0, 0.25, 0.5, 0.75, 1].every((f) => {
            const at = (a: typeof r) =>
              a.track.find((p) => p[3] >= Math.round(a.km * 1000 * f)) ?? a.track.at(-1)!
            return apart(at(c), at(r)) < 45
          }),
      )
    )
      continue
    results.push(c)
    if (results.length === 3) break
  }
  return results
}

export function ghostTime(track: Point[], metres: number) {
  if (!track.length || metres < 0 || metres > track.at(-1)![3] || !track.at(-1)![2]) return
  let a = 0,
    b = track.length - 1
  while (a + 1 < b) {
    const i = (a + b) >> 1
    if (track[i][3] < metres) a = i
    else b = i
  }
  const p = track[a],
    q = track[b]
  if (p[3] === metres) return p[2]
  if (q[3] === metres) return q[2]
  if (p[4] !== q[4] || p[3] > metres) return
  return p[2] + ((q[2] - p[2]) * (metres - p[3])) / (q[3] - p[3])
}
export function gapText(seconds: number) {
  const n = Math.round(seconds)
  return n === 0 ? 'Waktu sama' : clock(Math.abs(n)) + (n > 0 ? ' tertinggal' : ' lebih cepat')
}
export function fastestParts(track: Point[]) {
  return [400, 800, 1000, 1609.344, 3000, 5000, 10000, 15000, 21097.5].flatMap((m) => {
    const seconds = bestWindow(track, m)
    return seconds
      ? [{ label: m < 1000 ? m + ' m' : numberLabel(m / 1000, 3) + ' km', seconds, pace: (seconds * 1000) / m }]
      : []
  })
}
