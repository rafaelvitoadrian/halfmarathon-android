import { bends } from './navigation'
import type { Point } from './model'
import { apart } from './routes'

// Preserve every bend and stop before the first gap. Never invent a road to close a loop.
export function outBack(
  track: Point[],
  km: number,
  lap = 1,
): { points: Point[]; cues: ReturnType<typeof bends> } {
  if (!Number.isFinite(km) || km < 1 || km > 42.2 || track.length < 2) throw Error('Pilih jarak 1–42,2 km.')
  const halfway = (km * 500) / lap,
    out: Point[] = []
  let metres = 0
  for (const [i, p] of track.entries()) {
    if (i && track[i - 1][4] !== p[4]) break
    const a = track[i - 1] ?? p
    const length = apart(a, p)
    if (i && length < 0.1) continue
    const f = length ? Math.min(1, (halfway - metres) / length) : 1
    metres += length * f
    const v: Point = [
      Math.round(a[0] + f * (p[0] - a[0])),
      Math.round(a[1] + f * (p[1] - a[1])),
      0,
      Math.round(metres),
      1,
    ]
    if (a[5] != null && p[5] != null) v.push(Math.round(a[5] + f * (p[5] - a[5])))
    out.push(v)
    if (metres >= halfway - 0.01) break
  }
  if (metres < 199.99) throw Error('Pilih lintasan tersambung minimal 200 m.')
  if (metres < halfway - 0.01) return outBack(track, km, Math.ceil((km * 500) / metres))
  const path: Point[] = [...out]
  for (let n = 1; n < lap * 2; n++) {
    const back = n % 2 === 1
    for (let i = 1; i < out.length; i++) {
      const p = out[back ? out.length - 1 - i : i]
      const v: Point = [...p]
      v[3] = Math.round(n * halfway + (back ? Math.max(0, halfway - p[3]) : Math.min(halfway, p[3])))
      path.push(v)
      if (path.length > 18000) throw Error('Terlalu banyak titik. Pilih rute lain.')
    }
  }
  path.at(-1)![3] = Math.round(km * 1000)
  const cues = bends(path)
  if (cues.length > 2000) throw Error('Terlalu banyak belokan.')
  return { points: path, cues }
}
export function retrace(track: Point[]) {
  if (track.length < 2) return []
  const end = track.at(-1)!
  const points: Point[] = []
  for (let i = track.length - 1; i >= 0; i--) {
    const p = track[i]
    if (p[4] !== end[4] && apart(p, track[i + 1]) > 30) break
    points.push([p[0], p[1], 0, end[3] - p[3], 1])
  }
  return points
}
