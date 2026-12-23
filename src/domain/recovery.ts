import { z } from 'zod'
import { clock, daysBetween, numberLabel } from './date'
import type { AppData, Run, Session } from './model'

export const readinessSchema = z
  .object({
    date: z.iso.date(),
    sleep: z.enum(['poor', 'fair', 'good']),
    energy: z.enum(['low', 'normal', 'high']),
    body: z.enum(['pain', 'stiff', 'fine']),
    easyId: z.string().optional(),
  })
  .refine((c) => c.easyId === undefined || c.easyId === c.date + '-run' || c.easyId === c.date + '-long')
export type Check = z.infer<typeof readinessSchema>
type Advice = { mode: 'rest' | 'easy' | 'plan'; reason: string }

export function recentRuns(runs: Run[], today: string) {
  return runs
    .filter((r) => r.date <= today && daysBetween(r.date, today) < 7)
    .sort((a, b) => b.date.localeCompare(a.date))
}

const painAdvice =
  'Hentikan latihan yang memicu nyeri. Jika nyeri menetap atau memburuk, periksakan diri ke tenaga kesehatan.'
export function advise(check: Check, runs: Run[]): Advice {
  const recent = recentRuns(runs, check.date)
  const latest = recent[0]
  if (check.body === 'pain' || recent.slice(0, 2).filter((r) => r.pain).length === 2)
    return { mode: 'rest', reason: painAdvice }
  if (latest?.date === check.date)
    return { mode: 'rest', reason: 'Sudah lari hari ini. Pulihkan tubuh sebelum menambah sesi.' }
  const hard = recent.some((r) => daysBetween(r.date, check.date) === 1 && (r.rpe ?? 0) >= 8)
  const flags = [
    check.sleep === 'poor' && 'tidur kurang nyenyak',
    check.energy === 'low' && 'energi rendah',
    check.body === 'stiff' && 'otot kaku',
    hard && 'lari berat kemarin',
    latest?.pain && 'nyeri pada lari terakhir',
  ].filter(Boolean)
  if (flags.length >= 2 || latest?.pain)
    return {
      mode: 'rest',
      reason:
        'Ada tanda kelelahan atau keluhan (' +
        flags.join(', ') +
        '). Istirahat dan cek lagi besok. Jangan mengejar jarak yang terlewat.',
    }
  if (flags.length)
    return {
      mode: 'easy',
      reason:
        'Pertimbangkan sesi lebih pendek karena ' +
        flags[0] +
        '. Jaga ritme agar tetap bisa mengobrol. Berhenti bila terasa nyeri.',
    }
  return {
    mode: 'plan',
    reason: 'Ikuti jadwal hari ini. Mulai perlahan dan cek kembali kondisi tubuh setelah pemanasan.',
  }
}

export const easyKm = (km: number) => Math.max(0.5, Math.floor(km * 8 + 1e-7) / 10)
export function lighten(session: Session): Session {
  return {
    ...session,
    kind: 'easy',
    km: easyKm(session.km),
    raceSegmentKm: undefined,
    ratio: '2 menit lari / 1 menit jalan',
    detail:
      'Sesi ringan sesuai cek harian. Lari santai selama 2 menit, lalu jalan 1 menit. Ulangi jika nyaman.',
  }
}

export function saveCheck(data: AppData, check: Check): AppData {
  return {
    ...data,
    readiness: [check, ...(data.readiness ?? []).filter((c) => c.date !== check.date)].slice(0, 5000),
  }
}

export function reviewRun(run: Run, session?: Session) {
  const diff = session ? run.km - session.km : 0
  const distance = session
    ? Math.abs(diff) < 0.005
      ? 'Jarak sesuai jadwal.'
      : numberLabel(Math.abs(diff), 2) + ' km ' + (diff > 0 ? 'di atas' : 'di bawah') + ' rencana.'
    : 'Lari mandiri.'
  const summary =
    clock(run.seconds / run.km) + '/km · ' + (run.rpe ? 'Usaha ' + run.rpe + '/10 · ' : '') + distance
  const tip = run.pain
    ? painAdvice
    : (run.rpe ?? 0) >= 8 || (session && diff > session.km * 0.2)
      ? 'Beban sesi ini tinggi. Utamakan istirahat, makan dan tidur cukup. Cek kesiapan besok sebelum latihan berikutnya.'
      : session?.kind === 'long' || run.seconds >= 3600
        ? 'Setelah lari panjang, minum sesuai rasa haus dan makan sumber karbohidrat serta protein. Hindari latihan berat besok.'
        : 'Jalan santai beberapa menit jika nyaman. Minum sesuai rasa haus dan beri waktu tubuh untuk pulih.'
  return { summary, tip }
}
