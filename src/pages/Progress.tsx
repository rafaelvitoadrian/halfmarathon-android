import {Segments} from '../components/Segments'
import {Trends} from '../components/Performance'
import Leaderboard from "../components/Leaderboard"
import Insights from "../components/Insights"
import { useEffect, useMemo, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDown, ArrowUp, ArrowUpRight, ChartNoAxesCombined, Flag, Gauge, LockKeyhole, Route, Trophy } from 'lucide-react'
import { motion, useInView } from 'framer-motion'
import { quick } from '../animation'
import { achievementIcons, Counter, Empty, SectionTitle } from '../components/ui'
import { clock, dateLabel, numberLabel, oneDecimal, weekIndex } from '../domain/date'
import { RACE_KM, type AppData, type Week } from '../domain/model'
import { fiveKAt, predict } from '../domain/plan'
import { badges, earned } from '../domain/state'

const tick = { fill: 'var(--muted)', fontSize: 11 }

export default function Progress({ onChange, data, weeks, today, reduced, previewBadge }: {
  onChange: (next: AppData) => Promise<boolean>
  data: AppData; weeks: Week[]; today: string; reduced: boolean; previewBadge: (title: string) => void
}) {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash !== '#pencapaian') return
    const frame = requestAnimationFrame(() => document.getElementById('pencapaian')?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [hash])
  const barRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<HTMLDivElement>(null)
  const barVisible = useInView(barRef, { once: true, amount: 0.2 })
  const lineVisible = useInView(lineRef, { once: true, amount: 0.2 })
  const { unlocked, tests, prediction, long, total, history, pace } = useMemo(() => {
    const runs = [...data.runs].sort((a, b) => a.date.localeCompare(b.date))
    const tests = data.tests.filter(test => test.date <= today).sort((a, b) => b.date.localeCompare(a.date))
    const totals = new Map<number, number>()
    let total = data.raceFinish ? RACE_KM : 0
    let long = total
    for (const run of data.runs) {
      total += run.km
      long = Math.max(long, run.km)
      if (run.date < data.profile.start || run.date > data.profile.race) continue
      const index = weekIndex(data.profile.start, run.date)
      totals.set(index, (totals.get(index) ?? 0) + run.km)
    }
    const history = weeks.filter(week => week.start <= today).slice(-12).map(week => ({
      label: 'M' + (week.index + 1),
      km: Number(((totals.get(week.index) ?? 0) + (week.end === data.profile.race && data.raceFinish ? RACE_KM : 0)).toFixed(2)),
    }))
    const pace = runs.slice(-14).map(run => ({ label: dateLabel(run.date), seconds: Math.round(run.seconds / run.km) }))
    return { unlocked: earned(data, weeks), tests, prediction: predict(fiveKAt(data, today)), long, total, history, pace }
  }, [data, weeks, today])
  const previous = predict(tests[1]?.seconds ?? data.profile.fiveK)
  const delta = data.profile.cot - prediction
  const trend = prediction - previous
  const TrendIcon = trend > 0 ? ArrowUp : ArrowDown

  return <div className="page-stack">
    <header className="page-heading"><div className="eyebrow"><ChartNoAxesCombined size={15} /> Perjalanan latihan</div><h1>Progresmu<span className="accent-text">.</span></h1><p>Jarak, pace, dan perkiraan waktu finis.</p></header>
    <div className="progress-metrics">
      <div className="panel metric-card"><div className="metric-top"><span className="metric-icon"><Route size={19} /></span><span>Total jarak</span></div><div className="metric-number"><Counter value={total} format={oneDecimal} reduced={reduced} /> <small>km</small></div><p>Sejak awal program</p></div>
      <div className="panel metric-card"><div className="metric-top"><span className="metric-icon"><Flag size={19} /></span><span>Sesi terjauh</span></div><div className="metric-number"><Counter value={long} format={oneDecimal} reduced={reduced} /> <small>km</small></div><p>Jarak dalam satu sesi</p></div>
      <div className="panel metric-card prediction-card"><div className="metric-top"><span className="metric-icon"><Gauge size={19} /></span><span>Prediksi finis</span></div>
        <div className="metric-number prediction-number"><Counter value={prediction} from={tests.length ? previous : 0} format={value => clock(value, true)} reduced={reduced} />
          {tests.length > 0 && Math.abs(trend) >= 1 && <motion.span className={'trend-chip ' + (trend < 0 ? 'trend-positive' : 'trend-negative')} initial={{ opacity: 0, y: trend < 0 ? -5 : 5 }} animate={{ opacity: 1, y: 0 }} transition={quick}><TrendIcon size={15} />{clock(Math.abs(trend))}</motion.span>}</div>
        <p>COT {clock(data.profile.cot, true)} · Selisih {clock(Math.abs(delta), true)} {delta >= 0 ? 'lebih cepat' : 'lebih lambat'}</p>
      </div>
    </div>
    <Insights data={data} today={today} onChange={onChange} />
    <Segments data={data} save={onChange}/>
    <Trends data={data} today={today} save={onChange}/>
    <Leaderboard data={data} today={today} onChange={onChange} />
    <div className="chart-grid">
      <section className="panel chart-card"><SectionTitle title="Jarak per minggu" note="Total km tercatat · hingga 12 minggu terakhir" />
        {(data.runs.length || data.raceFinish) && history.length ? <div ref={barRef} className={'chart-body bar-chart ' + (barVisible || reduced ? 'chart-ready' : '')}><ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart data={history} margin={{ left: -21, right: 8, top: 12 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} /><YAxis axisLine={false} tickLine={false} tick={tick} width={52} />
            <Tooltip cursor={{ fill: 'var(--peach)' }} isAnimationActive={false} content={<ChartTip unit="km" />} />
            <Bar dataKey="km" fill="var(--accent)" radius={[5, 5, 0, 0]} maxBarSize={37} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer></div> : <Empty title="Belum ada jarak tercatat" text="Catat lari untuk mulai melihat grafik mingguan." />}
      </section>
      <section className="panel chart-card"><SectionTitle title="Tren pace" note="Pace rata-rata · hingga 14 catatan terakhir" />
        {pace.length > 0 ? <div ref={lineRef} className={'chart-body area-chart ' + (lineVisible || reduced ? 'chart-ready' : '')}><ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart data={pace} margin={{ left: -8, right: 12, top: 12 }}>
            <defs><clipPath id="pace-reveal" clipPathUnits="objectBoundingBox"><rect className="pace-clip" width="1" height="1" /></clipPath><linearGradient id="pace-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.24} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} /></linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 5" /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} minTickGap={20} /><YAxis reversed width={52} domain={['dataMin - 15', 'dataMax + 15']} tickFormatter={value => clock(value)} axisLine={false} tickLine={false} tick={tick} />
            <Tooltip isAnimationActive={false} content={<ChartTip unit="menit/km" />} />
            <Area type="monotone" dataKey="seconds" stroke="var(--accent)" strokeWidth={2.5} fill="url(#pace-fill)" dot={pace.length === 1} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer></div> : <Empty title="Pace belum tercatat" text="Catat jarak dan durasi saat selesai lari." />}
      </section>
    </div>
    <section className="panel retest-panel">
      <span className="metric-icon"><Gauge size={20} /></span><div><h2>Tes ulang 5 km</h2><p>{tests[0] ? 'Tes terakhir ' + dateLabel(tests[0].date) + ' · ' + clock(tests[0].seconds) : 'Gunakan tes terjadwal untuk memperbarui zona pace dan prediksi finis.'}</p><small>Prediksi menggunakan rumus Riegel. Kondisi race dapat memengaruhi waktu finis.</small></div>
      <Link className="button secondary" to="/catat?tes=1">Catat tes <ArrowUpRight size={16} /></Link>
    </section>
    <section id="pencapaian" className="page-stack compact"><SectionTitle title="Pencapaian" note={unlocked.size + ' dari ' + badges.length + ' lencana terbuka'} />
      <div className="badge-grid">
        {badges.map(badge => {
          const Icon = achievementIcons[badge.icon as keyof typeof achievementIcons]
          const open = unlocked.has(badge.id)
          const inner = <><span className="badge-icon"><Icon size={24} />{!open && <i><LockKeyhole size={10} /></i>}</span><strong>{badge.title}</strong><small>{badge.detail}</small></>
          return open ? <button key={badge.id} className="panel badge-card badge-open" onClick={() => previewBadge(badge.title)}>{inner}</button>
            : <article key={badge.id} className="panel badge-card badge-locked">{inner}</article>
        })}
      </div>
    </section>
  </div>
}

function ChartTip({ active, payload, label, unit }: {
  active?: boolean; payload?: ReadonlyArray<{ value?: unknown }>; label?: unknown; unit: string
}) {
  if (!active || typeof payload?.[0]?.value !== 'number') return null
  const value = payload[0].value
  return <motion.div className="chart-tip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={quick}>
    <small>{String(label)}</small><strong>{unit === 'km' ? numberLabel(value, 2) : clock(value)} {unit}</strong>
  </motion.div>
}
