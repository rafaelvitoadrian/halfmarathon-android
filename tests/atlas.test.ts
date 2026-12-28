import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoData } from '../src/domain/state'
import { halfPaces, displayRuns, gpxText, legs, similarRuns, visits } from '../src/domain/atlas'
import type { Point } from '../src/domain/model'

const straight = Array.from({ length: 11 }, (_, i): Point => [0, i * 100, i * 60, i * 111, 1])

test('Frekuensi menghitung satu kunjungan per sesi, walau GPS diam atau berulang', () => {
  assert.deepEqual(
    visits([[straight[0], straight[0], straight[1]], [straight[0]]]).map((c) => c.count),
    [2, 1],
  )
  assert.equal(visits([]).length, 0)
})

test('Jeda memisahkan garis dan segmen GPX', () => {
  const path = straight.map((p, i): Point => [p[0], p[1], p[2], p[3], i < 4 ? 1 : 2])
  assert.deepEqual(
    legs(path).map((s) => s.length),
    [4, 7],
  )
  assert.equal(gpxText(path, 0).match(/<trkseg>/g)?.length, 2)
})
test('Ekspor menyembunyikan titik di kedua ujung, termasuk saat melintas lagi', () => {
  const xml = gpxText([...straight.slice(0, 5), straight[0], ...straight.slice(5)], 200)
  assert.equal(xml.match(/<trkseg>/g)?.length, 2)
  assert.equal(xml.match(/<trkpt /g)?.length, 7)
  assert.doesNotMatch(xml, /lon="(?:0|0.001|0.009|0.01)"|<time>|<name>/)
  assert.throws(() => gpxText(straight, 500), /Tidak ada lintasan/)
})
test('Jalur contoh tidak ditulis ke jurnal dan hanya tampil di mode demo', () => {
  const { runs } = demoData()
  const display = displayRuns(runs, true)
  assert.equal(display.filter((r) => r.track).length, 6)
  assert.ok(!runs.some((r) => r.track))
  assert.equal(displayRuns(runs, false), runs)
  const ref = display.find((r) => r.id === 'demo-11')!
  const others = similarRuns(ref, display)
  assert.equal(others.length, 2)
  assert.ok(others[0].seconds <= others[1].seconds)
})
test('Perbandingan mengenali lintasan dengan interval GPS berbeda dan menolak arah terbalik dan pintasan', () => {
  const r = { ...demoData().runs[0], track: straight }
  const reversed = straight.map((p, i): Point => [0, (10 - i) * 100, p[2], p[3], 1])
  const changed = straight.map((p, i): Point => [i > 2 && i < 7 ? 200 : 0, p[1], p[2], p[3], 1])
  const matches = similarRuns(r, [
    r,
    { ...r, id: 'reverse', track: reversed },
    { ...r, id: 'shortcut', track: changed },
    { ...r, id: 'sparse', track: straight.filter((_, i) => i % 2 === 0) },
  ])
  assert.deepEqual(
    matches.map((m) => m.id),
    ['sparse'],
  )
})

test('Paruh lari memakai jarak, interpolasi detik aktif, dan menghindari celah GPS', () => {
  const path: Point[] = [
    [0, 0, 0, 0, 1],
    [0, 800, 540, 900, 1],
    [0, 1800, 1090, 2000, 1],
  ]
  assert.deepEqual(halfPaces(path), { first: 590, second: 500, difference: -90 })
  path[2][4] = 2
  assert.equal(halfPaces(path), undefined)
  assert.equal(halfPaces(straight.slice(0, 3)), undefined)
})
