import type { AppData, Point } from './model'
export type Area = NonNullable<AppData['offlineMaps']>[number]
type Way = Area['ways'][number]
type LatLng = { lat: number; lon: number }
const bad = 'Peta tidak terbaca. Gunakan file OpenStreetMap .osm berisi jalan.'
const tooLarge = 'Area terlalu luas atau padat. Pilih potongan peta lebih kecil.'
export function areaBounds(p: Point) {
  // Snap to a public grid. Only the box is sent, never the activity trace.
  const x = Math.round(p[0] / 1000),
    y = Math.round(p[1] / 1000)
  return [(x - 1) / 100, (y - 1) / 100, (x + 1) / 100, (y + 1) / 100].join(',')
}
function collect() {
  const ways: Way[] = []
  let size = 0
  function add(tags: Record<string, string>, points: LatLng[]) {
    let kind: Way['kind']
    if (tags.highway)
      kind = /^(trunk|motorway|primary|secondary|tertiary)$/.test(tags.highway)
        ? 'major'
        : /^(footway|path|steps|cycleway|track|pedestrian)$/.test(tags.highway)
          ? 'trail'
          : 'road'
    else if (tags.leisure === 'park') kind = 'park'
    else if (tags.natural === 'water') kind = 'water'
    else return
    if (
      !Array.isArray(points) ||
      points.length < 2 ||
      points.some(
        (p) =>
          !p ||
          !Number.isFinite(p.lat) ||
          !Number.isFinite(p.lon) ||
          Math.abs(p.lat) > 85 ||
          Math.abs(p.lon) > 180,
      )
    )
      return
    if (
      (kind === 'park' || kind === 'water') &&
      (points[0].lat !== points.at(-1)!.lat || points[0].lon !== points.at(-1)!.lon)
    )
      return
    size += points.length
    if (size > 30000 || ways.length >= 5000) throw Error(tooLarge)
    const line = points.flatMap((p) => [Math.round(p.lat * 1e5), Math.round(p.lon * 1e5)])
    ways.push({ kind, name: typeof tags.name === 'string' ? tags.name.slice(0, 80) : '', line })
  }
  function finish() {
    if (!ways.some((w) => w.kind !== 'park' && w.kind !== 'water')) throw Error(bad)
    return ways
  }
  return { add, finish }
}

export function readOsm(text: string) {
  if (text.length > 8000000) throw Error(tooLarge)
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error(bad)
  const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
  if (root.localName !== 'osm' || root.querySelector('parsererror')) throw Error(bad)
  const nodes = new Map<string, LatLng>()
  for (const n of root.querySelectorAll('node[id][lat][lon]')) {
    const lat = n.getAttribute('lat')!.trim(),
      lon = n.getAttribute('lon')!.trim()
    if (lat && lon) nodes.set(n.getAttribute('id')!, { lat: +lat, lon: +lon })
  }
  const { add, finish } = collect()
  for (const w of root.querySelectorAll('way')) {
    const tags = Object.fromEntries(
      Array.from(w.querySelectorAll('tag[k][v]'), (t) => [t.getAttribute('k')!, t.getAttribute('v')!]),
    )
    const path = Array.from(w.querySelectorAll('nd[ref]'), (n) => nodes.get(n.getAttribute('ref')!))
    if (path.every((p) => p !== undefined)) add(tags, path)
  }
  return finish()
}

export async function downloadArea(p: Point, signal: AbortSignal) {
  const box = areaBounds(p)
  const query =
    '[out:json][timeout:15];(way[highway](' +
    box +
    ');way[leisure=park](' +
    box +
    ');way[natural=water](' +
    box +
    '););out geom;'
  const res = await fetch('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(query), {
    signal,
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  })
  if (!res.ok || !res.body) throw Error('Layanan peta belum tersedia. Coba lagi nanti atau impor file .osm.')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = '',
    size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > 8000000) {
      await reader.cancel()
      throw Error(tooLarge)
    }
    text += decoder.decode(value, { stream: true })
  }
  const result = JSON.parse(text + decoder.decode())
  if (result.remark || !Array.isArray(result.elements)) throw Error('Peta tidak lengkap. Silakan coba lagi.')
  const { add, finish } = collect()
  for (const way of result.elements) if (way?.type === 'way' && way.tags) add(way.tags, way.geometry)
  return finish()
}
