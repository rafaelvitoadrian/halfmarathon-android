import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from '../src/domain/calendar'
import { trainingSchema } from '../src/domain/config'
import { addDays, clock, daysBetween, parseClock, weekday } from '../src/domain/date'
import { appSchema, DEFAULT_START, RACE_KM, type Profile, type Run } from '../src/domain/model'
import { fiveKAt, generatePlan, predict, zones } from '../src/domain/plan'
import { adaptation, demoData, earned, emptyData, recentPain, saveRun, updateTraining } from '../src/domain/state'

const profile: Profile = {
  name: 'Nara', start: DEFAULT_START, race: '2027-07-25', fiveK: 2700, cot: 12600, days: 3, longDay: 0,
}

test('program default 32 minggu, fase, recovery, taper, tes, dan hari istirahat', () => {
  for (const days of [3, 4] as const) {
    const weeks = generatePlan(emptyData({ ...profile, days }))
    assert.equal(weeks.length, 32)
    assert.deepEqual(weeks.map(week => week.phase).reduce<Record<string, number>>((counts, phase) => {
      counts[phase] = (counts[phase] ?? 0) + 1
      return counts
    }, {}), { base: 10, build: 11, peak: 9, taper: 2 })
    const longest = weeks.flatMap(week => week.sessions).filter(session => session.kind === 'long')
      .reduce((best, session) => best.km > session.km ? best : session)
    assert.equal(longest.date, addDays(profile.race, -21))
    assert.ok(longest.km >= 18 && longest.km <= 19)
    assert.ok(longest.raceSegmentKm && longest.raceSegmentKm < longest.km * 0.2)
    assert.equal(weeks[0].sessions.find(session => session.kind === 'long')?.km, 5)
    assert.equal(weeks.at(-1)?.sessions.at(-1)?.km, RACE_KM)
    const testWeeks = weeks.filter(week => week.sessions.some(session => session.kind === 'test'))
    assert.equal(testWeeks[0].index + 1, 5)
    testWeeks.slice(1).forEach((week, index) => {
      assert.ok(week.index - testWeeks[index].index >= 4 && week.index - testWeeks[index].index <= 6)
    })
    weeks.forEach((week, index) => {
      assert.ok(week.sessions.length <= 6)
      if (week.phase === 'base') assert.equal(week.sessions.filter(session => session.km > 0).length, 3)
      if (!index) return
      const previous = weeks[index - 1].volume
      assert.ok(week.volume <= previous * 1.1 + 0.001)
      if (week.recovery) assert.ok(week.volume <= previous * 0.8 + 0.001 && week.volume >= previous * 0.75)
    })
    assert.ok(Math.abs(weeks[30].volume - weeks[29].volume * 0.7) < 0.11)
    assert.ok(Math.abs(weeks[31].volume - weeks[29].volume * 0.5) < 0.11)
  }
})

test('tanggal mulai, hari long run, dan race parsial menghormati kalender', () => {
  for (let longDay = 0; longDay < 7; longDay++) {
    const current = { ...profile, start: '2027-01-06', race: '2027-08-03', days: 4 as const, longDay }
    const weeks = generatePlan(emptyData(current))
    const sessions = weeks.flatMap(week => week.sessions)
    assert.ok(sessions.every(session => session.date >= current.start && session.date <= current.race))
    const long = sessions.filter(session => session.kind === 'long')
    assert.ok(long.every(session => weekday(session.date) === longDay))
    const max = long.reduce((best, session) => best.km > session.km ? best : session)
    assert.ok(daysBetween(max.date, current.race) >= 21 && daysBetween(max.date, current.race) <= 27)
    assert.deepEqual(sessions.filter(session => session.date === current.race).map(session => session.kind), ['race'])
  }
})

test('program singkat dan race di hari mulai tetap valid', () => {
  const immediate = generatePlan(emptyData({ ...profile, race: profile.start }))
  assert.equal(immediate.length, 1)
  assert.equal(immediate[0].sessions[0].kind, 'race')
  const short = generatePlan(emptyData({ ...profile, race: addDays(profile.start, 66) }))
  assert.equal(short.length, 10)
  assert.ok(short.every(week => week.sessions.every(session => session.kind === 'race' || session.km < 15)))
})

test('tes 5 km mengkalibrasi zona dan menghasilkan prediksi Riegel', () => {
  const base = emptyData(profile)
  const result = saveRun(base, {
    id: 'test', date: '2027-01-13', km: 5, seconds: 2550, rpe: 7, notes: '', pain: false, nonstop: true, retest: true,
  })
  assert.equal(fiveKAt(result, '2027-01-12'), 2700)
  assert.equal(fiveKAt(result, '2027-01-13'), 2550)
  assert.deepEqual(zones(2550), {
    easy: [555, 600], long: [555, 600], race: [540, 560], target: [540, 560],
    tempo: [520, 535], strides: [495, 510], test: [510, 510], strength: [],
  })
  assert.equal(clock(predict(2700), true), '3:27:01')
  assert.equal(parseClock('3:30:00'), 12600)
  assert.equal(parseClock('45:00'), 2700)
  assert.ok(Number.isNaN(parseClock('2:80')))
  assert.ok(earned(result, generatePlan(result)).has('pb'))
})

test('dua sesi nyeri mengurangi minggu berikutnya dan catatan bertahan setelah adaptasi', () => {
  const base = emptyData(profile)
  const run: Run = { id: 'a', sessionId: '2026-12-16-run', date: '2026-12-16', km: 5, seconds: 2700, rpe: 5, notes: '', pain: true, nonstop: true, retest: false }
  const two = saveRun(saveRun(base, run), { ...run, id: 'b', date: '2026-12-18', sessionId: '2026-12-18-run' })
  assert.equal(recentPain(two), true)
  assert.deepEqual(two.reducedWeeks, [1])
  const weeks = generatePlan(two)
  assert.equal(weeks[1].volume, 13.2)
  assert.equal(adaptation(two, '2026-12-25'), null)
  assert.equal(adaptation(two, '2026-12-26')?.back, 1)
  assert.equal(adaptation(two, '2027-01-02')?.back, 2)
  const offer = adaptation(two, '2027-01-02')!
  const adjusted = { ...two, restarts: [{ source: offer.source, target: offer.target, from: addDays(profile.start, offer.target * 7) }] }
  assert.deepEqual(generatePlan(adjusted).slice(0, offer.target), weeks.slice(0, offer.target))
})

test('demo, validasi backup, dan ekspor kalender', () => {
  const demo = demoData()
  assert.ok(appSchema.safeParse(JSON.parse(JSON.stringify(demo))).success)
  assert.ok(!appSchema.safeParse({ ...demo, version: 2 }).success)
  assert.ok(!appSchema.safeParse({ ...demo, runs: [demo.runs[0], demo.runs[0]] }).success)
  const weeks = generatePlan(demo)
  assert.ok(earned(demo, weeks).size >= 3)
  const file = calendar(demo, weeks)
  assert.ok(file.startsWith('BEGIN:VCALENDAR\r\n'))
  assert.ok(file.includes('DTSTART;VALUE=DATE:20270725\r\n'))
  assert.ok(file.includes('SUMMARY:Half marathon · 21\\,1 km'))
  assert.ok(file.split('\r\n').every(line => Buffer.byteLength(line) <= 75))
})

test('cadangan lama menerima konfigurasi bawaan dan batas latihan divalidasi', () => {
  const { training, ...legacy } = demoData()
  const restored = appSchema.parse(legacy)
  assert.deepEqual(restored.training, training)
  assert.equal(trainingSchema.safeParse({ rules: { growth: 12 } }).success, false)
  assert.equal(trainingSchema.safeParse({ rules: { baseShare: 50, buildShare: 50 } }).success, false)
  assert.equal(trainingSchema.safeParse({ rules: { firstLong: 8, baseLong: 6 } }).success, false)
  assert.equal(trainingSchema.safeParse({ rules: { raceFast: 51, raceSlow: 50 } }).success, false)
  assert.equal(trainingSchema.safeParse({ exercises: [] }).success, false)
  assert.equal(trainingSchema.safeParse({ exercises: [], rules: { strengthCount: 0 } }).success, true)
})

test('jadwal kustom mematuhi hari pilihan, volume, frekuensi tes, dan pemulihan', () => {
  const training = trainingSchema.parse({
    rules: { initialVolume: 12, growth: 7, maxVolume: 18, recoveryEvery: 3, recoveryDrop: 25, baseRunStart: 3, baseWalk: 2 },
    runWeekdays: [2, 4],
    strengthWeekdays: [1, 5],
    retests: false,
    quality: false,
  })
  const weeks = generatePlan({ ...emptyData(profile), training })
  assert.equal(weeks[0].volume, 12)
  assert.deepEqual(weeks[0].sessions.filter(session => session.km > 0).map(session => weekday(session.date)), [2, 4, 0])
  assert.deepEqual(weeks[0].sessions.filter(session => session.kind === 'strength').map(session => weekday(session.date)), [1, 5])
  assert.match(weeks[0].sessions.find(session => session.kind === 'easy')!.ratio, /^3 menit lari \/ 2 menit jalan$/)
  assert.equal(weeks[2].recovery, true)
  assert.ok(weeks[2].volume <= weeks[1].volume * 0.75)
  for (const [index, week] of weeks.entries()) {
    assert.ok(week.volume <= 18)
    assert.ok(week.sessions.every(session => !['strides', 'tempo', 'test', 'target'].includes(session.kind) && !session.raceSegmentKm))
    if (index !== 0) assert.ok(week.volume <= weeks[index - 1].volume * 1.07 + 0.001)
  }
})

test('kekuatan memakai durasi dan gerakan pilihan, dengan minimal sehari istirahat penuh', () => {
  const training = trainingSchema.parse({
    rules: { strengthCount: 3, strengthMinutes: 23, strengthSets: 3, strengthReps: 12, plankSeconds: 35, baseDays: 4 },
    exercises: ['squat', 'plank'],
  })
  const weeks = generatePlan({ ...emptyData({ ...profile, days: 4 }), training })
  const first = weeks[0].sessions.filter(session => session.kind === 'strength')
  assert.equal(first.length, 2)
  assert.equal(first[0].minutes, 23)
  assert.match(first[0].detail, /Squat, Plank.*3 set.*12 repetisi.*35 detik/)
  assert.doesNotMatch(first[0].detail, /Lunge/)
  assert.ok(weeks.every(week => new Set(week.sessions.map(session => session.date)).size <= 6))
  const disabled = trainingSchema.parse({ rules: { strengthCount: 0 }, exercises: [] })
  assert.equal(generatePlan({ ...emptyData(profile), training: disabled }).flatMap(week => week.sessions).some(session => session.kind === 'strength'), false)
})

test('taper, pace, dan ambang adaptasi memakai konfigurasi baru', () => {
  const training = trainingSchema.parse({
    rules: { taperWeeks: 3, taperFirst: 25, taperLast: 55, easyFast: 55, easySlow: 105, repeatAfter: 9, rewindAfter: 18, painDrop: 30 },
  })
  const data = { ...emptyData(profile), training }
  const weeks = generatePlan(data)
  const reference = weeks[28].volume
  assert.equal(weeks.filter(week => week.phase === 'taper').length, 3)
  assert.ok(Math.abs(weeks[29].volume - reference * 0.75) < 0.11)
  assert.ok(Math.abs(weeks[31].volume - reference * 0.45) < 0.11)
  assert.deepEqual(zones(profile.fiveK, training).easy, [595, 645])
  assert.equal(adaptation(data, addDays(profile.start, 8)), null)
  assert.equal(adaptation(data, addDays(profile.start, 10))?.back, 1)
  assert.equal(adaptation(data, addDays(profile.start, 19))?.back, 2)
  const reduced = generatePlan({ ...data, reducedWeeks: [1] })
  assert.ok(Math.abs(reduced[1].volume - weeks[1].volume * 0.7) < 0.11)
})

test('mengubah profil memindahkan indeks adaptasi dan menjaga riwayat race', () => {
  const demo = demoData()
  const before = { ...demo, raceFinish: 12_000, reducedWeeks: [2], restarts: [{ from: addDays(demo.profile.start, 14), source: 1, target: 2 }] }
  const updated = updateTraining(before, { ...demo.profile, start: addDays(demo.profile.start, 7), race: addDays(demo.profile.race, 7) }, demo.training)
  assert.equal(updated.raceFinish, null)
  assert.equal(updated.runs[0].date, demo.profile.race)
  assert.equal(updated.runs[0].seconds, 12_000)
  assert.equal(updated.runs[0].rpe, undefined)
  assert.deepEqual(updated.runs.slice(1), demo.runs)
  assert.deepEqual(updated.tests, demo.tests)
  assert.deepEqual(updated.reducedWeeks, [1])
  assert.deepEqual(updated.restarts, [{ from: addDays(demo.profile.start, 14), source: 0, target: 1 }])
  assert.ok(appSchema.safeParse(updated).success)
})
