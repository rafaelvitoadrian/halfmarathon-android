import test from 'node:test'
import assert from 'node:assert/strict'
import { generatePlan } from '../src/domain/plan'
import { parseJournal } from '../src/domain/journal'
import { adaptation, checkSessions, demoData, earned, emptyData, isDone, runsFor, saveRun, trainingStreak, weekDone } from '../src/domain/state'

const data = emptyData(demoData().profile)
const weeks = generatePlan(data)
const first = weeks[0]
const runs = runsFor(first)
const strength = first.sessions.find(s => s.kind === 'strength')!

test('centang manual tetap tersimpan tanpa mengubah jarak, tes, dan catatan', () => {
  const legacy = parseJournal(JSON.stringify(data))
  const marked = checkSessions({ ...legacy, skipped: [runs[0].id] }, runs, runs[0].date, true)
  const restored = parseJournal(JSON.stringify(marked))
  assert.deepEqual(restored.checkedSessions, [runs[0].id])
  assert.deepEqual(restored.skipped, [])
  assert.equal(weekDone(restored, first), false)
  assert.deepEqual(restored.runs, [])
  assert.deepEqual(restored.tests, [])
  assert.equal(isDone(legacy, runs[0]), false)
  assert.equal(checkSessions(restored, runs, runs[0].date, true), restored)
})

test('centang mingguan menghitung streak dan mengabaikan kekuatan serta lomba yang belum finis', () => {
  const full = checkSessions(data, weeks.slice(0, 4).flatMap(runsFor), weeks[3].end, true)
  assert.ok(weekDone(full, first))
  assert.equal(trainingStreak(full, weeks, weeks[3].end), 4)
  assert.ok(earned(full, weeks).has('streak'))
  assert.equal(earned(full, weeks).has('5'), false)
  assert.equal(isDone(full, strength), false)
  const last = weeks.at(-1)!
  const end = checkSessions(full, last.sessions, last.end, true)
  assert.equal(weekDone(end, last), false)
  assert.ok(weekDone({ ...end, raceFinish: 12600 }, last))
})

test('membatalkan centang tidak menghapus catatan lari atau kekuatan opsional', () => {
  const marked = checkSessions(data, first.sessions, first.end, true)
  const logged = saveRun(marked, { ...demoData().runs[0], sessionId: runs[0].id })
  assert.ok(!logged.checkedSessions?.includes(runs[0].id))
  const undo = checkSessions(logged, runs, first.end, false)
  assert.equal(isDone(undo, runs[0]), true)
  assert.equal(isDone(undo, runs[1]), false)
  assert.equal(isDone(undo, strength), true)
  assert.equal(weekDone(undo, first), false)
  assert.equal(undo.runs.length, 1)
})

test('adaptasi memperhitungkan kehadiran lari tanpa menganggap latihan kekuatan sebagai lari', () => {
  const target = weeks[3]
  const optional = checkSessions(data, target.sessions.filter(s => s.kind === 'strength'), target.end, true)
  assert.ok(adaptation(optional, target.end))
  assert.equal(adaptation(checkSessions(optional, runsFor(target), target.end, true), target.end), null)
})
