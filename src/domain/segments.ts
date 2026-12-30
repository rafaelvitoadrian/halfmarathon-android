import type { Point, Run } from './model'
import { apart, segmentTime } from './routes'
import { z } from 'zod'

export function segments(runs: Run[]) {
  return runs.flatMap((run) => {
    const { segment: s, track } = run
    if (!s || !track) return []
    const path = track.slice(s.from, s.to + 1)
    const meters = path.at(-1)![3] - path[0][3]
    return [{ id: run.id, name: s.name, meters, path }]
  })
}
export type Segment = ReturnType<typeof segments>[number]
export function attempts(s: Segment, runs: Run[]) {
  return runs
    .flatMap((r) => {
      if (!r.track || r.track.at(-1)![3] < s.meters - 40) return []
      const seconds = segmentTime(s.path, r.track)
      return seconds ? [{ seconds, id: r.id, date: r.date }] : []
    })
    .sort((a, b) => a.seconds - b.seconds)
}
export type ActiveSegment = {
  s: Segment
  start: Point
  point: Point
  seconds: number
  meters: number
  done: boolean
}
export function detect(items: Segment[], p: Point, prev?: ActiveSegment): ActiveSegment | undefined {
  if (prev?.point === p) return prev
  if (prev?.done && p[2] - prev.point[2] < 15) return prev
  if (!prev || prev.done || prev.start[4] !== p[4]) {
    const s = items.find((x) => apart(x.path[0], p) < 18)
    return s ? { s, start: p, point: p, seconds: 0, meters: 0, done: false } : undefined
  }
  const s = prev.s,
    meters = p[3] - prev.start[3],
    seconds = p[2] - prev.start[2]
  const tolerance = Math.min(40, s.meters * 0.08)
  if (meters > s.meters + tolerance) return
  const target = s.path[0][3] + meters
  let i = 0,
    j = s.path.length - 1
  while (i + 1 < j) {
    const mid = (i + j) >> 1
    if (s.path[mid][3] < target) i = mid
    else j = mid
  }
  const a = s.path[i],
    b = s.path[j],
    f = Math.min(1, Math.max(0, (target - a[3]) / (b[3] - a[3] || 1)))
  if (apart(p, [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), 0, 0, 1]) > 35) return
  const done = meters >= s.meters - tolerance && apart(s.path.at(-1)!, p) <= 18
  return { s, start: prev.start, point: p, seconds, meters, done }
}
export const attemptSchema = z.object({
  name: z.string().min(1).max(60),
  alias: z.string().trim().min(1).max(24),
  meters: z.int().min(100).max(151000),
  seconds: z.int().min(1).max(86400),
})
export function segmentCode(row: z.infer<typeof attemptSchema>) {
  return (
    'SEG1-' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(attemptSchema.parse(row)))))
  )
}
export function readSegment(code: string, s: Segment) {
  if (!/^SEG1-[A-Za-z0-9+/]{1,900}={0,2}$/.test(code)) throw Error()
  const r = attemptSchema.parse(
    JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.slice(5)), (c) => c.charCodeAt(0)))),
  )
  if (r.name !== s.name || Math.abs(r.meters - s.meters) > Math.min(40, s.meters * 0.05)) throw Error()
  return r
}
