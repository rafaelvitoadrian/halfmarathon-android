import assert from 'node:assert/strict'
import test from 'node:test'
import { remainingAt, raceSplits } from '../src/domain/racePlan'
import { parseJournal } from '../src/domain/journal'
import { demoData, updateTraining } from '../src/domain/state'
import { racePlanSchema } from '../src/domain/model'

const plan = { target: 12300, stops: 240, gentle: true }
test('Waktu kumulatif termasuk empat jeda dan finis tepat pada target', () => {
  const times = raceSplits(plan)
  assert.deepEqual(
    times.map((s) => s.stopped),
    [60, 120, 180, 240, 240],
  )
  assert.equal(times.at(-1)?.elapsed, plan.target)
  assert.ok(times[0].pace > times[1].pace)
  assert.ok(times.every((s, i) => !i || s.elapsed > times[i - 1].elapsed))
})
test('Pace merata mempertahankan target tanpa jeda', () => {
  const splits = raceSplits({ ...plan, stops: 0, gentle: false })
  assert.ok(splits.every((s) => s.pace === splits[0].pace))
  assert.equal(splits.at(-1)?.elapsed, 12300)
})
test('Sisa waktu mengecualikan jeda dan membulatkan ke bawah untuk COT ketat', () => {
  const time = raceSplits(plan)[0].elapsed + 120
  const at = remainingAt(plan, 12600, 0, time)!
  assert.equal(at.difference, 120)
  assert.equal(at.margin, 180)
  assert.ok(at.pace * 16.0975 + time + 180 < 12600)
  assert.equal(remainingAt(plan, 12600, 3, 12700)?.pace, 0)
  assert.equal(remainingAt(plan, 12600, 4, 12700), undefined)
  assert.equal(remainingAt(plan, 12600, 1, 0), undefined)
})
test('Cadangan lama dapat dibuka dan strategi disetel ulang saat lomba berubah', () => {
  const data = demoData()
  assert.equal(parseJournal(JSON.stringify(data)).racePlan, undefined)
  const saved = parseJournal(JSON.stringify({ ...data, racePlan: plan }))
  assert.deepEqual(saved.racePlan, plan)
  assert.equal(
    updateTraining(saved, { ...data.profile, race: '2027-08-01' }, data.training).racePlan,
    undefined,
  )
  assert.equal(racePlanSchema.safeParse({ ...plan, stops: 2000 }).success, false)
})
