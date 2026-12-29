import { memo, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Mountain, Route } from 'lucide-react'
import { clock, dateLabel, numberLabel } from '../domain/date'
import { fastestParts, gapText, ghostTime, suggestions, terrain } from '../domain/terrain'
import type { AppData, Point, Run } from '../domain/model'
import { Trace } from './RouteView'

export function Elevation({ track, position }: { track: Point[]; position?: number }) {
  const shape = useMemo(() => {
    const info = terrain(track)
    if (!info || !track.at(-1)?.[3]) return
    const { high, low, paths } = info
    const length = track.at(-1)![3]
    const x = (distance: number) => +((distance / length) * 320).toFixed(2)
    const y = (height: number) => (high === low ? 49 : +(90 - (82 * (height - low)) / (high - low)).toFixed(2))
    const lines = paths.map((path) => {
      const step = Math.max(1, Math.floor(path.length / 650))
      const line = path
        .filter((_, i) => i % step === 0 || i === path.length - 1)
        .map(({ distance, height }, i) => (i ? 'L' : 'M') + x(distance) + ' ' + y(height))
        .join(' ')
      return { line, fill: line + ' V96 H' + x(path[0].distance) + ' Z' }
    })
    return { x, lines, ...info }
  }, [track])
  if (!shape) return null
  const point = position === undefined ? undefined : track[position]
  return (
    <section className="altitude">
      <h2>
        <Mountain size={18} /> Profil elevasi
      </h2>
      <dl className="activity-metrics">
        <div>
          <dt>Naik</dt>
          <dd>{numberLabel(shape.up)} m</dd>
        </div>
        <div>
          <dt>Turun</dt>
          <dd>{numberLabel(shape.down)} m</dd>
        </div>
        <div>
          <dt>Tertinggi</dt>
          <dd>{numberLabel(shape.high)} m</dd>
        </div>
      </dl>
      <svg
        viewBox="0 0 320 98"
        width="100%"
        role="img"
        aria-label={'Ketinggian ' + numberLabel(shape.low) + ' sampai ' + numberLabel(shape.high) + ' meter'}
      >
        <path d="M0 8H320M0 49H320M0 90H320" stroke="var(--border)" strokeDasharray="3 4" />
        <path d={shape.lines.map((s) => s.fill).join(' ')} fill="var(--accent)" opacity=".18" />
        <path
          d={shape.lines.map((s) => s.line).join(' ')}
          fill="none"
          stroke="var(--accent-strong)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {point && <path d={'M' + shape.x(point[3]) + ' 1V97'} stroke="var(--text)" strokeWidth="2" />}
      </svg>
      <small>
        {point && point[5] !== undefined
          ? numberLabel(point[3] / 1000, 2) + ' km · ' + numberLabel(point[5]) + ' m. '
          : ''}
        Perkiraan dari data ketinggian yang tersedia.
      </small>
    </section>
  )
}

export const Efforts = memo(function Efforts({ track }: { track: Point[] }) {
  const list = fastestParts(track)
  if (!list.length) return null
  return (
    <details className="panel atlas-box fastest">
      <summary>Waktu terbaik sesi ini</summary>
      <p>Potongan tercepat tanpa jeda GPS untuk tiap jarak.</p>
      <table>
        <thead>
          <tr>
            <th>Jarak</th>
            <th>Waktu</th>
            <th>Pace /km</th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{clock(r.seconds)}</td>
              <td>{clock(r.pace)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
})

export function Replay({ others, run, point }: { others: Run[]; run: Run; point: Point }) {
  const [id, pick] = useState('')
  const match = others.find((o) => o.id === id) ?? others[0]
  const progress = point[3] / run.track!.at(-1)![3]
  const other = ghostTime(match.track!, match.track!.at(-1)![3] * progress)
  return (
    <div className="repeat-run">
      <label className="field">
        Bandingkan di sepanjang rute
        <select value={match.id} onChange={(e) => pick(e.target.value)}>
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {dateLabel(o.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {clock(o.seconds)}
            </option>
          ))}
        </select>
      </label>
      <strong>{other === undefined ? 'Tidak ada pembanding di titik ini' : gapText(point[2] - other)}</strong>
      <small>Geser penanda untuk membandingkan waktu aktif pada persentase jarak yang sama.</small>
    </div>
  )
}

export function RouteFinder({ data }: { data: AppData }) {
  const [distance, set] = useState('5')
  const [loop, onlyLoops] = useState(false)
  const [open, toggle] = useState(false)
  const routes = useMemo(
    () => (open ? suggestions(data, Number(distance.replace(',', '.')), loop) : []),
    [distance, data, loop, open],
  )
  return (
    <details className="gpx-share" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>
        <Route size={17} /> Cari rute sesuai jarak
      </summary>
      <div className="offline-tools">
        <label className="field">
          Target jarak (km)
          <input inputMode="decimal" maxLength={6} value={distance} onChange={(e) => set(e.target.value)} />
        </label>
        <label className="finder-check">
          <input type="checkbox" checked={loop} onChange={(e) => onlyLoops(e.target.checked)} />
          Finis dekat titik awal
        </label>
        <small>Dari rekaman GPS dan rute tersimpan. Periksa kondisi jalur sebelum lari.</small>
        {routes.length === 0 && <p>Belum ada rute yang cocok. Coba jarak lain atau impor GPX.</p>}
        {routes.map((r) => (
          <div className="suggestion" key={r.id}>
            <Trace track={r.track} />
            <div>
              <strong>{r.name}</strong>
              <small>
                {numberLabel(r.km, 2)} km · {r.source}
              </small>
            </div>
            <Link className="text-link" to="/catat" onClick={() => sessionStorage.setItem('tempo-route', r.id)}>
              Gunakan rute
            </Link>
          </div>
        ))}
      </div>
    </details>
  )
}
