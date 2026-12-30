import {readiness} from '../domain/performance'
import { advise } from '../domain/recovery'
import { Recovery } from '../components/Recovery'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronRight, Clock3, Flag, Flame, Footprints, Gauge, Play, Route, Target, TrendingUp } from 'lucide-react'
import { motion } from 'framer-motion'
import { cardMotion, completionMotion, staggerMotion } from '../animation'
import { dateLabel, daysBetween, numberLabel, oneDecimal, clock, addDays } from '../domain/date'
import { kindInfo, phaseInfo, type AppData, type Week } from '../domain/model'
import { fiveKAt, predict } from '../domain/plan'
import { adaptation, isDone, runFor, recentPain, runsFor, trainingStreak, weekForDate } from '../domain/state'
import { CheckMark, Counter, InlineTip, Modal, paceLabel, SectionTitle, SessionDetails, WeekRing } from '../components/ui'
import { SessionCheck, WeekCheck, type OnCheck } from '../components/Checklist'
import { useState } from 'react'
import { trainingRules } from '../domain/config'


export default function Dashboard({ data, weeks, today, reduced, onChange, onCheck, celebrateDemo }: {
  data: AppData; weeks: Week[]; today: string; reduced: boolean; onChange: (next: AppData) => Promise<boolean>; onCheck: OnCheck; celebrateDemo: () => void
}) {
  const [guide, setGuide] = useState(false)
  const week = weekForDate(weeks, today) ?? (today < data.profile.start ? weeks[0] : weeks.at(-1)!)
  const done = runsFor(week).filter(session => isDone(data, session)).length
  const total = runsFor(week).length
  const plannedRun = week.sessions.find(session => session.date === today && session.kind !== 'strength')
  const plannedStrength = week.sessions.find(session => session.date === today && session.kind === 'strength')
  const nextRun = weeks.flatMap(item => item.sessions).find(session => session.date > today && session.kind !== 'strength')
  const check = data.readiness?.find(c => c.date === today)
  const reviewed = check && advise(check, data.runs)
  const report=readiness(data,today)
  const advice = reviewed?.mode==='plan'&&report?.d&&report.score<=75?{mode:'easy' as const,reason:'Data pemulihan menunjukkan '+report.factors.join(', ').toLowerCase()+'. Pilih sesi ringan atau istirahat.'}:reviewed
  const scheduled = plannedRun ?? plannedStrength
  const resting = scheduled && data.skipped.includes(scheduled.id) && !isDone(data,scheduled)
  const todayRun = resting ? undefined : plannedRun
  const todayStrength = resting ? undefined : plannedStrength
  const todaySession = resting ? undefined : scheduled
  const heroSession = todaySession ?? nextRun
  const completed = todaySession && isDone(data, todaySession)
  const logged = todayRun && runFor(data, todayRun)
  const days = Math.max(0, daysBetween(today, data.profile.race))
  const after = today > data.profile.race
  const distance = data.runs.reduce((sum, run) => sum + run.km, 0) + (data.raceFinish ? 21.0975 : 0)
  const streak = trainingStreak(data, weeks, today)
  const offer = adaptation(data, today)
  const prediction = predict(fiveKAt(data, today))
  const weeklyDays = Array.from({ length: daysBetween(week.start, week.end) + 1 }, (_, index) => addDays(week.start, index))
  const currentIndex = weeklyDays.indexOf(today)
  const phase = phaseInfo[week.phase]
  const shortPlan = daysBetween(data.profile.start, data.profile.race) < 16 * 7 - 1

  return <motion.div variants={reduced ? undefined : staggerMotion} initial="initial" animate="enter" className="dashboard">
    <motion.div variants={reduced ? undefined : cardMotion} className="dashboard-heading">
      <div><div className="eyebrow"><CalendarDays size={15} /> {dateLabel(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <h1>Halo, {data.profile.name.split(' ')[0]}<span className="accent-text">.</span></h1></div>
      <Link className="button secondary program-link" to="/program"><CalendarDays size={17} /> Program</Link>
    </motion.div>

    {shortPlan && <InlineTip danger>Waktu latihan kurang dari 16 minggu. Mulai perlahan dan pertimbangkan race yang lebih jauh tanggalnya.</InlineTip>}
    {recentPain(data) && <InlineTip danger>Kamu mencatat nyeri pada dua lari terakhir. Istirahat dulu. Volume latihan minggu berikutnya dikurangi {trainingRules(data.training).painDrop}%. Jika nyeri menetap atau memburuk, konsultasikan dengan tenaga kesehatan.</InlineTip>}
    {offer && <InlineTip><strong>Sudah {offer.gap} hari sejak lari terakhir.</strong><p>{offer.back === 2 ? 'Mundur dua minggu untuk kembali beradaptasi.' : 'Ulangi minggu latihan sebelumnya untuk kembali ke ritme.'} Jadwal dimulai pekan depan.</p>
      <div className="tip-actions"><button className="button primary small" onClick={() => onChange({
        ...data, adaptDismissed: offer.key, restarts: [...data.restarts.filter(item => item.target !== offer.target), {
          from: addDays(data.profile.start, offer.target * 7), source: offer.source, target: offer.target,
        }],
      })}>{offer.back === 2 ? 'Mundur dua minggu' : 'Ulangi minggu'}</button>
      <button className="text-button" onClick={() => onChange({ ...data, adaptDismissed: offer.key })}>Nanti</button></div>
    </InlineTip>}

    <motion.section variants={reduced ? undefined : cardMotion} className="hero" aria-labelledby="hero-title">

      <div className="hero-inner">
        <div className="hero-heading">
        <div>
        <div className="hero-label"><i /> {completed ? 'Sesi selesai' : todaySession ? 'Latihan hari ini' : 'Pemulihan'}</div>
        <h2 id="hero-title">{todaySession ? kindInfo[todaySession.kind] : after ? 'Perjalananmu tercatat' : 'Waktunya pulih'}</h2>
        <div className="hero-phase">{phase.name} · Minggu {week.index + 1}/{weeks.length}</div>
        </div>
        <div className="sky-object"><img src={'/welcome/' + (completed || after ? 'medal' : todayRun?.kind === 'race' ? 'flag' : todayRun ? 'shoe' : 'watch') + '.webp'} alt="" /></div>
        </div>
        <p>{!completed && advice?.mode === 'rest' ? 'Utamakan istirahat hari ini. Lihat saran pelatih di bawah.'
          : !completed && advice?.mode === 'easy' && todaySession ? 'Jaga intensitas tetap ringan. Lihat saran pelatih di bawah.'
          : completed ? 'Satu langkah lebih dekat ke garis finis.' : todayRun?.kind === 'race' ? 'Hari yang kamu tunggu akhirnya tiba.'
          : todayRun ? 'Ikuti panduan sesi dan perhatikan napasmu.' : todayStrength ? 'Latihan opsional · ' + todayStrength.minutes + ' menit.' : nextRun ? 'Lari berikutnya pada ' + dateLabel(nextRun.date, { weekday: 'long', day: 'numeric', month: 'long' }) + '.' : 'Lihat kembali progres yang sudah kamu buat.'}</p>
        {heroSession && !todayStrength && <div className="hero-stats">
          <span><Route size={16} /> {oneDecimal(heroSession.km)} km</span><span><Gauge size={16} /> {paceLabel(data, heroSession)}</span>
        </div>}
        {todaySession && <SessionCheck session={todaySession} week={week} data={data} today={today} onCheck={onCheck} />}
        <div className="hero-actions">
          <Link className="button primary" to={todayRun?.kind === 'race' ? '/race' : todayRun && !logged ? '/catat?sesi=' + todayRun.id : todayStrength ? '/program?kekuatan=' + todayStrength.id : '/program'}>
            {completed ? <CheckMark /> : <Play size={16} />} {todayRun?.kind === 'race' ? 'Buka layar race' : todayRun && !logged ? 'Catat lari' : todayStrength ? 'Lihat gerakan' : 'Lihat jadwal'}
          </Link>
          {heroSession && !todayStrength && <button className="hero-guide" onClick={() => setGuide(true)}>Lihat panduan <ChevronRight size={16} /></button>}
        </div>
      </div>

    </motion.section>

    <Recovery key={today} data={data} today={today} session={scheduled} advice={advice} done={!!completed} save={onChange} />

    <motion.section variants={reduced ? undefined : cardMotion} className="summary-section">
      <SectionTitle title="Ringkasan latihan"><Link className="text-link" to="/progres">Lihat progres <ArrowUpRight size={16} /></Link></SectionTitle>
      <div className="metric-grid">
        <Link className="metric-card panel" to="/race"><div className="metric-top"><span className="metric-icon"><Flag size={19} /></span><span>Menuju lomba</span></div>
          <div className="metric-number"><Counter value={days} reduced={reduced} format={value => numberLabel(Math.round(value), 0)} /> <small>hari</small></div>
          <p>{dateLabel(data.profile.race, { day: 'numeric', month: 'long', year: 'numeric' })}</p></Link>
        <Link className="metric-card panel" to="/program"><div className="metric-top"><span className="metric-icon"><CalendarDays size={19} /></span><span>Minggu ini</span></div>
          <div className="metric-number metric-split">{done}<span className="fraction">/{total}</span> <small>sesi</small><WeekRing ratio={done / total} reduced={reduced} /></div>
          <p>Minggu {week.index + 1} dari {weeks.length}</p></Link>
        <Link className="metric-card panel" to="/progres"><div className="metric-top"><span className="metric-icon"><Flame size={20} className={streak ? 'fire-pulse' : undefined} /></span><span>Minggu beruntun</span></div>
          <div className="metric-number"><Counter value={streak} reduced={reduced} format={value => String(Math.round(value))} /> <small>minggu</small></div>
          <p>{streak ? 'Pertahankan ritmemu!' : 'Mulai dari satu sesi.'}</p></Link>
        <Link className="metric-card panel" to="/progres"><div className="metric-top"><span className="metric-icon"><Route size={19} /></span><span>Total jarak</span></div>
          <div className="metric-number"><Counter value={distance} reduced={reduced} format={oneDecimal} /> <small>km</small></div>
          <p>Sejak awal program</p></Link>
      </div>
    </motion.section>

    <motion.div variants={reduced ? undefined : cardMotion} className="dashboard-lower">
      <section className="panel week-panel">
        <SectionTitle title="Minggu ini" note={dateLabel(week.start) + ' – ' + dateLabel(week.end)}><Link className="icon-button" to="/program" aria-label="Lihat program mingguan"><ArrowRight size={18} /></Link></SectionTitle>
        <div className="week-strip">
          {weeklyDays.map((date, index) => {
            const session = week.sessions.find(item => item.date === date)
            const finished = session && isDone(data, session)
            const className = 'week-day ' + (index === currentIndex ? 'current-day' : '')
            const content = <>
              <span>{dateLabel(date, { weekday: 'short' })}</span>
              <strong>{Number(date.slice(-2))}</strong>
              <i className={finished ? 'day-done' : session ? 'day-run' : ''}>{finished ? <CheckMark /> : session ? <span /> : '–'}</i>
            </>
            if (!session || session.date > today || session.kind === 'race' || runFor(data, session)) {
              return <div key={date} className={className}>{content}</div>
            }
            return <button type="button" key={date} className={className} aria-pressed={Boolean(finished)}
              aria-label={kindInfo[session.kind] + ', ' + dateLabel(date)}
              onClick={() => void onCheck(week, [session], !finished)}>{content}</button>
          })}
        </div>
        <div className="week-footer"><Footprints size={15} /> {done} dari {total} sesi lari selesai <Link to="/program">Jadwal lengkap <ChevronRight size={15} /></Link></div>
        <WeekCheck data={data} today={today} week={week} onCheck={onCheck} />
      </section>
      <section className="panel target-panel">
        <SectionTitle title="Target race" note="Half Marathon · 21,1 km"><span className="metric-icon"><Target size={19} /></span></SectionTitle>
        <div className="target-row"><span><TrendingUp size={16} /> Prediksi finis</span><strong>{clock(prediction, true)}</strong></div>
        <div className="target-row"><span><Clock3 size={16} /> Cut-off time</span><strong>{clock(data.profile.cot, true)}</strong></div>
        <Link className="text-link" to="/progres">Lihat analisis <ArrowUpRight size={15} /></Link>
      </section>
    </motion.div>
    {data.demo && <motion.div variants={cardMotion} className="demo-footer"><p>Jelajahi Tempo dengan contoh latihan dan pencapaian Raka.</p><button className="text-link" onClick={celebrateDemo}>Coba selebrasi <ArrowUpRight size={15} /></button><Link className="button secondary small" to="/onboarding">Buat program saya</Link></motion.div>}
    {guide && heroSession && <Modal title={kindInfo[heroSession.kind]} close={() => setGuide(false)}><SessionDetails session={heroSession} data={data} /></Modal>}
    {completed && <motion.span className="sr-only" variants={completionMotion} initial="initial" animate="enter">Sesi selesai.</motion.span>}
  </motion.div>
}
