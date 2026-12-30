import { memo, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bookmark,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Footprints,
  LockKeyhole,
  Share2,
  ChartNoAxesCombined,
} from 'lucide-react'
import { addDays, clock, dateLabel, numberLabel } from '../domain/date'
import { kindInfo, type Week, type Run } from '../domain/model'
import { displayRuns } from '../domain/atlas'
import { publicStats, weeklyTrend, type JournalPage } from '../domain/community'
import { Trace } from '../components/RouteView'
import { sessionFor } from '../domain/state'

const MiniRoute = memo(function MiniRoute({ track }: { track: NonNullable<Run['track']> }) {
  return (
    <div className="feed-map">
      <Trace track={track.length>600?track.filter((_,i)=>!(i%Math.ceil(track.length/600))||i===track.length-1):track} />
    </div>
  )
})

function WeekSummary({ runs, today }: Pick<JournalPage, 'today'> & { runs: Run[] }) {
  const weeks = useMemo(() => weeklyTrend(runs, today), [runs, today])
  const [index, set] = useState(11)
  const w = weeks[index]
  const max = Math.max(...weeks.map((v) => v.km), 1)
  const curve = weeks.map((v, i) => [i * 30, 65 - (56 * v.km) / max])
  const path = curve.map(([x, y], i) => (i ? 'L' : 'M') + x + ',' + y).join(' ')
  return (
    <section className="feed-block week-summary">
      <div className="between">
        <h2>{index === 11 ? 'Minggu ini' : dateLabel(w.start) + ' – ' + dateLabel(addDays(w.start, 6))}</h2>
        <div className="week-pickers">
          <button aria-label="Minggu sebelumnya" disabled={!index} onClick={() => set(index - 1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Minggu berikutnya" disabled={index === 11} onClick={() => set(index + 1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <dl className="run-numbers">
        <div>
          <dt>Jarak</dt>
          <dd>{numberLabel(w.km, 2)} km</dd>
        </div>
        <div>
          <dt>Waktu</dt>
          <dd>{clock(w.seconds, true)}</dd>
        </div>
        <div>
          <dt>Aktivitas</dt>
          <dd>{w.count}</dd>
        </div>
      </dl>
      <svg viewBox="-6 0 342 76" role="img" aria-label="Jarak 12 minggu terakhir">
        <path d={path + ' V70 H0Z'} fill="var(--accent)" opacity=".1" />
        <path d={path} fill="none" strokeWidth="2.4" stroke="var(--accent)" strokeLinejoin="round" />
        {curve.map(([x, y], i) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r={index === i ? 5 : 3}
            stroke="var(--accent)"
            strokeWidth={2}
            fill={index === i ? 'var(--accent)' : 'var(--surface)'}
          />
        ))}
      </svg>
      <div className="between">
        <small>12 minggu terakhir</small>
        <Link to="/progres">
          Lihat progres <ChevronRight size={16} />
        </Link>
      </div>
    </section>
  )
}

function Post({ run, title, data, save }: Omit<JournalPage, 'today'> & { run: Run; title: string }) {
  const [busy, toggle] = useState(false)
  const [copy, show] = useState('')
  const [textFallback, fallback] = useState(false)
  async function bookmark() {
    if (busy) return
    toggle(true)
    try {
      if (
        !(await save({
          ...data,
          runs: data.runs.map((r) => (r.id === run.id ? { ...r, favorite: !r.favorite } : r)),
        }))
      )
        show('Gagal menyimpan.')
    } finally {
      toggle(false)
    }
  }
  const summary = publicStats(run)
  async function share() {
    show('')
    fallback(false)
    try {
      if (navigator.share) await navigator.share({ text: summary })
      else {
        await navigator.clipboard.writeText(summary)
        show('Ringkasan disalin tanpa lokasi.')
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) fallback(true)
    }
  }
  const url = '/aktivitas/' + encodeURIComponent(run.id)
  return (
    <article className="feed-block post">
      <div className="author">
        <span className="runner-avatar">{data.profile.name.slice(0, 1).toUpperCase()}</span>
        <div>
          <b>{data.profile.name}</b>
          <small>
            <Footprints size={14} />
            {dateLabel(run.date, { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
            <LockKeyhole size={12} />
            Pribadi
          </small>
        </div>
        <button
          disabled={busy}
          aria-label={run.favorite ? 'Hapus dari tersimpan' : 'Simpan aktivitas'}
          aria-pressed={!!run.favorite}
          onClick={bookmark}
        >
          <Bookmark fill={run.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <Link className="post-body" to={url}>
        <h2>{title}</h2>
        {run.notes && <p>{run.notes.slice(0, 140)}</p>}
        <dl className="run-numbers">
          <div>
            <dt>Jarak</dt>
            <dd>{numberLabel(run.km, 2)} km</dd>
          </div>
          <div>
            <dt>Pace</dt>
            <dd>{clock(run.seconds / run.km)}/km</dd>
          </div>
          <div>
            <dt>Waktu</dt>
            <dd>{clock(run.seconds)}</dd>
          </div>
        </dl>
        {run.track && <MiniRoute track={run.track} />}
      </Link>
      <footer>
        <Link to={url}>
          <ChartNoAxesCombined size={20} />
          Analisis
        </Link>
        <button onClick={share}>
          <Share2 size={19} />
          Bagikan hasil
        </button>
      </footer>
      {copy && <small role="status">{copy}</small>}
      {textFallback && (
        <label className="field">
          Salin ringkasan tanpa lokasi
          <textarea readOnly value={summary} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </article>
  )
}

export default function Feed({ data, today, weeks, save }: JournalPage & { weeks: Week[] }) {
  const [limit, more] = useState(5)
  const list = useMemo(
    () =>
      displayRuns(data.runs, data.demo)
        .filter((r) => r.date <= today)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.runs, data.demo, today],
  )
  const session = weeks.flatMap((w) => w.sessions).find((s) => s.date === today && s.kind !== 'strength')
  return (
    <div className="social-feed">
      <h1 className="sr-only">Beranda Tempo</h1>
      <WeekSummary runs={data.runs} today={today} />
      <Link to="/latihan" className="feed-block today-link">
        <CalendarDays size={24} />
        <div>
          <strong>Latihan hari ini</strong>
          <small>
            {session
              ? kindInfo[session.kind] + ' · ' + numberLabel(session.km, 2) + ' km'
              : 'Lihat jadwal dan kesiapan'}
          </small>
        </div>
        <ChevronRight />
      </Link>
      <div className="between feed-label">
        <h2>Aktivitas terbaru</h2>
        <Link to="/aktivitas">Semua aktivitas</Link>
      </div>
      {!list.length && (
        <section className="feed-block">
          <p>Rekam lari atau impor sesi pertama untuk mulai mengisi beranda.</p>
          <Link className="button primary" to="/catat">
            Rekam lari
          </Link>
        </section>
      )}
      {list.slice(0, limit).map((run) => {
        const item = sessionFor(weeks, run.sessionId)
        return (
          <Post
            key={run.id}
            run={run}
            title={run.routeName || run.sport || (item ? kindInfo[item.kind] : 'Lari')}
            data={data}
            save={save}
          />
        )
      })}
      {list.length > limit && (
        <button className="button secondary" onClick={() => more(limit + 5)}>
          Tampilkan lagi
        </button>
      )}
    </div>
  )
}
