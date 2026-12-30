import {ShareCard} from '../components/ShareCard'
import {DetailMetrics} from '../components/Performance'
import {Playback, Relief} from '../components/Explore'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Activity, ArrowLeft, ArrowUpRight, MapPinned, Search } from 'lucide-react'
import { kindInfo, type AppData, type Run, type Week, type Session } from '../domain/model'
import { addDays, clock, dateLabel, numberLabel } from '../domain/date'
import { displayRuns, similarRuns, halfPaces } from '../domain/atlas'
import { sessionFor } from '../domain/state'
import { splits } from '../domain/routes'
import { sourceName } from '../domain/health'
import { Trace } from '../components/RouteView'
import { RunReview } from '../components/Recovery'
import PersonalMap from '../components/PersonalMap'
import { Elevation, Efforts, Replay } from '../components/Terrain'
import Gpx from '../components/Gpx'
import { Follow } from './Atlas'

const title = (r: Run, session?: Session) =>
  r.routeName || r.sport ||
  (r.retest
    ? 'Tes ulang 5 km'
    : r.healthSource
      ? sourceName(r.healthSource)
      : r.track
        ? 'Lari GPS'
        : session
          ? kindInfo[session.kind]
          : 'Lari mandiri')
function Stats({ run }: { run: Pick<Run, 'km' | 'seconds'> }) {
  return (
    <dl className="activity-metrics">
      <div>
        <dt>Jarak</dt>
        <dd>
          {numberLabel(run.km, 2)} <small>km</small>
        </dd>
      </div>
      <div>
        <dt>Pace</dt>
        <dd>
          {run.km ? clock(run.seconds / run.km) : '—'} <small>/km</small>
        </dd>
      </div>
      <div>
        <dt>Durasi</dt>
        <dd>{clock(run.seconds)}</dd>
      </div>
    </dl>
  )
}
function Analysis({
  run,
  runs,
  sample,data,save,
  areas,
  session,
}: {
  data:AppData;save:(d:AppData)=>Promise<boolean>;areas?: AppData['offlineMaps']
  session?: Session
  run: Run
  runs: Run[]
  sample: boolean
}) {
  const [position, seek] = useState(0)
  const tracks = useMemo(() => (run.track ? [run.track] : []), [run.track])
  const other = useMemo(() => similarRuns(run, runs), [run, runs])
  const times = useMemo(() => (run.track ? splits(run.track) : []), [run.track])
  const halves = useMemo(() => (run.track ? halfPaces(run.track) : undefined), [run.track])
  const fastest = Math.min(...times)
  const slowest = Math.max(...times)
  const track = run.track
  const point = track?.[position]
  const gap = other.length ? Math.round(run.seconds / run.km - other[0].seconds / other[0].km) : 0
  return (
    <div className="page-stack atlas">
      <Link to="/aktivitas" className="text-link">
        <ArrowLeft size={17} /> Semua aktivitas
      </Link>
      <header className="page-heading">
        <div className="eyebrow">
          {dateLabel(run.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
        <h1>{title(run, session)}</h1>
      </header>
      <section id="lintasan" style={{ scrollMarginTop: 80 }} className="panel atlas-box">
        <Stats run={run} />
        {track && point && (
          <>
            <PersonalMap tracks={tracks} index={position} areas={areas} />
            <Playback points={track} index={position} seek={seek}/>
            <Relief points={track} index={position}/>
            <label className="field">
              Telusuri lintasan · {numberLabel(point[3] / 1000, 2)} km · {clock(point[2])}
              <input
                type="range"
                min={0}
                max={track.length - 1}
                value={position}
                onChange={(e) => seek(+e.target.value)}
              />
            </label>
            {other.length > 0 && <Replay run={run} others={other} point={point} />}
            {sample ? (
              <p>Contoh lintasan untuk mengenal fitur. Tidak tersedia untuk navigasi.</p>
            ) : (
              <>
                <Follow id={run.id} />
                <Gpx zone={data.privateArea} track={track} />
                <details className="v3"><summary>Zona pribadi</summary>
                <p>Pilih titik lewat penggeser lintasan, lalu tentukan radius. Titik di dalam zona disembunyikan di semua ekspor GPX. Cadangan JSON tetap berisi koordinat lengkap.</p>
                {data.privateArea&&<small>Zona aktif · {data.privateArea.metres} m</small>}
                <div className="chips">{([200,500,1000] as const).map(metres=><button key={metres} onClick={()=>save({...data,privateArea:{lat:point[0],lng:point[1],metres}})}>Lindungi {metres} m</button>)}</div>
                {data.privateArea&&<button className="text-link" onClick={()=>save({...data,privateArea:undefined})}>Hapus zona</button>}
                </details>
              </>
            )}
          </>
        )}
        <ShareCard km={run.km} date={run.date} seconds={run.seconds}/>
        {run.notes && <p>{run.notes}</p>}
        <Link className="text-link" to={'/catat?edit=' + encodeURIComponent(run.id)}>
          {track && !sample ? 'Edit atau pilih segmen' : 'Edit catatan'} <ArrowUpRight size={15} />
        </Link>
      </section>
      {track && (
        <>
          <Elevation track={track} position={position} />
          <Efforts track={track} />
        </>
      )}
      <DetailMetrics data={data} save={save} run={run}/>
      {halves && (
        <section className="panel atlas-box">
          <h2>Ritme lari</h2>
          <dl className="activity-metrics">
            <div>
              <dt>Paruh awal</dt>
              <dd>
                {clock(halves.first)} <small>/km</small>
              </dd>
            </div>
            <div>
              <dt>Paruh akhir</dt>
              <dd>
                {clock(halves.second)} <small>/km</small>
              </dd>
            </div>
            <div>
              <dt>Selisih</dt>
              <dd>
                {clock(Math.abs(halves.difference))} <small>/km</small>
              </dd>
            </div>
          </dl>
          <p>
            {halves.difference === 0
              ? 'Pace kedua paruh sama.'
              : 'Paruh akhir lebih ' + (halves.difference < 0 ? 'cepat.' : 'lambat.')}{' '}
            Dihitung dari waktu aktif GPS pada dua bagian yang sama jauh.
          </p>
        </section>
      )}
      {times.length > 0 && (
        <section className="panel atlas-box">
          <h2>Pace per kilometer</h2>
          <p>
            Tercepat di km {times.indexOf(fastest) + 1} · {clock(fastest)}/km. Hanya kilometer penuh.
          </p>
          <ol className="atlas-splits">
            {times.map((time, i) => (
              <li key={i}>
                <button
                  aria-label={'Lihat km ' + (i + 1) + ' dalam ' + clock(time)}
                  onClick={() => {
                    seek(track!.findIndex((p) => p[3] >= (i + 1) * 1000))
                    document.getElementById('lintasan')?.scrollIntoView()
                  }}
                >
                  <span>{i + 1}</span>
                  <i
                    style={{
                      width:
                        (slowest === fastest ? 100 : 45 + (55 * (slowest - time)) / (slowest - fastest)) + '%',
                    }}
                  />
                  <b>{clock(time)}</b>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {track && (
        <section className="panel atlas-box">
          <h2>Di jalur yang sama</h2>
          {other.length ? (
            <>
              <p>
                {gap === 0
                  ? 'Pace setara'
                  : clock(Math.abs(gap)) + '/km lebih ' + (gap > 0 ? 'lambat' : 'cepat')}{' '}
                dibanding sesi tercepat lainnya pada rute serupa.
              </p>
              {other.slice(0, 5).map((r) => (
                <Link className="atlas-line" key={r.id} to={'/aktivitas/' + encodeURIComponent(r.id)}>
                  {dateLabel(r.date, { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
                  {numberLabel(r.km, 2)} km <strong>{clock(r.seconds / r.km)}/km</strong>
                </Link>
              ))}
            </>
          ) : (
            <p>Belum ada pembanding. Rekam lagi jalur ini dengan arah dan jarak yang sama.</p>
          )}
        </section>
      )}
      <RunReview run={run} session={session} />
    </div>
  )
}

export default function Activities({ data, today, weeks, save }: {save:(d:AppData)=>Promise<boolean>; weeks: Week[]; data: AppData; today: string }) {
  const { id } = useParams()
  const [text, setText] = useState('')
  const [search]=useSearchParams()
  const [filter, change] = useState(search.get('filter')==='saved'?'saved':'all')
  const [limit, more] = useState(8)
  const query = useDeferredValue(text).trim().toLocaleLowerCase('id')
  const runs = useMemo(() => displayRuns(data.runs, data.demo), [data.runs, data.demo])
  const sessions = useMemo(
    () => new Map(weeks.flatMap((w) => w.sessions.map((s) => [s.id, s] as const))),
    [weeks],
  )
  const list = useMemo(
    () =>
      runs
        .filter(
          (r) =>
            (filter === 'all' ||
              (filter === 'gps' && r.track) || (filter==='saved' && r.favorite) ||
              (filter === 'health' && r.healthSource) ||
              (filter === 'month' && r.date >= addDays(today, -29) && r.date <= today)) &&
            (!query ||
              [title(r, sessions.get(r.sessionId ?? '')), r.notes, r.date]
                .join(' ')
                .toLocaleLowerCase('id')
                .includes(query)),
        )
        .sort((a, b) => b.date.localeCompare(a.date)),
    [query, runs, filter, today, sessions],
  )
  if (id) {
    const run = runs.find((r) => r.id === id)
    return run ? (
      <Analysis data={data} save={save}
        areas={data.offlineMaps}
        session={sessionFor(weeks, run.sessionId)}
        key={id}
        run={run}
        runs={runs}
        sample={data.demo && !!run.track && !data.runs.find((r) => r.id === id)?.track}
      />
    ) : (
      <Link to="/aktivitas">Aktivitas tidak ditemukan. Kembali ke daftar</Link>
    )
  }
  return (
    <div className="page-stack atlas">
      <header className="page-heading">
        <div className="eyebrow">
          <Activity size={16} /> Jurnal pribadi
        </div>
        <h1>
          Aktivitas<span className="accent-text">.</span>
        </h1>
      </header>
      <section className="panel atlas-box">
        <label className="activity-search">
          <Search size={19} />
          <input
            aria-label="Cari aktivitas"
            placeholder="Cari rute, catatan, atau tanggal"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              more(8)
            }}
          />
        </label>
        <div className="atlas-line">
          <strong>{list.length} sesi</strong>
          <select
            aria-label="Filter aktivitas"
            value={filter}
            onChange={(e) => {
              change(e.target.value)
              more(8)
            }}
          >
            <option value="all">Semua waktu</option>
            <option value="month">30 hari terakhir</option>
            <option value="saved">Tersimpan</option>
            <option value="gps">Dengan GPS</option>
            <option value="health">Health Connect</option>
          </select>
        </div>
        <Stats
          run={list.reduce((a, r) => ({ km: a.km + r.km, seconds: a.seconds + r.seconds }), {
            km: 0,
            seconds: 0,
          })}
        />
      </section>
      {!list.length && (
        <p>
          {data.runs.length
            ? 'Tidak ada sesi yang cocok. Coba ubah filter atau kata pencarian.'
            : 'Setelah berlari, simpan catatan pertamamu di Rekam.'}
        </p>
      )}
      {list.slice(0, limit).map((r) => (
        <Link
          to={'/aktivitas/' + encodeURIComponent(r.id)}
          key={r.id}
          className="panel atlas-box activity-card"
        >
          <div className="atlas-line">
            <div>
              <small>{dateLabel(r.date, { day: 'numeric', month: 'long', year: 'numeric' })}</small>
              <h2>{title(r, sessions.get(r.sessionId ?? ''))}</h2>
            </div>
            {r.track ? <MapPinned /> : <ArrowUpRight />}
          </div>
          {r.track && <Trace track={r.track} />}
          <Stats run={r} />
          {r.notes && <p>{r.notes.slice(0, 130)}</p>}
        </Link>
      ))}
      {limit < list.length && (
        <button className="button secondary" onClick={() => more(limit + 8)}>
          Tampilkan lagi
        </button>
      )}
    </div>
  )
}
