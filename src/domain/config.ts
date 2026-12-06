import { z } from 'zod'
import { strengthIds } from './strength'

export const ruleSpecs = {
  baseDays: ['Hari lari di fase Fondasi', 3, 3, 4, 1],
  initialVolume: ['Volume minggu pertama (km)', 15, 5, 18, 0.5],
  maxVolume: ['Batas volume mingguan (km)', 25, 5, 35, 0.5],
  growth: ['Kenaikan maksimum (% per minggu)', 10, 1, 10, 1],
  recoveryEvery: ['Jeda antar minggu pemulihan', 4, 3, 5, 1],
  recoveryDrop: ['Penurunan volume pemulihan (%)', 20, 20, 25, 1],
  baseShare: ['Porsi fase Fondasi (%)', 30, 15, 50, 1],
  buildShare: ['Porsi fase Pengembangan (%)', 35, 15, 50, 1],
  firstLong: ['Long run awal (km)', 5, 1, 8, 0.5],
  baseLong: ['Target long run Fondasi (km)', 8, 2, 12, 0.5],
  buildLong: ['Target long run Pengembangan (km)', 14, 3, 16, 0.5],
  peakLong: ['Target long run Puncak (km)', 18.5, 4, 19, 0.5],
  peakLead: ['Minggu dari long run terjauh ke race', 3, 3, 6, 1],
  taperWeeks: ['Jumlah minggu taper', 2, 1, 3, 1],
  taperFirst: ['Pengurangan volume awal taper (%)', 30, 20, 60, 1],
  taperLast: ['Pengurangan volume akhir taper (%)', 50, 30, 75, 1],
  baseRunStart: ['Menit lari per interval awal Fondasi', 2, 1, 10, 1],
  baseRunEnd: ['Menit lari per interval akhir Fondasi', 12, 2, 20, 1],
  baseWalk: ['Menit jalan per interval Fondasi', 1, 1, 5, 1],
  retestEvery: ['Target jeda tes ulang (minggu)', 5, 4, 6, 1],
  repeatAfter: ['Ulangi minggu setelah jeda (hari)', 7, 5, 14, 1],
  rewindAfter: ['Mundur dua minggu setelah jeda (hari)', 14, 9, 28, 1],
  painDrop: ['Pengurangan volume setelah nyeri (%)', 20, 20, 40, 1],
  strengthCount: ['Sesi kekuatan per minggu', 2, 0, 3, 1],
  strengthMinutes: ['Durasi per sesi (menit)', 18, 10, 35, 1],
  strengthSets: ['Set tiap gerakan', 2, 1, 4, 1],
  strengthReps: ['Repetisi gerakan dinamis', 10, 4, 20, 1],
  plankSeconds: ['Durasi plank (detik)', 25, 10, 60, 1],
  easyFast: ['Mudah, batas cepat (detik/km)', 45, 25, 180, 1],
  easySlow: ['Mudah, batas pelan (detik/km)', 90, 45, 240, 1],
  raceFast: ['Race, batas cepat (detik/km)', 30, 15, 120, 1],
  raceSlow: ['Race, batas pelan (detik/km)', 50, 25, 165, 1],
  tempoFast: ['Tempo, batas cepat (detik/km)', 10, 0, 65, 1],
  tempoSlow: ['Tempo, batas pelan (detik/km)', 25, 5, 90, 1],
  stridesFast: ['Strides, batas cepat (detik/km)', -15, -45, 0, 1],
  stridesSlow: ['Strides, batas pelan (detik/km)', 0, -15, 15, 1],
} as const

export type RuleKey = keyof typeof ruleSpecs
const optionKeys = Object.keys(ruleSpecs) as RuleKey[]
export const defaultRules = Object.fromEntries(optionKeys.map(key => [key, ruleSpecs[key][1]])) as Record<RuleKey, number>
const weekdays = z.array(z.number().int().min(0).max(6)).max(7).refine(items => items.length === new Set(items).size)

export const trainingSchema = z.object({
  rules: z.partialRecord(z.enum(optionKeys), z.number().finite()).default({}),
  runWeekdays: weekdays.default([]),
  strengthWeekdays: weekdays.default([]),
  exercises: z.array(z.enum(strengthIds)).max(strengthIds.length)
    .refine(items => items.length === new Set(items).size, 'Pilih masing-masing gerakan satu kali.').default([...strengthIds]),
  quality: z.boolean().default(true),
  retests: z.boolean().default(true),
  strengthMotion: z.boolean().default(true),
}).superRefine((training, context) => {
  function error(message: string, key?: RuleKey) {
    context.addIssue({ code: 'custom', path: key ? ['rules', key] : [], message })
  }

  for (const key of optionKeys) {
    const value = training.rules[key]
    if (value === undefined) continue
    const [label, , min, max, step] = ruleSpecs[key]
    if (value < min || value > max || !Number.isInteger((value - min) / step)) error(label + ' harus antara ' + min + ' dan ' + max + '.', key)
  }

  const rules = { ...defaultRules, ...training.rules }
  if (rules.initialVolume > rules.maxVolume || rules.firstLong > rules.initialVolume) {
    error('Volume awal harus menampung long run pertama dan berada di bawah batas mingguan.', 'initialVolume')
  }
  if (rules.firstLong > rules.baseLong || rules.baseLong > rules.buildLong || rules.buildLong > rules.peakLong) {
    error('Target long run harus bertahap dari sesi pertama sampai fase Puncak.', 'peakLong')
  }
  if (rules.baseShare + rules.buildShare > 85) error('Sisakan minimal 15% untuk fase Puncak dan taper.', 'buildShare')
  if (rules.taperFirst > rules.taperLast) error('Pengurangan akhir taper harus sama atau lebih besar dari awal.', 'taperLast')
  if (rules.baseRunStart > rules.baseRunEnd) error('Durasi lari akhir Fondasi harus sama atau lebih lama dari durasi awal.', 'baseRunEnd')
  if (rules.repeatAfter >= rules.rewindAfter) error('Ambang mundur dua minggu harus lebih besar dari ambang mengulang.', 'rewindAfter')
  for (const [fast, slow] of [['easyFast', 'easySlow'], ['raceFast', 'raceSlow'], ['tempoFast', 'tempoSlow'], ['stridesFast', 'stridesSlow']] as const) {
    if (rules[fast] > rules[slow]) error('Batas cepat harus lebih rendah atau sama dengan batas pelan.', fast)
  }
  if (rules.strengthCount > 0 && training.exercises.length === 0) error('Pilih minimal satu gerakan untuk sesi kekuatan.')
})

export type TrainingConfig = z.infer<typeof trainingSchema>
export const defaultTraining = trainingSchema.parse({})
export const trainingRules = (training?: TrainingConfig) => ({ ...defaultRules, ...training?.rules })
