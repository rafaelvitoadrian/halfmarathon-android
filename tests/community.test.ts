import test from 'node:test'
import assert from 'node:assert/strict'
import { demoData } from '../src/domain/state'
import { appSchema } from '../src/domain/model'
import { monthlyGoals, weeklyTrend, shoeTotals, publicStats } from '../src/domain/community'

const data = demoData()
const run = (date: string, km: number) => ({ ...data.runs[0], date, km, seconds: km * 600 })
const sessions = [
  run('2026-12-31', 2),
  run('2027-01-03', 4),
  run('2027-01-04', 5),
  run('2027-01-04', 1),
  run('2027-01-05', 10),
]
test('Beranda memisahkan Senin dan Minggu, tanpa sesi mendatang', () => {
  const weeks = weeklyTrend(sessions, '2027-01-04')
  assert.equal(weeks.length, 12)
  assert.deepEqual(weeks.at(-1), { start: '2027-01-04', km: 6, count: 2, seconds: 3600 })
  assert.equal(weeks.at(-2)?.km, 6)
})
test('Tantangan hanya menghitung hari aktif unik dan lari bulan berjalan', () => {
  assert.deepEqual(
    monthlyGoals(sessions, '2027-01-04').map((x) => x.value),
    [10, 2, 5],
  )
})
test('Cadangan lama diterima dan cadangan baru mempertahankan sepatu, favorit, acara dan tantangan', () => {
  assert.ok(appSchema.safeParse(data).success)
  const id = crypto.randomUUID()
  const updated = {
    ...data,
    shoes: [{ id, name: 'Sepatu', initial: 70, limit: 100, retired: true }],
    runs: [{ ...data.runs[0], favorite: true, shoeId: id }],
    events: [{ id, title: 'Lari taman', date: '2027-01-06', time: '06:30', km: 4 }],
    challenges: [{ start: '2027-01-01', key: 'days' }],
  }
  const restored = appSchema.parse(JSON.parse(JSON.stringify(updated)))
  assert.equal(restored.runs[0].favorite, true)
  assert.deepEqual(restored.events, updated.events)
  assert.deepEqual(restored.challenges, updated.challenges)
  assert.equal(shoeTotals(restored)[0].km, 70 + updated.runs[0].km)
  assert.equal(shoeTotals({ ...restored, runs: [] })[0].km, 70)
  assert.equal(
    appSchema.safeParse({ ...updated, events: [...updated.events, ...updated.events] }).success,
    false,
  )
})
test('Berbagi hanya menampilkan statistik tanpa lokasi ataupun catatan', () => {
  const r = run('2027-01-01', 5)
  const summary = publicStats({
    ...r,
    notes: 'Rahasia',
    routeName: 'Alamat',
    track: [[123456, 234567, 0, 0, 0]],
  })
  assert.equal(summary, publicStats(r))
  assert.match(summary, /10:00\/km/)
})
