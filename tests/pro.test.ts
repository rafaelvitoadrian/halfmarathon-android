import test from 'node:test'
import assert from 'node:assert/strict'
import { outBack, retrace } from '../src/domain/explore'
import { attempts, segments, detect, segmentCode, readSegment } from '../src/domain/segments'
import { effort, zonesOf, paceStats, fitness, raceEstimate, readiness } from '../src/domain/performance'
import { demoData } from '../src/domain/state'
import { parseJournal } from '../src/domain/journal'
import { gpxText } from '../src/domain/atlas'
import type { Point, Run } from '../src/domain/model'

const straight = Array.from({ length: 151 }, (_, i): Point => [0, i * 9, i * 6, i * 10, 1, i])
const data = demoData()
const run: Run = {
  ...data.runs[0],
  date: '2027-01-10',
  km: 1.5,
  seconds: 900,
  track: straight,
  rpe: 4,
  segment: { name: 'Taman', from: 0, to: 150 },
}
test('Generator membuat 5, 10, dan 21,1 km dari lintasan pendek tanpa melompati celah', () => {
  for (const km of [5, 10, 21.1]) {
    const result = outBack(straight, km)
    assert.equal(result.points.at(-1)?.[3], km * 1000)
    assert.deepEqual(result.points.at(-1)?.slice(0, 2), [0, 0])
    assert.ok(result.points.every((p, i) => !i || p[3] >= result.points[i - 1][3]))
    assert.ok(result.cues.some((c) => c.text === 'Putar balik'))
    parseJournal(
      JSON.stringify({ ...data, courses: [{ ...result, id: crypto.randomUUID(), name: 'Putaran' }] }),
    )
  }
  assert.throws(() => outBack(straight.slice(0, 4), 5))
  assert.throws(() => outBack(straight, Infinity))
})
test('Kembali ke awal berhenti pada jeda dengan lompatan GPS', () => {
  const back = retrace([...straight, [0, 4010, 940, 1500, 2], [0, 4100, 980, 1600, 2]])
  assert.deepEqual(
    back.map((p) => p[3]),
    [0, 100],
  )
})
test('Segmen menolak rute menyimpang, menerima arah yang benar dan menghitung peringkat', () => {
  const list = segments([run])
  let state = detect(list, straight[0])
  assert.ok(state)
  assert.equal(detect(list, [800, 40, 6, 10, 1], state), undefined)
  for (const p of straight) state = detect(list, p, state)
  assert.ok(state?.done)
  assert.equal(attempts(list[0], [run])[0].seconds, 900)
})
test('Kode segmen hanya berisi statistik dan identitas pilihan', () => {
  const s = segments([run])[0],
    score = { name: s.name, alias: 'Uji', meters: s.meters, seconds: 900 }
  const code = segmentCode(score)
  assert.deepEqual(readSegment(code, s), score)
  assert.throws(() => readSegment(code, { ...s, name: 'Jalur lain' }))
  assert.throws(() => readSegment('bukan kode', s))
})
test('Waktu zona tidak mengisi jeda panjang dan RPE menggantikan sampel jarang', () => {
  assert.deepEqual(
    zonesOf(
      [
        [0, 100],
        [5, 125],
        [10, 145],
        [15, 165],
        [20, 190],
      ],
      25,
      200,
    ),
    [5, 5, 5, 5, 5],
  )
  assert.equal(
    effort(
      {
        ...run,
        pulse: [
          [0, 120],
          [890, 145],
        ],
      },
      200,
    )?.source,
    'RPE',
  )
  assert.equal(
    effort(
      {
        ...run,
        seconds: 10,
        pulse: [
          [0, 120],
          [5, 145],
        ],
      },
      200,
    )?.source,
    'Detak jantung',
  )
  assert.equal(effort(run)?.load, 60)
})
test('Tanjakan mengurangi estimasi pace datar dan tidak mengarang elevasi', () => {
  assert.ok(paceStats(straight).gap! < 600)
  assert.equal(paceStats(straight.map(([a, b, c, d, e]) => [a, b, c, d, e])).gap, undefined)
})
test('Tren menyingkirkan masa depan dan menandai lonjakan mingguan', () => {
  const f = fitness(
    [run, { ...run, km: 2, date: '2027-01-17' }, { ...run, km: 10, date: '2027-01-18' }],
    '2027-01-17',
  )
  assert.equal(f.current, 2)
  assert.equal(f.spike, true)
  assert.equal(f.easy, 100)
})
test('Kesiapan mempertimbangkan durasi tidur, perubahan HRV dan denyut istirahat', () => {
  const wellness = Array.from({ length: 6 }, (_, i) => ({ date: '2027-01-0' + (i + 1), hrv: 50, rest: 60 }))
  const check = readiness(
    { ...data, runs: [], wellness: [...wellness, { date: '2027-01-07', sleep: 300, hrv: 32, rest: 75 }] },
    '2027-01-07',
  )
  assert.equal(check?.score, 45)
})
test('Prediksi lomba menyertakan waktu jeda dan tidak menebak sebelum 100 m', () => {
  assert.equal(raceEstimate(20, 20, 30, 12600).finish, undefined)
  assert.equal(raceEstimate(5800, 10000, 5900, 12600).finish, 5900 + 11097.5 * 0.58)
  assert.ok(raceEstimate(12000, 20000, 12800, 12600).margin! < 0)
})
test('Migrasi jurnal lama, data kesehatan dan ekspor privat', () => {
  const old = parseJournal(JSON.stringify(data))
  const next = parseJournal(
    JSON.stringify({
      ...old,
      maxHR: 190,
      runs: [{ ...run, pulse: [[0, 123]], time: '06:15' }],
      wellness: [{ date: '2027-01-07', sleep: 320 }],
    }),
  )
  assert.equal(next.runs[0].pulse![0][1], 123)
  assert.equal(next.wellness![0].sleep, 320)
  assert.ok(!gpxText(straight, 200).includes('lon="0"'))
})
test('Zona pribadi selalu memotong jejak, termasuk bila radius kedua ujung dimatikan', () => {
  const xml = gpxText(straight, 0, { lat: 0, lng: 675, metres: 200 })
  assert.equal(xml.includes('lon="0.00675"'), false)
  assert.equal(xml.match(/<trkseg>/g)?.length, 2)
})
