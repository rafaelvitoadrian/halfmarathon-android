import { useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Activity, ArrowLeft, Check, ClipboardPen, Gauge, Save } from 'lucide-react'
import { motion } from 'framer-motion'
import { completionMotion, quick } from '../animation'
import { CheckMark, Empty, InlineTip, SectionTitle } from '../components/ui'
import { clock, dateLabel, numberLabel, parseClock } from '../domain/date'
import { kindInfo, type AppData, type Run, type Session, type Week } from '../domain/model'
import { isDone, sessionFor } from '../domain/state'

export default function Log({ data, weeks, today, onSave }: {
  data: AppData; weeks: Week[]; today: string; onSave: (run: Run) => Promise<boolean>
}) {
  const [params] = useSearchParams()
  const edit = data.runs.find(run => run.id === params.get('edit'))
  const selected = sessionFor(weeks, params.get('sesi') ?? edit?.sessionId)
  const retest = params.get('tes') === '1' || selected?.kind === 'test' || edit?.retest
  return <LogForm key={(edit?.id ?? selected?.id ?? 'bebas') + String(Boolean(retest))} data={data} weeks={weeks} today={today}
    onSave={onSave} edit={edit} selected={selected} initialTest={Boolean(retest)} />
}

function LogForm({ data, weeks, today, onSave, edit, selected, initialTest }: {
  data: AppData; weeks: Week[]; today: string; onSave: (run: Run) => Promise<boolean>; edit?: Run; selected?: Session; initialTest: boolean
}) {
  const [sessionId, setSessionId] = useState(selected?.date && selected.date <= today && selected.kind !== 'race' && selected.kind !== 'strength' ? selected.id : '')
  const [date, setDate] = useState(edit?.date ?? today)
  const [distance, setDistance] = useState(String(edit?.km ?? (initialTest ? 5 : selected?.km || '')))
  const [time, setTime] = useState(edit ? clock(edit.seconds) : '')
  const [rpe, setRpe] = useState(edit?.rpe ?? 4)
  const [pain, setPain] = useState(edit?.pain ?? false)
  const [nonstop, setNonstop] = useState(edit?.nonstop ?? false)
  const [test, setTest] = useState(initialTest)
  const [notes, setNotes] = useState(edit?.notes ?? '')
  const [message, setMessage] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const draftId = useRef<string | undefined>(undefined)
  const session = sessionFor(weeks, sessionId)
  const eligible = weeks.flatMap(week => week.sessions.filter(item => item.km > 0 && item.kind !== 'race' && item.date <= today && (!isDone(data, item) || item.id === sessionId)))
  const km = Number(distance.trim().replace(',', '.'))
  const seconds = parseClock(time)
  const pace = km > 0 && Number.isFinite(seconds) ? clock(seconds / km) : '–:––'

  function choose(id: string) {
    setSessionId(id)
    setSaved(false)
    const next = sessionFor(weeks, id)
    if (next) {
      setDistance(String(next.kind === 'test' ? 5 : next.km))
      setTest(next.kind === 'test')
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    if (!Number.isFinite(km) || km < 0.01 || km > 150 || !Number.isFinite(seconds) || seconds < 1 || seconds > 86_400) {
      setMessage('Masukkan jarak 0,01–150 km dan durasi dalam format MM:DD atau JJ:MM:DD.')
      return
    }
    if (test && (km !== 5 || seconds < 300 || seconds > 10800)) {
      setMessage('Tes ulang memerlukan jarak tepat 5 km dan waktu 5:00–3:00:00.')
      return
    }
    if (date > today || date < '2000-01-01') {
      setMessage('Pilih tanggal catatan yang sudah berlalu atau hari ini.')
      return
    }
    if (session && date < session.date) {
      setMessage('Tanggal catatan harus sama dengan atau setelah tanggal sesi yang dipilih.')
      return
    }
    setMessage('')
    setSaving(true)
    const id = edit?.id ?? draftId.current ?? crypto.randomUUID()
    draftId.current = id
    const committed = await onSave({ id, sessionId: sessionId || undefined, date, km, seconds, rpe, pain, nonstop, retest: test, notes: notes.trim() })
    setSaving(false)
    if (!committed) {
      setMessage('Tempo gagal menyimpan catatan. Coba lagi, atau ekspor JSON dari Pengaturan.')
      return
    }
    draftId.current = undefined
    if (!edit) {
      setTime('')
      setNotes('')
      setPain(false)
      setNonstop(false)
    }
    setSaved(true)
  }

  return <div className="page-stack">
    <header className="page-heading"><div className="eyebrow"><ClipboardPen size={15} /> Jurnal latihan</div><h1>{edit ? 'Edit catatan' : test ? 'Catat tes 5 km' : 'Catat lari'}<span className="accent-text">.</span></h1><p>Simpan jarak, durasi, dan bagaimana rasanya berlari hari ini.</p></header>
    <div className="log-layout">
      <form className="panel form-panel" onSubmit={submit} onChange={() => setSaved(false)}>
        <SectionTitle title="Detail sesi" note={session ? kindInfo[session.kind] + ' · ' + dateLabel(session.date) : 'Pilih jadwal atau catat lari mandiri.'} />
        <label className="field">Sesi program<select value={sessionId} onChange={event => choose(event.target.value)}>
          <option value="">Lari mandiri</option>
          {eligible.map(item => <option key={item.id} value={item.id}>{dateLabel(item.date)} · {kindInfo[item.kind]}</option>)}
        </select></label>
        <div className="form-grid">
          <label className="field">Tanggal lari<input type="date" required min="2000-01-01" max={today} value={date} onChange={event => setDate(event.target.value)} /></label>
          <label className="field">Jarak (km)<input inputMode="decimal" value={distance} required onChange={event => setDistance(event.target.value)} placeholder="5,0" /></label>
          <label className="field">Durasi (MM:DD)<input inputMode="text" value={time} required onChange={event => setTime(event.target.value)} placeholder="45:00" /></label>
          <div className="pace-output"><span><Gauge size={16} /> Pace rata-rata</span><motion.strong key={pace} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={quick}>{pace} <small>menit/km</small></motion.strong></div>
        </div>
        <label className="field rpe-field"><span>Usaha (RPE) <strong>{rpe}/10</strong></span><input type="range" min="1" max="10" value={rpe} onChange={event => setRpe(Number(event.target.value))}
          style={{ accentColor: 'hsl(' + (123 - (rpe - 1) * 13.6) + ' 62% 41%)' }} /><span className="rpe-labels"><small>Sangat ringan</small><small>Maksimal</small></span></label>
        <div className="checkbox-group">
          <label><input type="checkbox" checked={nonstop} onChange={event => setNonstop(event.target.checked)} /> Lari nonstop tanpa jeda jalan</label>
          <label><input type="checkbox" checked={pain} onChange={event => setPain(event.target.checked)} /> Saya merasakan nyeri</label>
          <label><input type="checkbox" checked={test} onChange={event => { const checked = event.target.checked; setTest(checked); if (checked) setDistance('5') }} /> Gunakan sebagai tes ulang 5 km</label>
        </div>
        <label className="field">Catatan <small>Opsional</small><textarea value={notes} maxLength={1200} onChange={event => setNotes(event.target.value)} placeholder="Bagaimana perasaanmu saat berlari?" rows={3} /></label>
        {message && <p className="form-error" role="alert">{message}</p>}
        {saved && <motion.div className="saved-message" role="status" variants={completionMotion} initial="initial" animate="enter"><CheckMark /> Sesi tersimpan.</motion.div>}
        <div className="form-actions"><button className="button primary" type="submit" disabled={saved || saving}><Save size={17} /> {saving ? 'Menyimpan…' : edit ? 'Simpan perubahan' : 'Simpan lari'}</button>
          {edit && <Link className="text-link" to="/catat"><ArrowLeft size={15} /> Lari baru</Link>}</div>
      </form>
      <section className="panel history-panel">
        <SectionTitle title="Lari terakhir" note="Riwayat catatan latihanmu." />
        {!data.runs.length && <Empty title="Belum ada catatan" text="Lari pertamamu akan muncul di sini." />}
        {[...data.runs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).map(item => <Link key={item.id} to={'/catat?edit=' + item.id} className="history-item">
          <span className="metric-icon">{item.retest ? <Activity size={17} /> : <Check size={17} />}</span><div><strong>{numberLabel(item.km)} km</strong><small>{dateLabel(item.date)} · {clock(item.seconds / item.km)} menit/km</small></div><strong>{clock(item.seconds)}</strong>
        </Link>)}
        {pain && <InlineTip danger>Jika nyeri bertambah, hentikan latihan dan beri tubuh waktu untuk pulih.</InlineTip>}
      </section>
    </div>
  </div>
}
