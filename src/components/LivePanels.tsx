import { useState, useEffect, useMemo, useRef } from 'react'
import { clock, numberLabel } from '../domain/date'
import { raceEstimate } from '../domain/performance'
import type { Run } from '../domain/model'
import { attempts, detect, segments, type ActiveSegment } from '../domain/segments'
import { gapText } from '../domain/terrain'
import type { Recording } from './Running'

export function useSegments(s: Recording, runs: Run[], announce: (words: string) => void) {
  const items = useMemo(() => segments(runs), [runs])
  const [current, set] = useState<ActiveSegment>()
  const before = useRef<ActiveSegment | undefined>(undefined)
  const point = s.points.at(-1)
  useEffect(() => {
    if (!s.active || !point || !s.signal || !items.length) return
    const prev = before.current,
      next = detect(items, point, prev)
    if (next?.start && prev?.start !== next.start) announce('Memasuki segmen ' + next.s.name)
    else if (next?.done && !prev?.done)
      announce(
        'Segmen selesai dalam ' + Math.floor(next.seconds / 60) + ' menit ' + (next.seconds % 60) + ' detik.',
      )
    before.current = next
    set(next)
  }, [point, s.active, s.signal, items])
  const best = useMemo(() => current && attempts(current.s, runs)[0]?.seconds, [current?.s, runs])
  return { items, current, best }
}

export function LivePanels({
  s,
  cot,
  segment,
  announce,
  page,
}: {
  s: Recording
  cot: number
  segment: ReturnType<typeof useSegments>
  announce: (w: string) => void
  page: number
}) {
  const [adjust, correct] = useState(0),
    [mark, input] = useState(''),
    [now, tick] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const elapsed = Math.max(s.elapsed / 1000, (now - s.started) / 1000)
  const m = Math.max(0, s.meters + adjust)
  const { remaining, finish, margin, left } = raceEstimate(s.elapsed / 1000, m, elapsed, cot)
  const warning = useRef(false)
  useEffect(() => {
    if (page === 4 && s.active && margin != null && margin < 0 && m >= 1000 && !warning.current) {
      warning.current = true
      announce('Perkiraan finis melewati batas waktu. Periksa strategi dan utamakan keselamatan.')
    }
  }, [page, margin, m, s.active])
  const { best, current, items } = segment
  return (
    <>
      {page === 2 && (
        <>
          <div className="live-stats">
            <div>
              <b>{s.bpm || '—'}</b>Detak (dpm)
            </div>
            <div>
              <b>{s.points.at(-1)?.[5] ?? '—'}</b>Elevasi (m)
            </div>
            <div>
              <b>{s.accuracy ? Math.round(s.accuracy) + ' m' : '—'}</b>Akurasi GPS
            </div>
          </div>
          <p>
            Irama langkah · {s.cadence ? s.cadence + ' langkah/menit (perkiraan sensor HP)' : 'Belum terukur'}
          </p>
        </>
      )}
      {page === 3 && (
        <div className="v3">
          <h3>{current?.s.name ?? 'Segmen terdekat'}</h3>
          {current ? (
            <>
              <strong>
                {current.done ? 'Selesai · ' : ''}
                {clock(current.seconds)} · {current.meters} m
              </strong>
              <progress max={current.s.meters} value={current.meters} aria-label="Progres segmen" />
              {best && (
                <p>
                  Rekor {clock(best)} ·{' '}
                  {gapText(current.seconds - best * Math.min(1, current.meters / current.s.meters))}{' '}
                  (perkiraan ritme merata)
                </p>
              )}
            </>
          ) : (
            <p>
              {items.length
                ? 'Menunggu titik awal dari ' + items.length + ' segmen tersimpan.'
                : 'Pilih segmen di catatan GPS terlebih dahulu.'}
            </p>
          )}
        </div>
      )}
      {page === 4 && (
        <div className="v3">
          <h3>Sisa batas waktu {remaining > 0 ? clock(remaining, true) : 'Habis'}</h3>
          <strong>
            Finis {finish ? clock(finish, true) : '—'} · {numberLabel(left / 1000, 2)} km lagi
          </strong>
          {margin != null && (
            <p>
              {clock(Math.abs(margin))}{' '}
              {margin < 0 ? 'melewati batas. Utamakan keselamatan.' : 'cadangan waktu.'}
            </p>
          )}
          <small>
            Perkiraan dari pace aktif dan seluruh waktu sejak mulai, termasuk jeda. Koreksi hanya untuk layar
            lomba.
          </small>
          <label className="field">
            Penanda resmi (km)
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="21.1"
              step=".1"
              value={mark}
              onChange={(e) => input(e.target.value)}
            />
          </label>
          <button
            className="button secondary"
            disabled={!mark || !(+mark > 0 && +mark <= 21.1)}
            onClick={() => correct(+mark * 1000 - s.meters)}
          >
            Sesuaikan jarak lomba
          </button>
          {!!adjust && (
            <button className="text-link" onClick={() => correct(0)}>
              Hapus koreksi
            </button>
          )}
        </div>
      )}
    </>
  )
}
