import assert from 'node:assert/strict'
import test from 'node:test'
import { healthItem, healthId, healthKm, matchRun, samsung, sourceName } from '../src/domain/health'
import { demoData } from '../src/domain/state'
import { parseJournal } from '../src/domain/journal'

const item = { id: 'abc-123', date: '2026-08-14', meters: 5043, seconds: 3000, time: '07:00', source: samsung }
const run = { ...demoData().runs[0], date: item.date, km: 5, seconds: 3020 }
test('Health Connect memvalidasi masukan dan meminta jarak manual jika tidak tersedia', () => {
  assert.equal(healthKm(item), 5.04)
  assert.equal(healthKm({ ...item, meters: 0 }), undefined)
  assert.equal(healthKm({ ...item, meters: 150001 }), undefined)
  assert.ok(!healthItem.safeParse({ ...item, id: 'abc&x=1' }).success)
  assert.ok(!healthItem.safeParse({ ...item, seconds: 0 }).success)
  assert.equal(sourceName(samsung), 'Samsung Health')
})
test('Sesi identik dan kemungkinan catatan ganda dibedakan', () => {
  assert.equal(matchRun(item, []), 'new')
  assert.equal(matchRun(item, [run]), 'similar')
  assert.equal(matchRun(item, [{ ...run, id: healthId(item), km: 6 }]), 'saved')
})
test('Asal dan ID sesi ikut cadangan JSON tanpa izin atau daftar sesi lain', () => {
  const data = demoData()
  const imported = { ...run, id: healthId(item), healthSource: samsung }
  const restored = parseJournal(JSON.stringify({ ...data, runs: [imported] }))
  assert.equal(restored.runs[0].healthSource, samsung)
  assert.equal(matchRun(item, restored.runs), 'saved')
})
