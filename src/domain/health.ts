import { z } from 'zod'
import type { Run } from './model'

export const samsung = 'com.sec.android.app.shealth'
export const healthItem = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,94}$/),
  source: z.string().min(1).max(255),
  date: z.iso.date(),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  seconds: z.int().min(1).max(86400),
  meters: z.number().nonnegative(),
})
export type HealthItem = z.infer<typeof healthItem>
export const sourceName = (source: string) => (source === samsung ? 'Samsung Health' : source)
export const healthId = (item: HealthItem) => 'hc-' + item.id
export const healthKm = (item: HealthItem) =>
  item.meters >= 10 && item.meters <= 150000 ? Math.round(item.meters / 10) / 100 : undefined

export function matchRun(item: HealthItem, runs: Run[]) {
  const distance = healthKm(item)
  if (runs.some((r) => r.id === healthId(item))) return 'saved'
  if (
    runs.some(
      (r) =>
        r.date === item.date &&
        Math.abs(r.seconds - item.seconds) <= Math.max(60, item.seconds * 0.05) &&
        (!distance || Math.abs(r.km - distance) <= Math.max(0.1, distance * 0.03)),
    )
  )
    return 'similar'
  return 'new'
}
