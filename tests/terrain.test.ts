import { test } from 'node:test'
import assert from 'node:assert/strict'
import { appSchema, type Point } from '../src/domain/model'
import { demoData } from '../src/domain/state'
import { areaBounds } from '../src/domain/offline'
import { gpxText } from '../src/domain/atlas'
import { terrain, ghostTime, fastestParts, suggestions, gapText } from '../src/domain/terrain'

const path: Point[] = [0, 5, 10, 15, 20, 25, 30].map((h, i) => [0, i * 90, i * 45, i * 100, 1, h])

test('Elevasi mengabaikan lonjakan tunggal dan tidak menyambung titik yang hilang', () => {
  assert.equal(terrain(path)?.up, 30)
  const altered: Point[] = structuredClone(path)
  altered[3][5] = 1900
  assert.equal(terrain(altered)?.high, 30)
  assert.equal(terrain([...path.slice(0, 2), [0, 180, 90, 200, 1], ...path.slice(4)])?.up, 15)
  assert.equal(
    terrain([
      [1, 1, 0, 0, 1],
      [1, 100, 30, 80, 1],
    ]),
    undefined,
  )
  assert.equal(terrain(path.map((p, i) => [p[0], p[1], p[2], p[3], i < 2 ? 1 : 2, p[5]] as Point))?.up, 25)
  assert.match(gpxText(path, 0), /<ele>0<\/ele>/)
})
test('Cadangan mendukung titik lama, ketinggian, dan peta, dengan batas yang divalidasi', () => {
  const data = demoData()
  data.runs[0].track = [[0, 0, 0, 0, 1], ...path.slice(1)]
  assert.deepEqual(appSchema.parse(data).runs[0].track, data.runs[0].track)
  data.offlineMaps = [
    {
      id: crypto.randomUUID(),
      name: 'Lapangan',
      ways: [{ kind: 'road', name: 'Jalan', line: [123, 124, 125, 126] }],
    },
  ]
  assert.deepEqual(appSchema.parse(data).offlineMaps, data.offlineMaps)
  data.offlineMaps[0].ways[0].line.push(10)
  assert.equal(appSchema.safeParse(data).success, false)
  delete data.offlineMaps
  data.runs[0].track[1] = [0, 0, 30, 100, 1, 80000]
  assert.equal(appSchema.safeParse(data).success, false)
})
test('Pembanding memakai waktu saat jarak sama dan menolak celah serta titik di luar rute', () => {
  assert.equal(ghostTime(path, 250), 112.5)
  assert.equal(ghostTime(path, 0), 0)
  assert.equal(ghostTime(path, 600), 270)
  assert.equal(ghostTime(path, 601), undefined)
  assert.equal(ghostTime([path[0], [1, 1, 10, 20, 2]], 10), undefined)
  assert.equal(gapText(-27), '0:27 lebih cepat')
  assert.deepEqual(fastestParts(path), [{ label: '400 m', seconds: 180, pace: 450 }])
})
test('Rekomendasi mengurutkan berdasarkan jarak GPS, membuang duplikat dan memeriksa titik akhir', () => {
  const r = demoData().runs[0]
  const loop = path.map((p, i): Point => [p[0], i === 6 ? 0 : p[1], p[2], p[3], 1])
  const runs = [
    { ...r, id: 'far', track: path },
    { ...r, id: 'same', track: path },
    { ...r, id: 'round', track: loop },
  ]
  assert.deepEqual(
    suggestions({ runs }, 0.6, false).map((r) => r.id),
    ['far', 'round'],
  )
  assert.deepEqual(
    suggestions({ runs }, 0.6, true).map((r) => r.id),
    ['round'],
  )
  assert.equal(suggestions({ runs }, 9, false).length, 0)
  assert.equal(suggestions({ runs }, NaN, false).length, 0)
})
test('Batas area publik dibulatkan, tanpa waktu dan lokasi GPS persis', () => {
  assert.equal(areaBounds([-620032, 10681002, 800, 600, 1]), '-6.21,106.8,-6.19,106.82')
})
