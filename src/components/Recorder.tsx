import { Devices } from './Devices'
import { retrace } from '../domain/explore'
import { registerPlugin } from '@capacitor/core'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clock, dateLabel, numberLabel } from '../domain/date'
import { Guide } from './Guide'
import type { Course } from './StreetMap'
import type { AppData, Point, Run } from '../domain/model'
import { Trace } from './RouteView'
import { android } from '../android'
import { bends } from '../domain/navigation'
import { CoachSettings, LiveRun, type Recording } from './Running'
import { coachSchema, type Coach } from '../domain/coach'

const PersonalMap = lazy(() => import('./PersonalMap'))
const StreetMap = lazy(() => import('./StreetMap'))
type Status = Recording
const GPS = registerPlugin<{
  control(opts: {
    action: string
    eco?: boolean
    words?: string
    id?: string
    offset?: number
    settings?: Coach
    turns?: (number | string)[][]
  }): Promise<Status>
}>('RunGPS')
export const clearRecording = (id: string) => GPS.control({ action: 'clear', id })

export function Recorder({
  data,
  distance,
  onChange,
  runs,
  useTrack,
  attached,
  reset,
  demo,
}: {
  distance?: number
  data: AppData
  onChange: (value: AppData) => Promise<boolean>
  runs: Run[]
  useTrack: (r: Status) => void
  attached: boolean
  reset: () => void
  demo: boolean
}) {
  const [status, setStatus] = useState<Status>()
  const last = useRef<Status | undefined>(undefined)
  const [error, show] = useState('')
  const [busy, setBusy] = useState(false)
  const [discard, confirm] = useState(false)
  const [route, setRoute] = useState(() => sessionStorage.getItem('tempo-route') ?? '')
  const [street, setStreet] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const courses = data.courses ?? []
  function pick(id: string) {
    setRoute(id)
    setDeleting(false)
    sessionStorage.setItem('tempo-route', id)
  }
  async function addCourse(course: Course) {
    if (courses.length >= 50 || !(await onChange({ ...data, courses: [course, ...courses] }))) return false
    pick(course.id)
    return true
  }
  const course = courses.find((c) => c.id === route)
  const routes = useMemo(() => runs.filter((r) => r.track), [runs])
  const [back, turnBack] = useState<Point[]>()
  const offset = useRef(0)
  const guide = back ?? course?.points ?? routes.find((r) => r.id === route)?.track
  const [local, setLocal] = useState(false)
  const offlineTracks = useMemo(() => (guide ? [guide] : []), [guide])
  const defaults: Coach = {
    audio: true,
    autoPause: true,
    pacer: true,
    interval: 1000,
    goal: Math.max(100, Math.round((distance || 5) * 100) * 10),
    pace: Math.min(1800, Math.max(120, Math.round(data.profile.fiveK / 5) + 60)),
    run: 0,
    walk: 0,
  }
  const [query] = useSearchParams()
  const normal = data.coach ?? defaults
  const config = query.has('lomba')
    ? {
        ...normal,
        goal: 21098,
        pace: Math.max(
          120,
          Math.min(
            1800,
            Math.round(((data.racePlan?.target ?? data.profile.cot) - (data.racePlan?.stops ?? 0)) / 21.0975),
          ),
        ),
      }
    : normal
  const current = status?.id ? (coachSchema.safeParse(status.settings).data ?? config) : config
  const [dirty, mark] = useState(false)
  const live = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (status?.active) live.current?.scrollIntoView({ block: 'start' })
  }, [status?.active])
  const point = status?.points.at(-1)
  async function refresh() {
    const prev = last.current
    const result = await GPS.control({ action: 'status', id: prev?.id, offset: prev?.points.length })
    if (last.current !== prev) return
    if (result.offset && prev)
      result.points = result.points.length ? prev.points.concat(result.points) : prev.points
    last.current = result
    setStatus(result)
  }
  useEffect(() => {
    if (!android) return
    let disposed = false
    let timer: number
    async function poll() {
      try {
        await refresh()
      } catch {
        show('Tidak dapat membaca GPS. Buka kembali tab Rekam.')
      }
      if (!disposed && (last.current?.active || !last.current)) timer = window.setTimeout(poll, 1000)
    }
    if (!busy) void poll()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [busy])
  function voiceTurns(path: Point[] | undefined, reverse: boolean) {
    if (!path) return []
    return ((reverse ? undefined : course?.cues) ?? bends(path))
      .filter((c) => /kiri|kanan|putar balik/i.test(c.text))
      .slice(0, 400)
      .map((c) => {
        const p = path[c.index]
        return [p[0], p[1], p[3] + (reverse ? offset.current : 0), c.text.slice(0, 100)]
      })
  }
  async function redirect(next?: Point[]) {
    const original = course?.points ?? routes.find((r) => r.id === route)?.track
    try {
      await GPS.control({ action: 'redirect', turns: voiceTurns(next ?? original, !!next) })
      turnBack(next)
    } catch {
      show('Petunjuk suara belum diperbarui. Coba lagi.')
    }
  }
  async function control(action: string) {
    if (busy) return
    setBusy(true)
    show('')
    try {
      const recording = action === 'start' || action === 'resume'
      const turns = recording ? voiceTurns(guide, !!back) : []
      await GPS.control({
        action,
        eco: current.eco,
        id: status?.id,
        settings: recording ? current : undefined,
        turns,
      })
      if (action === 'start' || action === 'resume') await new Promise((resolve) => setTimeout(resolve, 550))
      await refresh()
      if ((action === 'start' || action === 'resume') && !last.current?.active)
        show('GPS belum aktif. Periksa izin lokasi lalu coba lagi.')
      if (action === 'clear') {
        confirm(false)
        turnBack(undefined)
        reset()
      }
    } catch (e) {
      show(e instanceof Error ? e.message : 'GPS belum tersedia.')
    } finally {
      setBusy(false)
    }
  }
  const s = status
  const showLocalMap = !street && (local || (android && (guide || point)))
  const elapsed = (s?.elapsed ?? 0) / 1000
  return (
    <section className="panel chart-card insights">
      <h2>{s?.id ? 'Lari langsung' : 'Rute lari'}</h2>
      {android && (
        <Devices
          command={async (action) => {
            if (busy || dirty || attached) return
            if (action === 'finish') {
              if (s?.active) await control('pause')
              const next = last.current
              if (next?.id && !next.active && next.meters >= 10) useTrack(next)
              else show('Selesaikan setidaknya 10 meter sebelum menyimpan.')
            } else if (
              (action === 'pause' && s?.active) ||
              (action === 'start' && s && !s.id) ||
              (action === 'resume' && s?.id && !s.active)
            )
              await control(action)
          }}
        />
      )}
      {android && error && <p role="alert">{error}</p>}
      {android && !s?.id && (
        <>
          <div className="start-run">
            <div>
              <strong>Lari di luar ruangan</strong>
              <p>
                {numberLabel(config.goal / 1000, 2)} km ·{' '}
                {config.pacer ? 'Pacer ' + clock(config.pace) + '/km' : 'Tanpa pacer'} ·{' '}
                {config.audio ? 'Audio aktif' : 'Audio mati'}
              </p>
              <button
                className="text-link"
                onClick={() => document.getElementById('manual-run')?.scrollIntoView({ block: 'start' })}
              >
                Catat manual
              </button>
            </div>
            <button
              disabled={busy || !s || dirty}
              className="button primary record-start"
              onClick={() => control('start')}
            >
              {busy ? 'Menyiapkan…' : 'Mulai GPS'}
            </button>
          </div>
          <div onChange={() => mark(true)}>
            <CoachSettings
              config={config}
              busy={busy}
              sample={() => void control('sample')}
              save={async (coach) => {
                setBusy(true)
                const ok = await onChange({ ...data, coach })
                setBusy(false)
                mark(!ok)
                return ok
              }}
            />
          </div>
          {dirty && <p>Simpan pengaturan sebelum mulai.</p>}
        </>
      )}
      {android && s?.id && (
        <div ref={live} style={{ scrollMarginTop: 80 }}>
          <LiveRun
            key={s.id}
            runs={runs}
            cot={data.profile.cot}
            announce={(words) => {
              if (current.audio) void GPS.control({ action: 'announce', words }).catch(() => {})
            }}
            s={s}
            config={current}
            control={control}
            busy={busy}
          />
        </div>
      )}
      {s?.active && s.points.length > 1 && (
        <button
          className="button secondary"
          onClick={() => {
            if (back) {
              void redirect()
              show('')
              return
            }
            const path = retrace(s.points)
            if (path.length < 2) {
              show('Posisi belum cukup untuk menelusuri kembali jalur.')
              return
            }
            if (path.length !== s.points.length)
              show('Jejak terputus. Panduan hanya sampai awal bagian terakhir.')
            offset.current = s.meters
            void redirect(path)
          }}
        >
          {back ? 'Akhiri panduan kembali' : 'Kembali ke titik awal'}
        </button>
      )}
      {!back && (courses.length > 0 || routes.length > 0) && (
        <label className="field">
          Ikuti rute tersimpan
          <select disabled={s?.active} value={route} onChange={(e) => pick(e.target.value)}>
            <option value="">Tanpa panduan</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {numberLabel(c.points.at(-1)![3] / 1000, 2)} km
              </option>
            ))}
            {routes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.routeName || dateLabel(r.date)} · {numberLabel(r.km, 2)} km
              </option>
            ))}
          </select>
        </label>
      )}
      {showLocalMap && (
        <Suspense fallback={<div className="skeleton map-canvas" />}>
          <PersonalMap
            areas={data.offlineMaps}
            localOnly
            tracks={offlineTracks}
            live={point}
            trail={s?.points}
          />
        </Suspense>
      )}
      {guide && (
        <Guide
          key={back ? 'balik' : route}
          points={guide}
          cues={back ? undefined : course?.cues}
          position={s?.active && s.signal ? point : undefined}
        />
      )}
      <button className="button secondary map-open" aria-expanded={street} onClick={() => setStreet(!street)}>
        {street ? 'Tutup peta jalan' : 'Buka peta jalan'}
      </button>
      {!!data.offlineMaps?.length && !street && !(android && (guide || point)) && (
        <button className="button secondary" aria-expanded={local} onClick={() => setLocal(!local)}>
          {local ? 'Tutup peta offline' : 'Buka peta offline'}
        </button>
      )}
      {street ? (
        <Suspense fallback={<div className="skeleton map-canvas" role="status" aria-label="Memuat peta" />}>
          <StreetMap recording={s?.active} guide={guide} track={s?.points} save={addCourse} />
        </Suspense>
      ) : (
        <>
          {showLocalMap && point && guide && (
            <small>Oranye untuk panduan rute, biru untuk jejak lari Anda.</small>
          )}
          {!showLocalMap && (guide || s?.points.length) ? (
            <Trace track={s?.points ?? []} guide={guide} />
          ) : null}
          <p>Peta jalan memakai internet. OpenStreetMap menerima area peta yang dibuka.</p>
        </>
      )}
      {guide && !course && (
        <Link className="text-link" to={'/catat?edit=' + encodeURIComponent(route)}>
          Lihat segmen dan waktu
        </Link>
      )}
      {course &&
        !s?.active &&
        (deleting ? (
          <div className="insight-line">
            <button className="text-link" onClick={() => setDeleting(false)}>
              Batal
            </button>
            <button
              className="button secondary"
              onClick={async () => {
                if (await onChange({ ...data, courses: courses.filter((c) => c !== course) })) pick('')
              }}
            >
              Ya, hapus rute
            </button>
          </div>
        ) : (
          <button className="text-link" onClick={() => setDeleting(true)}>
            Hapus rute
          </button>
        ))}
      {android && (
        <>
          {!s?.id && (
            <p>
              GPS merekam sampai dijeda, termasuk saat layar terkunci. Rute ikut tersimpan di cadangan JSON.
              {demo && ' Anda sedang memakai data demo. Buat profil agar rekaman tidak hilang saat beralih.'}
            </p>
          )}
          {discard ? (
            <div className="form-actions">
              <button disabled={busy} className="button primary" onClick={() => control('clear')}>
                Buang rekaman
              </button>
              <button className="button secondary" onClick={() => confirm(false)}>
                Batal
              </button>
            </div>
          ) : (
            <div className="form-actions">
              {s?.id && !attached && !s.active && (
                <button disabled={busy} className="button primary" onClick={() => control('resume')}>
                  {busy ? 'Menyiapkan…' : 'Lanjutkan'}
                </button>
              )}
              {s?.id && !s.active && (
                <>
                  {!attached && (
                    <button
                      disabled={busy || s.meters < 10 || elapsed > 86400}
                      className="button secondary"
                      onClick={() => useTrack(s)}
                    >
                      Gunakan rekaman
                    </button>
                  )}
                  <button disabled={busy} className="text-link" onClick={() => confirm(true)}>
                    Buang
                  </button>
                </>
              )}
            </div>
          )}
          {s?.id && !s.active && (
            <p>
              {attached
                ? 'Lengkapi detail sesi dan simpan lari.'
                : s.meters < 10
                  ? 'Rekam sedikitnya 10 meter untuk menyimpan.'
                  : 'Pilih Gunakan rekaman untuk mengisi detail sesi.'}
            </p>
          )}
        </>
      )}
    </section>
  )
}
