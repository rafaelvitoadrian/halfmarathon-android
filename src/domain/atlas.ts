import type { Point, Run, AppData } from './model'
import { apart } from './routes'
import { bends } from './navigation'

// Split at every pause. Never draw a line across a gap in the GPS trace.
export function legs(points: Point[]) {
  const result: Point[][] = []
  for (const p of points) {
    if (p[4] !== result.at(-1)?.at(-1)?.[4]) result.push([])
    result.at(-1)!.push(p)
  }
  return result
}

export function visits(tracks: Point[][], grid = 5, limit = Infinity) {
  const cells = new Map<string, { lat: number; lng: number; count: number }>()
  for (const track of tracks) {
    const seen = new Set<string>()
    for (const p of track) {
      const x = Math.round(p[0] / grid),
        y = Math.round(p[1] / grid)
      const id = x + ',' + y
      if (seen.has(id)) continue
      seen.add(id)
      const cell = cells.get(id) ?? { lat: (x * grid) / 1e5, lng: (y * grid) / 1e5, count: 0 }
      cell.count++
      cells.set(id, cell)
      if (cells.size > limit) return Array.from(cells.values())
    }
  }
  return Array.from(cells.values())
}

function sample(track: Point[]) {
  let j = 0
  return Array.from({ length: 41 }, (_, i) => {
    const target = (track.at(-1)![3] * i) / 40
    while (j < track.length - 1 && track[j + 1][3] < target) j++
    const a = track[j],
      b = track[j + 1] ?? a
    const fraction = (target - a[3]) / (b[3] - a[3] || 1)
    return [a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1]), 0, target, 0] as Point
  })
}

// Compare equal fractions of distance, independently of the watch's sampling rate.
export function similarRuns(run: Run, runs: Run[]) {
  if (!run.track?.length || run.track.at(-1)![3] < 300) return []
  const reference = sample(run.track)
  return runs
    .filter((other) => {
      if (
        !other.track?.length ||
        run.id === other.id ||
        Math.abs(other.track.at(-1)![3] / reference[40][3] - 1) > 0.05
      )
        return false
      if (apart(other.track[0], reference[0]) > 70 || apart(other.track.at(-1)!, reference[40]) > 70)
        return false
      return sample(other.track).filter((p, i) => apart(p, reference[i]) <= 55).length >= 36
    })
    .sort((a, b) => a.seconds / a.km - b.seconds / b.km)
}

export function parseGpx(xml: string) {
  const invalid = () => new Error('Pilih GPX berisi satu lintasan atau rute, sepanjang 10 m hingga 150 km.')
  if (xml.length > 5000000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) throw invalid()
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.documentElement.localName !== 'gpx' || doc.querySelector('parsererror')) throw invalid()
  const segments = doc.getElementsByTagNameNS('*', 'trkseg')
  const routes = doc.getElementsByTagNameNS('*', 'rte')
  const groups = segments.length ? segments : routes
  if (!groups.length || routes.length + doc.getElementsByTagNameNS('*', 'trk').length !== 1) throw invalid()
  const tag = segments.length ? 'trkpt' : 'rtept'
  if (doc.getElementsByTagNameNS('*', tag).length > 18000) throw new Error('Maksimal 18.000 titik per rute.')
  const points: Point[] = []
  let metres = 0
  for (const [index, group] of Array.from(groups).entries()) {
    const start = points.length
    for (const node of Array.from(group.children)) {
      if (node.localName !== tag) continue
      const lat = node.getAttribute('lat')?.trim(),
        lon = node.getAttribute('lon')?.trim()
      const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)$/
      if (
        !lat ||
        !lon ||
        !decimal.test(lat) ||
        !decimal.test(lon) ||
        !(Math.abs(+lat) <= 85 && Math.abs(+lon) <= 180)
      )
        throw invalid()
      const p: Point = [Math.round(+lat * 1e5), Math.round(+lon * 1e5), 0, 0, index + 1]
      const height = Array.from(node.children)
        .find((child) => child.localName === 'ele')
        ?.textContent?.trim()
      if (height && decimal.test(height) && +height >= -500 && +height <= 10000)
        p.push(Math.round(+height * 10) / 10)
      const prev = points.at(-1)
      if (prev && prev[4] === p[4]) {
        const d = apart(prev, p)
        if (!d) continue
        metres += d
      }
      p[3] = Math.round(metres)
      points.push(p)
    }
    if (points.length - start < 2) throw invalid()
  }
  if (metres < 10 || metres > 150000) throw invalid()
  const cues = bends(points)
  if (cues.length > 2000) throw invalid()
  return { points, cues }
}

export function gpxText(track: Point[], radius: number,zone?:AppData['privateArea']) {
  const groups: Point[][] = []
  let active: Point[] | undefined
  for (const p of track) {
    if(zone&&apart([zone.lat,zone.lng,0,0,0],p)<zone.metres){active=undefined;continue}
    if (radius && (apart(track[0], p) < radius || apart(track.at(-1)!, p) < radius)) {
      active = undefined
      continue
    }
    if (!active || active.at(-1)?.[4] !== p[4]) {
      active = []
      groups.push(active)
    }
    active.push(p)
  }
  const segments = groups.filter((g) => g.length >= 2)
  if (!segments.length) throw new Error('Tidak ada lintasan tersisa. Pilih radius lebih kecil.')
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tempo" xmlns="http://www.topografix.com/GPX/1/1"><trk>' +
    segments
      .map(
        (g) =>
          '<trkseg>' +
          g
            .map(
              ([lat, lng, , , , ele]) =>
                '<trkpt lat="' +
                lat / 1e5 +
                '" lon="' +
                lng / 1e5 +
                '"' +
                (ele === undefined ? '/>' : '><ele>' + ele + '</ele></trkpt>'),
            )
            .join('') +
          '</trkseg>',
      )
      .join('') +
    '</trk></gpx>'
  )
}

// Illustrative paths for the demo only. Never write these to a user's journal.
export function displayRuns(runs: Run[], demo: boolean) {
  if (!demo) return runs
  return runs.map((r) => {
    if (r.track || !/^demo-(9|10|11|13|14|15)$/.test(r.id)) return r
    const park = [
      [0, 0],
      [70, 3],
      [77, 13],
      [79, 57],
      [65, 65],
      [42, 68],
      [39, 89],
      [28, 94],
      [3, 95],
      [-4, 89],
      [-5, 51],
      [9, 49],
      [10, 28],
      [0, 24],
      [0, 0],
    ]
    const loop = r.km === 4.8
    const coords = loop
      ? park
      : [
          [0, 0],
          [70, 3],
          [77, 13],
          [79, 57],
          [90, 66],
          [114, 69],
          [120, 81],
          [122, 104],
          [117, 116],
          [100, 119],
          [69, 116],
          [53, 104],
          [28, 94],
          [3, 95],
          [-4, 89],
          [-5, 51],
          [9, 49],
          [10, 28],
          [0, 24],
          [0, 0],
        ]
    const distances = [0]
    for (let i = 1; i < coords.length; i++)
      distances.push(
        distances[i - 1] + Math.hypot(coords[i][0] - coords[i - 1][0], coords[i][1] - coords[i - 1][1]),
      )
    const factor = (r.km * 1000) / distances.at(-1)!
    const track: Point[] = []
    for (let i = 0; i < coords.length - 1; i++) {
      const count = Math.ceil(((distances[i + 1] - distances[i]) * factor) / 18)
      for (let j = 0; j < count; j++) {
        const f = j / count
        const interp = (a: number, b: number) => a + (b - a) * f
        const fraction = interp(distances[i], distances[i + 1]) / distances.at(-1)!
        const xy = (axis: number) => (interp(coords[i][axis], coords[i + 1][axis]) * factor) / 1.11
        const time = r.seconds * (fraction + 0.009 * Math.sin(2 * Math.PI * fraction))
        track.push([
          Math.round(-621940 - xy(1)),
          Math.round(10679780 + xy(0)),
          Math.round(time),
          Math.round(fraction * r.km * 1000),
          1,
          Math.round(41 + 10 * Math.sin(fraction * Math.PI * 4) + 6 * Math.sin(fraction * Math.PI * 8)),
        ])
      }
    }
    track.push([track[0][0], track[0][1], r.seconds, Math.round(r.km * 1000), 1, 41])
    return { ...r, track, routeName: loop ? 'Putaran taman · contoh' : 'Lintasan kota · contoh' }
  })
}

// GPS active seconds, interpolated at half distance. Don't infer a split inside a missing leg.
export function halfPaces(track: Point[]) {
  const finish = track.at(-1)
  if (!finish || finish[3] < 1000) return
  const half = finish[3] / 2
  const i = track.findIndex((p) => p[3] >= half)
  if (i <= 0) return
  const a = track[i - 1],
    b = track[i]
  if (a[4] !== b[4]) return
  const mid = a[2] + ((b[2] - a[2]) * (half - a[3])) / (b[3] - a[3])
  if (mid <= 0 || mid >= finish[2]) return
  const first = Math.round((mid * 1000) / half),
    second = Math.round(((finish[2] - mid) * 1000) / half)
  return { first, second, difference: second - first }
}
