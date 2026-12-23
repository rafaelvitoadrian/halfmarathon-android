import { lighten } from './recovery'
import { addDays, daysBetween, weekday, weekIndex } from './date'
import { RACE_KM, type AppData, type Kind, type Phase, type Profile, type Session, type Week } from './model'

import { defaultTraining, trainingRules, type TrainingConfig } from './config'
import { strengthCatalog } from './strength'

type Rules = ReturnType<typeof trainingRules>

const downTenth = (value: number) => Math.floor((value + 0.000001) * 10) / 10
const nearestTenth = (value: number) => Math.round(value * 10) / 10
const calendarId = (date: string, role: string) => date + '-' + role

function runDays(longDay: number, count: number, selected: number[]) {
  const automatic = (count === 4 ? [2, 3, 5] : [2, 4]).map(offset => (longDay + 7 - offset) % 7)
  return [...new Set([longDay, ...selected, ...automatic])].slice(0, count)
}

export function zones(fiveK: number, config?: TrainingConfig) {
  const rules = trainingRules(config)
  const pace = fiveK / 5
  return {
    easy: [pace + rules.easyFast, pace + rules.easySlow], long: [pace + rules.easyFast, pace + rules.easySlow],
    race: [pace + rules.raceFast, pace + rules.raceSlow], target: [pace + rules.raceFast, pace + rules.raceSlow],
    tempo: [pace + rules.tempoFast, pace + rules.tempoSlow], strides: [pace + rules.stridesFast, pace + rules.stridesSlow],
    test: [pace, pace], strength: [],
  }
}

export function fiveKAt(data: AppData, date: string) {
  let latest: AppData['tests'][number] | undefined
  for (const test of data.tests) if (test.date <= date && (!latest || test.date > latest.date)) latest = test
  return latest?.seconds ?? data.profile.fiveK
}

export const predict = (fiveK: number) => fiveK * (RACE_KM / 5) ** 1.06
export const totalWeeks = (profile: Profile) => Math.floor(daysBetween(profile.start, profile.race) / 7) + 1
export const weekCount = (profile: Profile) => Math.max(1, totalWeeks(profile))

function phaseAt(index: number, count: number, rules: Rules): Phase {
  if (index >= Math.max(0, count - rules.taperWeeks)) return 'taper'
  if (index < Math.max(1, Math.round(count * rules.baseShare / 100))) return 'base'
  if (index < Math.max(1, Math.round(count * (rules.baseShare + rules.buildShare) / 100))) return 'build'
  return 'peak'
}

function desiredLong(index: number, count: number, phase: Phase, recovery: boolean, peakWeek: number, rules: Rules) {
  const endBase = Math.max(1, Math.round(count * rules.baseShare / 100) - 1)
  const endBuild = Math.max(endBase + 1, Math.round(count * (rules.baseShare + rules.buildShare) / 100) - 1)
  const peak = Math.max(endBuild + 1, peakWeek)
  const distance = phase === 'base' ? rules.firstLong + (rules.baseLong - rules.firstLong) * Math.min(1, index / endBase)
    : phase === 'build' ? rules.baseLong + (rules.buildLong - rules.baseLong) * Math.min(1, (index - endBase) / (endBuild - endBase))
    : rules.buildLong + (rules.peakLong - rules.buildLong) * Math.max(0, Math.min(1, (index - endBuild) / (peak - endBuild)))
  return recovery ? distance * (1 - rules.recoveryDrop / 100) : distance
}

function instructions(kind: Kind, phase: Phase, fraction: number, fasterKm: number, rules: Rules) {
  const interval = [0, 0.2, 0.6, 1][Math.min(3, Math.floor(fraction * 4))]
  const runMinutes = Math.round(rules.baseRunStart + (rules.baseRunEnd - rules.baseRunStart) * interval)
  const ratio = phase === 'base' ? runMinutes + ' menit lari / ' + rules.baseWalk + ' menit jalan' : 'Lari kontinu, jalan bila perlu'
  if (kind === 'test') return { ratio: 'Lari kontinu bila nyaman', detail: 'Pemanasan 8–10 menit, lalu catat waktu tepat 5 km dengan usaha terkendali. Jalan santai untuk pendinginan.' }
  if (kind === 'tempo' || kind === 'target') return {
    ratio,
    detail: 'Mulai dengan pace mudah. Sisipkan total ' + nearestTenth(fasterKm).toLocaleString('id-ID') + ' km di pace ' + (kind === 'tempo' ? 'tempo' : 'race') + ' bila bugar, lalu kembali ke pace mudah.',
  }
  if (kind === 'strides') return { ratio, detail: 'Lari santai, lalu lakukan hingga 4 akselerasi rileks 15 detik. Jalan 60–90 detik di antaranya dan akhiri dengan mudah.' }
  if (kind === 'long') return { ratio, detail: 'Pertahankan intensitas yang memungkinkan percakapan. Mulai pelan dan gunakan jeda jalan sesuai kebutuhan.' }
  return {
    ratio,
    detail: fraction >= 0.75 && phase === 'base'
      ? 'Awali dengan jalan cepat. Jika nyaman, coba lari mudah kontinu hingga 30–40 menit sesuai durasi sesi. Kembali ke lari-jalan saat perlu.'
      : 'Awali dengan jalan cepat. Jaga langkah ringan dan ritme yang masih memungkinkan kamu mengobrol, kemudian akhiri dengan jalan santai.',
  }
}

export function generatePlan(data: Pick<AppData, 'profile' | 'restarts' | 'reducedWeeks' | 'readiness'> & { training?: TrainingConfig }): Week[] {
  const { profile, training = defaultTraining } = data
  const rules = trainingRules(training)
  const count = weekCount(profile)
  const peakCutoff = addDays(profile.race, -7 * rules.peakLead)
  const peakDate = addDays(peakCutoff, -((weekday(peakCutoff) + 7 - profile.longDay) % 7))
  const peakWeek = weekIndex(profile.start, peakDate)
  const weeks: Week[] = []
  let previousVolume = rules.initialVolume
  let taperReference = rules.initialVolume
  let lastTest = -1
  const restarts = [...data.restarts].sort((a, b) => a.from.localeCompare(b.from))

  for (let index = 0; index < count; index++) {
    const start = addDays(profile.start, index * 7)
    const end = [addDays(start, 6), profile.race].sort()[0]
    const restart = restarts.filter(item => item.from <= end && item.target <= index).at(-1)
    const resumed = restart ? Math.max(0, restart.source + index - restart.target) : index
    const calendarPhase = phaseAt(index, count, rules)
    const phase = calendarPhase === 'taper' ? 'taper' : phaseAt(resumed, count, rules)
    const recovery = (index + 1) % rules.recoveryEvery === 0 && calendarPhase !== 'taper'
    const reduced = data.reducedWeeks.includes(index)
    const days = Array.from({ length: daysBetween(start, end) + 1 }, (_, offset) => addDays(start, offset))
    const weekdays = runDays(profile.longDay, phase === 'base' ? rules.baseDays : profile.days, training.runWeekdays)
    const candidates = days.filter(date => date < profile.race && weekdays.includes(weekday(date)))
    const longDate = candidates.find(date => weekday(date) === profile.longDay)
    const regular = candidates.filter(date => date !== longDate)
    const qualityDate = regular.find(date => {
      const beforeLong = (profile.longDay + 7 - weekday(date)) % 7
      return beforeLong >= 3 && beforeLong <= 5
    })
    const fraction = Math.min(1, resumed / Math.max(1, Math.round(count * rules.baseShare / 100) - 1))
    const dueIn = index - lastTest
    const testDue = training.retests && (dueIn >= rules.retestEvery
      || (lastTest >= 0 && dueIn >= Math.max(4, rules.retestEvery - 1) && (index + 2) % rules.recoveryEvery === 0))
      && index < peakWeek && phase !== 'taper' && !recovery && !reduced && index > 0
    let volume = index === 0 ? rules.initialVolume : Math.min(rules.maxVolume, downTenth(previousVolume * (1 + rules.growth / 100)))
    if (recovery) volume = downTenth(previousVolume * (1 - rules.recoveryDrop / 100))
    if (calendarPhase === 'taper') {
      const progress = rules.taperWeeks === 1 ? 1 : Math.max(0, 1 - (count - 1 - index) / (rules.taperWeeks - 1))
      const drop = rules.taperFirst + (rules.taperLast - rules.taperFirst) * progress
      volume = downTenth(Math.min(volume, taperReference * (1 - drop / 100)))
    }
    if (restart?.target === index) volume = Math.min(volume, weeks[restart.source]?.volume ?? previousVolume)
    if (reduced) volume = downTenth(volume * (1 - rules.painDrop / 100))
    if (candidates.length === 0) volume = 0

    const testDate = testDue && volume >= 11 && qualityDate ? qualityDate : undefined
    if (testDate) lastTest = index
    const otherDays = regular.length - Number(Boolean(testDate))
    const minEasy = phase === 'peak' ? 1 : 1.5
    const capacity = Math.max(0, downTenth(volume - (testDate ? 5 : 0) - otherDays * minEasy))
    const targetLong = phase === 'taper' ? Math.min(index === count - 1 ? 6 : 10, volume * 0.5)
      : desiredLong(resumed, count, phase, recovery, peakWeek, rules)
    const afterPeakLimit = (weeks[peakWeek]?.sessions.find(session => session.kind === 'long')?.km ?? 10) * 0.8
    const priorMax = Math.max(0, ...weeks.flatMap(week => week.sessions.filter(session => session.kind === 'long').map(session => session.km)))
    const longLimit = peakWeek < 0 ? rules.baseLong : index < peakWeek ? rules.peakLong - 1 : index === peakWeek ? rules.peakLong : afterPeakLimit
    const longKm = longDate ? downTenth(Math.min(capacity, targetLong, longLimit, index === 0 ? rules.firstLong : (priorMax || rules.firstLong) + 1.5)) : 0
    const easyPool = Math.max(0, downTenth(volume - longKm - (testDate ? 5 : 0)))
    const raceSegment = training.quality && phase === 'peak' && !recovery && !reduced && !testDate && longKm >= 12
      ? downTenth(Math.min(2, volume * 0.15)) : 0
    const partial = days.length < 7
    const sessions = candidates.flatMap((date): Session[] => {
      const role = date === longDate ? 'long' : 'run'
      const easyIndex = regular.filter(day => day !== testDate).indexOf(date)
      const shared = otherDays > 0 ? downTenth(easyPool / otherDays) : 0
      const remainder = easyIndex === 0 ? nearestTenth(easyPool - shared * otherDays) : 0
      let km = date === longDate ? longKm : date === testDate ? 5 : nearestTenth(shared + remainder)
      if (partial) km = Math.min(km, date === longDate ? 5 : 3)
      if (km < 0.5) return []
      let kind: Kind = role === 'long' ? 'long' : 'easy'
      const neighboringLong = (profile.longDay + 7 - weekday(date)) % 7 <= 1 || (weekday(date) + 7 - profile.longDay) % 7 <= 1
      if (date === testDate) kind = 'test'
      else if (training.quality && date === qualityDate && !testDate && !neighboringLong && !recovery && !reduced && km >= 2 && daysBetween(date, profile.race) >= 3) {
        if (phase === 'build') kind = resumed % 2 ? 'strides' : 'tempo'
        if (phase === 'peak' && raceSegment === 0) kind = 'target'
        if (phase === 'taper') kind = 'strides'
      }
      const fast = Math.max(0.2, downTenth(Math.min(volume * 0.2, km * 0.35)))
      const guidance = instructions(kind, phase, fraction, fast, rules)
      if (kind === 'long' && raceSegment > 0) return [{
        id: calendarId(date, role), date, kind, km, raceSegmentKm: raceSegment, ratio: guidance.ratio,
        detail: 'Mulai dan akhiri di pace mudah. Bila bugar, sisipkan ' + raceSegment.toLocaleString('id-ID') + ' km di pace target race pada bagian tengah.',
      }]
      return [{ id: calendarId(date, role), date, kind, km, ...guidance }]
    })
    const offDays = days.filter(date => date < profile.race && !sessions.some(session => session.date === date))
    const strengthDays = training.strengthWeekdays.length
      ? offDays.filter(date => training.strengthWeekdays.includes(weekday(date)))
      : offDays
    const exerciseNames = training.exercises.map(id => strengthCatalog[id].name).join(', ')
    strengthDays.slice(0, Math.min(rules.strengthCount, Math.max(0, offDays.length - 1))).forEach(date => sessions.push({
      id: calendarId(date, 'strength'), date, km: 0, minutes: rules.strengthMinutes, kind: 'strength', ratio: 'Opsional',
      detail: exerciseNames + '. Lakukan ' + rules.strengthSets + ' set, ' + rules.strengthReps + ' repetisi per gerakan dinamis, dan tahan plank ' + rules.plankSeconds + ' detik jika dipilih.',
    }))
    if (index === count - 1) sessions.push({
      id: calendarId(profile.race, 'race'), date: profile.race, km: RACE_KM, kind: 'race',
      ratio: 'Lari-jalan sesuai rencana', detail: 'Mulai dengan ritme yang sudah dilatih. Gunakan pos minum dan sesuaikan pace dengan kondisi tubuh.',
    })
    const actual = nearestTenth(sessions.reduce((sum, session) => sum + (session.kind === 'race' ? 0 : session.km), 0))
    weeks.push({ index, start, end, phase, recovery, reduced, volume: actual, sessions: sessions.sort((a, b) => a.date.localeCompare(b.date)) })
    previousVolume = actual || previousVolume
    if (index === count - rules.taperWeeks - 1) taperReference = actual || previousVolume
  }

  const peakLong = weeks[peakWeek]?.sessions.find(session => session.kind === 'long')
  if (peakLong) {
    const maximumBeforePeak = Math.max(0.5, downTenth(peakLong.km - 0.1))
    for (const week of weeks.slice(0, peakWeek)) {
      const long = week.sessions.find(session => session.kind === 'long')
      const easy = week.sessions.filter(session => session.kind === 'easy')
      if (long && long.km > maximumBeforePeak && easy.length) {
        const extra = nearestTenth(long.km - maximumBeforePeak)
        const share = downTenth(extra / easy.length)
        long.km = maximumBeforePeak
        easy.forEach((session, index) => {
          const amount = index === 0 ? nearestTenth(extra - share * (easy.length - 1)) : share
          session.km = nearestTenth(session.km + amount)
        })
      }
    }
  }
  // Apply individual changes after progression so one short run cannot shift later weeks.
  const easy = new Set(data.readiness?.map(c=>c.easyId))
  if (easy.size) for (const week of weeks) {
    week.sessions = week.sessions.map(s => easy.has(s.id) ? lighten(s) : s)
    week.volume = nearestTenth(week.sessions.reduce((sum,s)=>sum+(s.kind==='race'?0:s.km),0))
  }
  return weeks
}
