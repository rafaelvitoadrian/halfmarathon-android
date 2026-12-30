import { useMemo, useState, useEffect } from 'react'
import { numberLabel } from '../domain/date'
import type { AppData, Point } from '../domain/model'
import type { Course } from './StreetMap'
import { outBack } from '../domain/explore'
import { terrain } from '../domain/terrain'
import PersonalMap from './PersonalMap'

export function Generator({ data, save }: { data: AppData; save: (c: Course) => Promise<boolean> }) {
  const [id, select] = useState(''),
    [km, set] = useState(5),
    [error, say] = useState(''),
    [busy, wait] = useState(false)
  const choices = useMemo(
    () => [
      ...(data.courses ?? []),
      ...data.runs.flatMap((r) =>
        r.track ? [{ id: r.id, name: r.routeName || r.date, points: r.track }] : [],
      ),
    ],
    [data.courses, data.runs],
  )
  const item = choices.find((c) => c.id === id) ?? choices[0]
  const [preview, show] = useState<Course>()
  const tracks = useMemo(() => (preview ? [preview.points] : []), [preview])
  return (
    <details className="v3">
      <summary>Buat rute pulang-pergi</summary>
      <p>
        Gunakan jejak GPS atau GPX. Tempo membalik arah dan mengulang bagian yang tersambung hingga jaraknya
        sesuai. Periksa akses dan keamanan jalan.
      </p>
      {!item ? (
        <p>Impor GPX atau simpan rekaman GPS lebih dulu.</p>
      ) : (
        <>
          <label className="field">
            Lintasan dasar
            <select
              value={item.id}
              onChange={(e) => {
                select(e.target.value)
                show(undefined)
              }}
            >
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Target rute (km)
            <input
              type="number"
              min="1"
              max="42.2"
              step=".01"
              value={km || ''}
              onChange={(e) => {
                set(+e.target.value)
                show(undefined)
              }}
            />
          </label>
          <div className="chips">
            {[5, 10, 21.1].map((d) => (
              <button
                key={d}
                aria-pressed={d === km}
                onClick={() => {
                  set(d)
                  show(undefined)
                }}
              >
                {numberLabel(d, 1)} km
              </button>
            ))}
          </div>
          <button
            className="button secondary"
            onClick={() => {
              say('')
              try {
                show({
                  ...outBack(item.points, km),
                  name: (numberLabel(km, 2) + ' km · ' + item.name).slice(0, 64),
                  id: crypto.randomUUID(),
                })
              } catch (e) {
                say((e as Error).message)
              }
            }}
          >
            Susun rute
          </button>
          {preview && (
            <>
              <PersonalMap tracks={tracks} localOnly areas={data.offlineMaps} />
              <p>
                {preview.name} · {preview.cues.filter((c) => c.text === 'Putar balik').length} kali putar
                balik
              </p>
              <button
                disabled={busy}
                className="button primary"
                onClick={async () => {
                  wait(true)
                  try {
                    if (await save(preview)) show(undefined)
                    else say('Periksa ruang penyimpanan dan batas 50 rute.')
                  } finally {
                    wait(false)
                  }
                }}
              >
                Simpan hasil rute
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </details>
  )
}

export function Playback({
  points,
  index,
  seek,
}: {
  points: Point[]
  index: number
  seek: (p: number) => void
}) {
  const [playing, play] = useState(false),
    [speed, setSpeed] = useState(1)
  useEffect(() => {
    if (!playing) return
    const start = performance.now(),
      from = index === points.length - 1 ? 0 : index
    const timer = setInterval(() => {
      const next = Math.floor(from + ((performance.now() - start) * speed * (points.length - 1)) / 30000)
      seek(Math.min(next, points.length - 1))
      if (next >= points.length - 1) play(false)
    }, 100)
    return () => clearInterval(timer)
  }, [playing, speed, points, seek])
  return (
    <div className="chips">
      <button
        onClick={() => {
          play(!playing)
        }}
      >
        {playing ? 'Jeda tayangan' : 'Putar ulang rute'}
      </button>
      {[1, 2, 4].map((n) => (
        <button key={n} onClick={() => setSpeed(n)} aria-pressed={speed === n}>
          {n}×
        </button>
      ))}
    </div>
  )
}

export function Relief({ points, index = 0 }: { points: Point[]; index?: number }) {
  const [angle, rotate] = useState(30)
  const model = useMemo(() => {
    const t = terrain(points)
    if (!t) return
    const a = (angle * Math.PI) / 180,
      first = points[0],
      c = Math.cos((first[0] * Math.PI) / 18000000)
    const xyz = points
      .filter((p, i) => p[5] != null && i % Math.ceil(points.length / 500) === 0)
      .map((p) => {
        const x = (p[1] - first[1]) * c,
          y = p[0] - first[0]
        return {
          x: x * Math.cos(a) - y * Math.sin(a),
          y: -0.46 * (x * Math.sin(a) + y * Math.cos(a)),
          h: ((p[5]! - t.low) / Math.max(1, t.high - t.low)) * 46,
          p,
        }
      })
    if (xyz.length < 2) return
    const left = Math.min(...xyz.map((v) => v.x)),
      top = Math.min(...xyz.map((v) => v.y))
    const scale = Math.min(
      290 / Math.max(1, Math.max(...xyz.map((v) => v.x)) - left),
      102 / Math.max(1, Math.max(...xyz.map((v) => v.y)) - top),
    )
    return xyz.map((v) => ({ x: 15 + (v.x - left) * scale, y: 60 + (v.y - top) * scale, h: v.h, p: v.p }))
  }, [points, angle])
  if (!model) return null
  const at = model.find((p) => p.p[3] >= points[index][3]) ?? model.at(-1)!
  return (
    <details className="v3">
      <summary>Profil rute 3D</summary>
      <svg viewBox="0 0 320 180" role="img" aria-label="Proyeksi ketinggian jalur GPS">
        {model.map((p, i) => {
          const b = model[i - 1]
          return (
            b &&
            p.p[4] === b.p[4] && (
              <g key={i}>
                <polygon
                  fill="var(--accent)"
                  opacity=".28"
                  points={[
                    [b.x, b.y],
                    [p.x, p.y],
                    [p.x, p.y - p.h],
                    [b.x, b.y - b.h],
                  ].join(' ')}
                />
                <line
                  stroke="var(--accent)"
                  strokeWidth={2}
                  x1={b.x}
                  y1={b.y - b.h}
                  x2={p.x}
                  y2={p.y - p.h}
                />
              </g>
            )
          )
        })}
        <circle cx={at.x} cy={at.y - at.h} r="4" fill="currentColor" />
      </svg>
      <label>
        Putar sudut pandang
        <input type="range" value={angle} min={0} max={360} onChange={(e) => rotate(+e.target.value)} />
      </label>
      <small>
        {at.p[5]} m · Tinggi diperbesar untuk memperjelas tanjakan. Hanya titik berelevasi yang digambar.
      </small>
    </details>
  )
}
