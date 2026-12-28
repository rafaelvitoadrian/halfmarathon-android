import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { Crosshair, Layers3 } from 'lucide-react'
import { legs, visits } from '../domain/atlas'
import { coordinate } from '../domain/navigation'
import type { Point } from '../domain/model'

export default function PersonalMap({
  tracks,
  heat = false,
  index,
}: {
  tracks: Point[][]
  heat?: boolean
  index?: number
}) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const bounds = useRef<L.LatLngBounds | null>(null)
  const [street, show] = useState(false)
  const [failed, fail] = useState(false)
  const [zoom, setZoom] = useState(14)
  const last = tracks[0]?.[index ?? -1]
  function fit() {
    if (bounds.current?.isValid())
      map.current?.fitBounds(bounds.current, { animate: false, padding: [34, 34], maxZoom: 17 })
  }
  useEffect(() => {
    const view = L.map(element.current!, {
      attributionControl: false,
      preferCanvas: true,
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
    // Bound drawing work for long histories, without changing the recorded points.
    let grid = 5
    let cells = heat ? visits(tracks, grid, 4000) : []
    while (cells.length > 4000) {
      grid *= 2
      cells = visits(tracks, grid, 4000)
    }
    let peak = 1
    for (const cell of cells) peak = Math.max(peak, cell.count)
    for (const track of tracks) {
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
      for (const cell of cells) {
        const strength = cell.count / peak
        L.circle([cell.lat, cell.lng], {
          radius: 6.2 * grid,
          stroke: false,
          fillColor: strength > 0.67 ? '#ce2d13' : '#ff8730',
          fillOpacity: 0.17 + strength * 0.65,
          interactive: false,
        }).addTo(group)
      }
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
      group.remove()
    }
  }, [tracks, heat])
  useEffect(() => {
    if (!last) return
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
  }, [last])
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
        {street ? (
          <a
            className="map-credit"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
          >
            © OpenStreetMap
          </a>
        ) : (
          <div className="map-credit">Jejak lokal · z{zoom}</div>
        )}
      </div>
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
    </div>
  )
}
