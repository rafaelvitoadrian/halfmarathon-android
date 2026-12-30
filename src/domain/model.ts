import { readinessSchema } from './recovery'
import { coachSchema } from './coach'
import { boardSchema } from './boardSchema'
import { cueSchema } from './navigation'
import { z } from 'zod'
import { defaultTraining, trainingSchema } from './config'

export const DEFAULT_START = '2026-12-14'
export const RACE_KM = 21.0975
export const DEFAULT_COT = 12_600
export const DEMO_TODAY = '2027-01-22'

const iso = z.iso.date()
const seconds = z.number().int().min(1).max(86_400)
export const profileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  start: iso,
  race: iso,
  fiveK: seconds.min(300).max(10_800),
  cot: seconds.min(3600),
  days: z.union([z.literal(3), z.literal(4)]),
  longDay: z.number().int().min(0).max(6),
}).refine((profile) => profile.race >= profile.start && Date.parse(profile.race) - Date.parse(profile.start) <= 730 * 86_400_000, {
  message: 'Pilih tanggal race pada atau setelah tanggal mulai, maksimal dua tahun.',
})

// Lat/lng in 1e-5 degrees, active seconds, cumulative metres, continuous leg, optional altitude in metres.
const point = z.tuple([z.int().min(-9000000).max(9000000), z.int().min(-18000000).max(18000000),
  z.int().min(0).max(86400), z.int().min(0).max(151000), z.int().nonnegative()], z.number().min(-500).max(10000)).refine(p => p.length <= 6)
export type Point = z.infer<typeof point>
export const sports=['Lari jalan raya','Lari lintas alam','Lari di lintasan','Lari–jalan','Lari treadmill','Lomba'] as const
const runSchema = z.object({
  sport:z.enum(sports).optional(),
  track: z.array(point).min(2).max(18000).refine(points => points.every((p,i) =>
    !i || (p[2] >= points[i-1][2] && p[3] >= points[i-1][3] && p[4] >= points[i-1][4]))).optional(),
  time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  pulse:z.array(z.tuple([z.int().min(0).max(86400),z.int().min(1).max(300)])).max(18000).optional(),
  cadence:z.number().min(0).max(10000).optional(),
  climb:z.number().min(0).max(1000000).optional(),
  favorite: z.boolean().optional(),
  shoeId: z.uuid().optional(),
  healthSource: z.string().min(1).max(255).optional(),
  routeName: z.string().max(60).optional(),
  segment: z.object({ name: z.string().min(1).max(60), from: z.int().nonnegative(), to: z.int().positive() }).optional(),
  id: z.string().min(1).max(100),
  sessionId: z.string().min(1).max(100).optional(),
  date: iso,
  km: z.number().min(0.01).max(150),
  seconds,
  rpe: z.number().int().min(1).max(10).optional(),
  notes: z.string().max(1200),
  pain: z.boolean(),
  nonstop: z.boolean(),
  retest: z.boolean(),
}).refine(r => !r.segment || !!r.track && r.segment.from < r.segment.to && r.segment.to < r.track.length &&
  r.track[r.segment.from][4] === r.track[r.segment.to][4] && r.track[r.segment.to][3]-r.track[r.segment.from][3] >= 100)
const testSchema = z.object({ id: z.string().min(1).max(100), date: iso, seconds: seconds.min(300).max(10_800) })
const restartSchema = z.object({
  from: iso,
  source: z.number().int().min(0).max(105),
  target: z.number().int().min(0).max(105),
})
export const JOURNAL_ITEMS = 5000
export const racePlanSchema = z.object({
  target: z.int().min(3600).max(86400),
  stops: z.int().min(0).max(1800).multipleOf(60),
  gentle: z.boolean(),
}).refine(p => p.target - p.stops >= 3600)
export type RacePlan = z.infer<typeof racePlanSchema>
export const appSchema = z.object({
  version: z.literal(1),
  demo: z.boolean(),
  profile: profileSchema,
  training: trainingSchema.default(defaultTraining),
  runs: z.array(runSchema).max(JOURNAL_ITEMS),
  tests: z.array(testSchema).max(JOURNAL_ITEMS),
  courses: z.array(z.object({
    id:z.string().uuid(), name:z.string().trim().min(1).max(64),
    points:z.array(point).min(2).max(18000),
    cues:z.array(cueSchema).min(1).max(2000)
  }).refine(route=>route.cues.every(c=>c.index<route.points.length))).max(50).optional(),
  offlineMaps: z.array(z.object({
    id:z.string().uuid(), name:z.string().trim().min(1).max(60),
    ways:z.array(z.object({
      kind:z.enum(['road','major','trail','park','water']),
      name:z.string().max(80),
      line:z.array(z.int().min(-18000000).max(18000000)).min(4).max(60000)
        .refine(a=>a.length%2===0 && a.every((n,i)=>i%2===1 || Math.abs(n)<=8500000))
    })).min(1).max(5000).refine(list=>list.reduce((n,w)=>n+w.line.length,0)<=60000)
  })).max(3).optional(),
  shoes: z.array(z.object({
    id:z.uuid(), name:z.string().trim().min(1).max(48), initial:z.number().min(0).max(50000),
    limit:z.number().min(1).max(50000), retired:z.boolean()
  })).max(100).optional(),
  challenges: z.array(z.object({
    start:iso, key:z.enum(['distance','days','longest'])
  })).max(1000).optional(),
  events: z.array(z.object({
    id:z.uuid(), title:z.string().trim().min(1).max(60), date:iso,
    time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),km:z.number().min(.1).max(150)
  })).max(200).optional(),
  board: boardSchema.optional(),
  coach:coachSchema.optional(),
  readiness: z.array(readinessSchema).max(JOURNAL_ITEMS).optional(),
  segmentFriends:z.array(z.object({segmentId:z.string().min(1).max(100),alias:z.string().min(1).max(24),seconds})).max(500).optional(),
  privateArea:z.object({lat:z.int().min(-9000000).max(9000000),lng:z.int().min(-18000000).max(18000000),metres:z.union([z.literal(200),z.literal(500),z.literal(1000)])}).optional(),
  maxHR:z.int().min(100).max(240).optional(),
  wellness:z.array(z.object({date:iso,sleep:z.int().nonnegative(),rest:z.number().positive().optional(),hrv:z.number().nonnegative().optional()}).partial({sleep:true})).max(365).optional(),
  weeklyKm: z.number().positive().max(1000).optional(),
  checkedSessions: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}-(run|long|strength)$/)).max(JOURNAL_ITEMS).optional(),
  skipped: z.array(z.string().min(1).max(100)).max(JOURNAL_ITEMS),
  restarts: z.array(restartSchema).max(106),
  reducedWeeks: z.array(z.number().int().min(0).max(105)).max(106),
  adaptDismissed: z.string().max(100),
  raceFinish: seconds.nullable(),
  racePlan: racePlanSchema.optional(),
  followSystem: z.boolean().optional(),
  theme: z.enum(['light', 'dark']),
  reduceMotion: z.boolean(),
}).superRefine((data, ctx) => {
  const unique = (values: string[]) => values.length === new Set(values).size
  if (!unique((data.events??[]).map(e=>e.id)) || !unique((data.shoes??[]).map(s=>s.id))
    || !unique((data.challenges??[]).map(c=>c.start+c.key)) || !unique((data.readiness??[]).map(c=>c.date)) || !unique(data.runs.map(run => run.id)) || !unique(data.runs.flatMap(run => run.sessionId ? [run.sessionId] : []))
    || !unique(data.tests.map(test => test.id)) || !unique(data.restarts.map(restart => restart.from))
    || data.restarts.some(restart => restart.source > restart.target)) {
    ctx.addIssue({ code: 'custom', message: 'Ada entri ganda atau penyesuaian minggu yang tidak valid.' })
  }
})

export type Profile = z.infer<typeof profileSchema>
export type Run = z.infer<typeof runSchema>
export type AppData = z.infer<typeof appSchema>

export type Phase = 'base' | 'build' | 'peak' | 'taper'
export type Kind = 'easy' | 'long' | 'strides' | 'tempo' | 'target' | 'test' | 'strength' | 'race'
export type Session = { id: string; date: string; kind: Kind; km: number; minutes?: number; raceSegmentKm?: number; ratio: string; detail: string }
export type Week = { index: number; start: string; end: string; phase: Phase; recovery: boolean; reduced: boolean; volume: number; sessions: Session[] }

export const phaseInfo: Record<Phase, { name: string; subtitle: string; description: string }> = {
  base: { name: 'Fondasi', subtitle: 'Base', description: 'Bangun kebiasaan dengan lari-jalan dan tambah waktu lari secara bertahap.' },
  build: { name: 'Pengembangan', subtitle: 'Build', description: 'Tambah daya tahan dengan long run, strides, dan tempo ringan.' },
  peak: { name: 'Puncak', subtitle: 'Peak', description: 'Latih ritme race dan capai long run terjauh sebelum masuk taper.' },
  taper: { name: 'Pengurangan beban', subtitle: 'Taper', description: 'Kurangi volume dan pertahankan sedikit intensitas agar kaki segar.' },
}

export const kindInfo: Record<Kind, string> = {
  easy: 'Lari mudah', long: 'Lari jarak jauh', strides: 'Lari mudah + strides', tempo: 'Tempo ringan',
  target: 'Simulasi pace race', test: 'Tes 5 km', strength: 'Latihan kekuatan', race: 'Half marathon',
}
