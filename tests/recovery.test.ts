import test from 'node:test'
import assert from 'node:assert/strict'
import { demoData } from '../src/domain/state'
import { generatePlan } from '../src/domain/plan'
import { parseJournal } from '../src/domain/journal'
import { advise, reviewRun, saveCheck, easyKm, type Check } from '../src/domain/recovery'
const data = demoData()
const today: Check = { date: '2027-01-22', sleep: 'good', energy: 'normal', body: 'fine' }
const yesterday = { ...data.runs[0], date: '2027-01-21' }
test('Saran mengabaikan sesi mendatang dan beban lama', () => {
  assert.equal(
    advise(today, [
      { ...yesterday, date: '2027-01-23', pain: true },
      { ...yesterday, date: '2027-01-15', pain: true },
    ]).mode,
    'plan',
  )
  assert.equal(advise(today, [{ ...yesterday, rpe: 8 }]).mode, 'easy')
  assert.equal(advise(today, [{ ...yesterday, date: today.date }]).mode, 'rest')
})
test('Nyeri mendahului energi tinggi, dua keluhan memicu istirahat', () => {
  assert.equal(advise({ ...today, energy: 'high', body: 'pain' }, []).mode, 'rest')
  assert.equal(advise({ ...today, sleep: 'poor', body: 'stiff' }, []).mode, 'rest')
  assert.equal(advise(today, [{ ...yesterday, pain: true }]).mode, 'rest')
  assert.equal(advise({ ...today, energy: 'low' }, []).mode, 'easy')
})
test('Cadangan lama, cek yang diedit dan validasi tanggal', () => {
  assert.equal(parseJournal(JSON.stringify(data)).readiness, undefined)
  const updated = saveCheck(saveCheck(data, today), { ...today, energy: 'low' })
  assert.deepEqual(parseJournal(JSON.stringify(updated)).readiness, [{ ...today, energy: 'low' }])
  assert.throws(() => parseJournal(JSON.stringify({ ...data, readiness: [today, today] })))
  assert.throws(() => parseJournal(JSON.stringify(saveCheck(data, { ...today, easyId: '2027-01-23-run' }))))
})
test('Sesi ringan hanya mengubah satu sesi termasuk volume dan bisa dibatalkan', () => {
  const weeks = generatePlan(data)
  const session = weeks[5].sessions.find((s) => s.date === today.date)!
  assert.ok(session.km > 0.5)
  const next = saveCheck(data, { ...today, body: 'stiff', easyId: session.id })
  const plan = generatePlan(parseJournal(JSON.stringify(next)))
  assert.equal(plan[5].sessions.find((s) => s.id === session.id)?.km, easyKm(session.km))
  assert.ok(plan[5].volume < weeks[5].volume)
  assert.deepEqual(plan.slice(6), weeks.slice(6))
  assert.deepEqual(generatePlan(saveCheck(next, today)), weeks)
})
test('Evaluasi menyesuaikan nyeri, target, durasi dan usaha', () => {
  assert.match(reviewRun({ ...yesterday, pain: true }).tip, /nyeri/)
  assert.match(reviewRun({ ...yesterday, rpe: 9 }).tip, /tinggi/)
  assert.match(reviewRun({ ...yesterday, seconds: 3800 }).tip, /panjang/)
  assert.match(
    reviewRun(
      { ...yesterday, km: 1 },
      generatePlan(data)[0].sessions.find((s) => s.km > 1),
    ).summary,
    /di bawah/,
  )
})
