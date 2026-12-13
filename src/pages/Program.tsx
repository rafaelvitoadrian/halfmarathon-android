import { memo, useCallback, useDeferredValue, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CalendarDays, Check, ChevronDown, ChevronLeft, Dumbbell, Flag, Footprints, Layers3 } from 'lucide-react'
import { accordionMotion, buttonMotion } from '../animation'
import { dateLabel, numberLabel } from '../domain/date'
import { kindInfo, phaseInfo, type AppData, type Phase, type Week } from '../domain/model'
import { isDone, runFor, runsFor, weekForDate } from '../domain/state'
import { CheckMark, Empty, Modal, SectionTitle, SessionDetails } from '../components/ui'

import { SessionCheck, WeekCheck, type OnCheck } from '../components/Checklist'
import { StrengthGuide } from '../components/StrengthGuide'
import { trainingRules } from '../domain/config'

const phases = Object.keys(phaseInfo) as Phase[]

export default function Program({ data, weeks, today, reduced, onChange, onCheck }: {
  data: AppData; weeks: Week[]; today: string; reduced: boolean; onChange: (data: AppData) => void; onCheck: OnCheck
}) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('kekuatan')
  const selectedWeek = requested ? weeks.find(week => week.sessions.some(session => session.id === requested && session.kind === 'strength')) : undefined
  const [strengthOpen, setStrengthOpen] = useState(Boolean(selectedWeek))
  const [libraryOpen, setLibraryOpen] = useState(false)
  const current = weekForDate(weeks, today) ?? (today < data.profile.start ? weeks[0] : undefined)
  const [opened, setOpened] = useState(selectedWeek?.index ?? current?.index ?? weeks.length - 1)
  const toggle = useCallback((index: number) => setOpened(old => old === index ? -1 : index), [])
  const [phase, setPhase] = useState<Phase | 'all'>('all')
  const visiblePhase = useDeferredValue(phase)
  const expanded = useDeferredValue(opened)
  const filtered = weeks.filter(week => visiblePhase === 'all' || visiblePhase === week.phase)

  return <div className="page-stack">
    <header className="page-heading"><div className="eyebrow"><Layers3 size={15} /> {weeks.length} minggu latihan</div><h1>Program latihan<span className="accent-text">.</span></h1><p>Pilih fase untuk melihat jadwalnya.</p></header>
    <div className="phase-grid">
      {phases.map((key, index) => {
        const group = weeks.filter(week => week.phase === key)
        return <motion.button {...(reduced ? {} : buttonMotion)} key={key} className={'panel phase-card ' + (phase === key ? 'selected' : '')} aria-pressed={phase === key}
          disabled={group.length === 0} onClick={() => { setPhase(phase === key ? 'all' : key); if (group[0]) setOpened(group[0].index) }}>
          <span className="phase-index">0{index + 1}</span><span><strong>{phaseInfo[key].name}</strong><small>{group.length ? 'Minggu ' + (group[0].index + 1) + '–' + (group.at(-1)!.index + 1) : 'Tidak terjadwal'}</small></span>
        </motion.button>
      })}
    </div>
    <section className="panel form-panel library-intro"><img src="/welcome/watch.webp" alt="" width="64" height="64" />
      <h2>Panduan gerakan 360°</h2>
      <p>8 latihan kekuatan, 3 pemanasan, dan 2 pendinginan.</p>
      <button className="button secondary" onClick={() => setLibraryOpen(true)}>Buka panduan gerakan</button>
    </section>
    <section className="page-stack compact">
      <SectionTitle title={phase === 'all' ? 'Jadwal mingguan' : phaseInfo[phase].name} note={phase === 'all' ? 'Ketuk minggu untuk membuka rincian sesi.' : phaseInfo[phase].description}>
        {phase !== 'all' && <button className="text-link" onClick={() => setPhase('all')}><ChevronLeft size={16} /> Semua minggu</button>}
      </SectionTitle>
      <div className="week-list" aria-busy={expanded !== opened || visiblePhase !== phase}>
        {filtered.map(week => {
          const open = opened === week.index
          const currentWeek = current?.index === week.index
          return <WeekCard key={week.start} week={week} count={runsFor(week).filter(session => isDone(data, session)).length} currentWeek={currentWeek} open={open} toggle={toggle}>
              {open && expanded === week.index && <motion.div className="accordion" id={'minggu-' + week.index} variants={reduced ? undefined : accordionMotion} initial="initial" animate="enter" exit="exit">
                <div className="accordion-inner">
                  <WeekCheck data={data} today={today} week={week} onCheck={onCheck} />
                  {(week.recovery || week.reduced) && <p className="week-notice">{week.reduced ? 'Volume dikurangi ' + trainingRules(data.training).painDrop + '% setelah dua catatan nyeri.' : 'Minggu pemulihan. Jaga intensitas tetap ringan.'}</p>}
                  {week.sessions.length === 0 && <Empty title="Hari pemulihan" text="Gunakan waktu ini untuk istirahat penuh." />}
                  {week.sessions.map(session => {
                    const complete = isDone(data, session)
                    const skipped = data.skipped.includes(session.id) && !complete
                    const run = runFor(data, session)
                    const Icon = session.kind === 'strength' ? Dumbbell : session.kind === 'race' ? Flag : Footprints
                    return <article className="program-session" key={session.id}>
                      <div className="program-session-top"><span className={'session-icon ' + (complete ? 'completed-icon' : '')}>{complete ? <CheckMark /> : <Icon size={19} />}</span>
                        <div><strong>{kindInfo[session.kind]}</strong><p>{dateLabel(session.date, { weekday: 'long', day: 'numeric', month: 'short' })}</p></div>
                        {complete && <span className="tag done-tag">Selesai</span>}{skipped && <span className="tag">Dilewati</span>}
                        {session.kind === 'strength' && <span className="tag">Opsional</span>}
                      </div>
                      <SessionDetails session={session} data={data} />
                      <SessionCheck session={session} data={data} today={today} week={week} onCheck={onCheck} />
                      {session.kind === 'strength' && <div className="session-actions"><button type="button" className="button secondary small" onClick={() => {
                        setParams({ kekuatan: session.id }, { replace: true })
                        setStrengthOpen(true)
                      }}>Lihat gerakan</button></div>}
                      {session.kind === 'race' ? <Link className="text-link" to="/race">Buka layar race</Link> : session.kind !== 'strength' && <>
                        <div className="session-actions">
                          {session.date <= today && <Link className="button secondary small" to={run ? '/catat?edit=' + run.id : '/catat?sesi=' + session.id}>{run ? 'Edit catatan' : 'Catat sesi'}</Link>}
                          {!complete && session.date <= today && <button className="text-button" onClick={() => onChange({ ...data, skipped: skipped ? data.skipped.filter(id => id !== session.id) : [...data.skipped, session.id] })}>{skipped ? 'Batalkan lewati' : 'Lewati sesi'}</button>}
                        </div>
                      </>}
                    </article>
                  })}
                </div>
              </motion.div>}
          </WeekCard>
        })}
      </div>
    </section>
    {libraryOpen && <Modal title="Panduan gerakan 360°" close={() => setLibraryOpen(false)}><StrengthGuide training={data.training} reduced={reduced} /></Modal>}
    {strengthOpen && selectedWeek && <Modal title="Panduan latihan kekuatan" close={() => {
      setStrengthOpen(false)
      setParams({}, { replace: true })
    }}><StrengthGuide training={data.training} reduced={reduced} /></Modal>}
  </div>
}


// A collapsed row has no session subtree. Avoid Motion layout measurements for every week.
const WeekCard = memo(function WeekCard({ week, currentWeek, count, open, toggle, children }: {
  week: Week; currentWeek: boolean; count: number; open: boolean; toggle: (index: number) => void; children: ReactNode
}) {
  const total = runsFor(week).length
  return <section className={'panel program-week ' + (currentWeek ? 'program-current' : '')}>
    <button className="week-toggle" aria-expanded={open} aria-controls={open ? 'minggu-' + week.index : undefined} onClick={() => toggle(week.index)}>
      <span className="metric-icon"><CalendarDays size={19} /></span>
      <span className="week-title"><strong>Minggu {week.index + 1} {currentWeek && <span className="tag active-tag">Berjalan</span>}</strong>
        <small>{dateLabel(week.start)} – {dateLabel(week.end)} · {phaseInfo[week.phase].name}</small></span>
      <span className="week-volume">{numberLabel(week.volume)} km <small>{count}/{total} sesi</small></span>
      {count === total && total > 0 && <span className="week-complete"><Check size={17} aria-hidden /><span className="sr-only">Selesai</span></span>}
      <ChevronDown size={19} className={open ? 'rotated' : ''} />
    </button>
    {open && !children ? <div className="skeleton week-skeleton" aria-label="Memuat sesi" role="status" /> : children}
  </section>
})
