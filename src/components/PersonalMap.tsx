import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { Crosshair, Layers3 } from 'lucide-react'
import { density } from '../domain/density'
import { legs } from '../domain/atlas'
import { coordinate } from '../domain/navigation'
import { drawOffline } from './MapLayer'
import type { Area } from '../domain/offline'
import type { Point } from '../domain/model'

export default function PersonalMap({
  tracks,
  heat = false,
  index,
  areas,
  localOnly = false,
  live,
  trail,
}: {
  tracks: Point[][]
  heat?: boolean
  index?: number
  areas?: Area[]
  localOnly?: boolean
  live?: Point
  trail?: Point[]
}) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const bounds = useRef<L.LatLngBounds | null>(null)
  const recorded = useRef<L.Polyline | null>(null)
  const [street, show] = useState(false)
  const [failed, fail] = useState(false)
  const [zoom, setZoom] = useState(14)
  const [summary, render] = useState<{ input: Point[][]; result: ReturnType<typeof density> }>()
  const result = summary?.input === tracks ? summary.result : undefined
  useEffect(() => {
    if (!heat) return
    let active = true
    const fallback = () => {
      if (active) render({ input: tracks, result: density(tracks) })
    }
    const count = tracks.reduce((sum, track) => sum + track.length, 0)
    if (count < 10000 || typeof Worker === 'undefined') {
      fallback()
      return
    }
    let worker: Worker | undefined
    try {
      worker = new Worker(new URL('../domain/density.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event) => {
        if (active) render({ input: tracks, result: event.data })
        worker?.terminate()
      }
      worker.onerror = fallback
      worker.postMessage(tracks)
    } catch {
      fallback()
    }
    return () => {
      active = false
      worker?.terminate()
    }
  }, [heat, tracks])
  const last = live ?? tracks[0]?.[index ?? -1]
  function fit() {
    const combined = L.latLngBounds([])
    if (bounds.current?.isValid()) combined.extend(bounds.current)
    if (recorded.current?.getBounds().isValid()) combined.extend(recorded.current.getBounds())
    if (combined.isValid())
      map.current?.fitBounds(combined, { animate: false, padding: [34, 34], maxZoom: 17 })
  }
  useEffect(() => {
    const view = L.map(element.current!, {
      attributionControl: false,
      preferCanvas: false,
      zoomAnimation: false,
      fadeAnimation: false,
      maxZoom: 19,
      minZoom: 2,
    }).setView([-6.1754, 106.8272], 14)
    map.current = view
    view.on('zoomend', () => setZoom(view.getZoom()))
    L.control.scale({ imperial: false }).addTo(view)
    const observer = new ResizeObserver(() => view.invalidateSize({ pan: false }))
    observer.observe(element.current!)
    return () => {
      observer.disconnect()
      view.remove()
      map.current = null
    }
  }, [])
  useEffect(() => {
    if (!street) return
    const tile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      updateWhenIdle: true,
      keepBuffer: 1,
    })
    tile
      .on('tileerror', () => fail(true))
      .on('tileload', () => fail(false))
      .addTo(map.current!)
    return () => {
      tile.remove()
    }
  }, [street])
  useEffect(() => {
    const view = map.current!,
      group = L.layerGroup().addTo(view)
    const box = L.latLngBounds([])
    const offline = !street && areas?.length ? drawOffline(view, areas, group) : undefined
    if (!tracks.length && offline) box.extend(offline.box)
    // Bound drawing work for long histories, without changing the recorded points.
    const { cells, grid } = heat && result ? result : { cells: [], grid: 5 }
    let peak = 1
    for (const cell of cells) peak = Math.max(peak, cell.count)
    for (const track of heat ? tracks.slice(0, 30) : tracks) {
      const stride = tracks.length > 1 ? Math.ceil(track.length / 1500) : 1
      const paths = legs(track).map((g) =>
        (stride === 1 ? g : g.filter((_, i) => i % stride === 0 || i === g.length - 1)).map(coordinate),
      )
      const line = L.polyline(paths, {
        color: heat ? '#ef5929' : '#f05021',
        opacity: heat ? 0.23 : tracks.length === 1 ? 1 : 0.61,
        weight: heat ? 3 : 4.5,
        interactive: false,
        smoothFactor: 1.3,
      })
      box.extend(line.getBounds())
      line.addTo(group)
    }
    if (heat) {
      // Eight merged SVG paths keep the number of layers bounded and have no pending canvas frames.
      const bands = Array.from({ length: 8 }, () => [] as L.LatLngTuple[][][])
      const half = grid / 200000
      for (const { lat, lng, count } of cells) {
        box.extend([lat, lng])
        const level = Math.ceil((8 * count) / peak) - 1
        bands[level].push([
          [
            [lat - half, lng - half],
            [lat - half, lng + half],
            [lat + half, lng + half],
            [lat + half, lng - half],
          ],
        ])
      }
      bands.forEach((polygons, i) => {
        if (!polygons.length) return
        L.polygon(polygons, {
          stroke: false,
          fillColor: i > 4 ? '#ce2d13' : '#ff8730',
          fillOpacity: 0.17 + (i + 1) * 0.08,
          interactive: false,
          smoothFactor: 0,
        }).addTo(group)
      })
    } else if (tracks.length === 1) {
      const points = tracks[0]
      for (const [p, txt] of [
        [points[0], 'Mulai'],
        [points.at(-1)!, 'Finis'],
      ] as const)
        L.circleMarker(coordinate(p), {
          radius: 6,
          fillColor: txt === 'Mulai' ? '#121e2e' : '#f05021',
          color: '#fff',
          fillOpacity: 1,
          weight: 2,
        })
          .bindTooltip(txt)
          .addTo(group)
    }
    bounds.current = box
    fit()
    return () => {
      offline?.clear()
      group.remove()
    }
  }, [tracks, heat, areas, street, result])
  // Keep the base route and offline tiles mounted while the GPS trace grows.
  useEffect(() => {
    if (!trail?.length) return
    const stride = Math.ceil(trail.length / 1500)
    const sampled: Point[] = []
    for (let i = 0; i < trail.length - 1; i += stride) sampled.push(trail[i])
    sampled.push(trail[trail.length - 1])
    const line = L.polyline(
      legs(sampled).map((leg) => leg.map(coordinate)),
      {
        color: '#1562cb',
        weight: 4,
        interactive: false,
        className: 'live-path',
      },
    ).addTo(map.current!)
    recorded.current = line
    return () => {
      line.remove()
      recorded.current = null
    }
  }, [trail, tracks, areas])
  useEffect(() => {
    if (!last) return
    if (live && !map.current!.getBounds().pad(-0.15).contains(coordinate(live)))
      map.current!.panTo(coordinate(live), { animate: false })
    const marker = L.circleMarker(coordinate(last), {
      radius: 8,
      color: 'white',
      weight: 3,
      fillColor: '#1562cb',
      fillOpacity: 1,
    }).addTo(map.current!)
    return () => {
      marker.remove()
    }
  }, [last, live, street, areas])
  return (
    <div className="private-map">
      <div className="map-frame">
        <div
          ref={element}
          className="atlas-canvas"
          aria-label={heat ? 'Peta frekuensi lari' : 'Peta jejak GPS'}
        />
        <button className="icon-button map-fit" onClick={fit} aria-label="Tampilkan seluruh lintasan">
          <Crosshair size={19} />
        </button>
        {street || areas?.length ? (
          <a
            className="map-credit"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            {street ? '' : 'Offline · '}© OpenStreetMap
          </a>
        ) : (
          <div className="map-credit">Jejak lokal · z{zoom}</div>
        )}
      </div>
      {heat && !result && (
        <div className="skeleton" role="status">
          Menghitung frekuensi…
        </div>
      )}
      {heat && result && (
        <small>
          {tracks.length} sesi · Paling sering dilewati{' '}
          {result.cells.reduce((v, c) => Math.max(v, c.count), 0)} kali per area.
        </small>
      )}
      {!localOnly && (
        <div className="atlas-caption">
          <button className="text-link" aria-pressed={street} onClick={() => show(!street)}>
            <Layers3 size={17} />
            {street ? 'Matikan peta jalan' : 'Aktifkan peta jalan'}
          </button>
          <span>
            {street && failed
              ? 'Peta belum termuat. Garis GPS tetap tersedia.'
              : 'OpenStreetMap menerima area yang dilihat saat peta jalan aktif.'}
          </span>
        </div>
      )}
    </div>
  )
}
