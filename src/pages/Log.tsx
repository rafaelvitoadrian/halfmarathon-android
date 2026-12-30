import {sports} from '../domain/model'
import { HealthImport } from '../components/HealthImport'
import { healthId, healthKm, sourceName, type HealthItem } from '../domain/health'
import { RunReview } from '../components/Recovery'
import { Recorder, clearRecording } from '../components/Recorder'
import { RouteView } from '../components/RouteView'
import { android } from '../android'
import { memo, useCallback, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Activity, ArrowLeft, Check, ClipboardPen, Gauge, Save } from 'lucide-react'
import { motion } from 'framer-motion'
import { completionMotion, quick } from '../animation'
import { CheckMark, Empty, InlineTip, SectionTitle } from '../components/ui'
import { clock, dateLabel, numberLabel, parseClock } from '../domain/date'
import { kindInfo, type AppData, type Run, type Session, type Week } from '../domain/model'
import { runFor, sessionFor } from '../domain/state'

export default function Log({ data, weeks, today, onChange, onSave }: {
  data: AppData; weeks: Week[]; today: string; onChange:(value:AppData)=>Promise<boolean>; onSave: (run: Run) => Promise<boolean>
}) {
  const [params] = useSearchParams()
  const [picked,pick] = useState<HealthItem>()
  const importing = android && params.get('health')==='1'
  const item = importing ? picked : undefined
  if (importing && !item) return <HealthImport data={data} pick={pick}/>
  const editId = importing ? null : params.get('edit')
  const edit = editId ? data.runs.find(run => run.id === editId) : undefined
  const selected = sessionFor(weeks, params.get('sesi') ?? edit?.sessionId)
  const retest = params.get('tes') === '1' || selected?.kind === 'test' || edit?.retest
  return <LogForm item={item} resetHealth={()=>pick(undefined)} key={(item?.id ?? edit?.id ?? selected?.id ?? 'bebas') + String(Boolean(retest))} data={data} weeks={weeks} today={today}
    onChange={onChange} onSave={onSave} edit={edit} selected={selected} initialTest={Boolean(retest)} />
}

function LogForm({ item, resetHealth, data, weeks, today, onChange, onSave, edit, selected, initialTest }: {
  item?:HealthItem; resetHealth:()=>void; data: AppData; weeks: Week[]; today: string; onChange:(value:AppData)=>Promise<boolean>; onSave: (run: Run) => Promise<boolean>; edit?: Run; selected?: Session; initialTest: boolean
}) {
  const navigate=useNavigate()
  const [deleting,confirmDelete]=useState(false)
  const [sessionId, setSessionId] = useState(selected?.date && selected.date <= today && selected.kind !== 'race' && selected.kind !== 'strength' ? selected.id : '')
  const [date, setDate] = useState(edit?.date ?? item?.date ?? today)
  const [distance, setDistance] = useState(String(edit?.km ?? (item?healthKm(item):undefined) ?? (initialTest ? 5 : selected?.km || '')))
  const [time, setTime] = useState(edit ? clock(edit.seconds) : item ? clock(item.seconds,true) : '')
  const [shoeId,setShoeId]=useState(edit?.shoeId??'')
  const [track, setTrack] = useState(edit?.track)
  const [segment, setSegment] = useState(edit?.segment)
  const [routeName, setRouteName] = useState(edit?.routeName ?? '')
  const [pulse,setPulse]=useState(edit?.pulse)
  const [startTime,setStartTime]=useState(edit?.time)
  const [params]=useSearchParams()
  const [sport,setSport]=useState<Run['sport']>(edit?.sport??(params.has('lomba')?'Lomba':undefined))
  const [gpsId, setGpsId] = useState('')
  const [rpe, setRpe] = useState(edit?.rpe ?? 4)
  const [pain, setPain] = useState(edit?.pain ?? false)
  const [nonstop, setNonstop] = useState(edit?.nonstop ?? false)
  const [test, setTest] = useState(initialTest)
  const notes = useRef<HTMLTextAreaElement>(null)
  const [message, setMessage] = useState('')
  const [review,setReview] = useState<Run>()
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const draftId = useRef<string | undefined>(undefined)
  const session = sessionFor(weeks, sessionId)
  const choices = useMemo(() => {
    return weeks.flatMap(week => week.sessions.filter(item => item.km > 0 && item.kind !== 'race'
      && item.date <= today && (item.id === sessionId || !runFor(data, item))))
  }, [weeks, today, sessionId, data.runs])
  const km = Number(distance.trim().replace(',', '.'))
  const seconds = parseClock(time)
  const pace = km > 0 && Number.isFinite(seconds) ? clock(seconds / km) : '–:––'

  const choose = useCallback((id: string) => {
    setSessionId(id)
    setSaved(false)
    const next = sessionFor(weeks, id)
    if (next && !track && !item && !edit?.healthSource) {
      setDistance(String(next.kind === 'test' ? 5 : next.km))
      setTest(next.kind === 'test')
    }
  }, [weeks,track,item,edit])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || saved) return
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
    if (segment && track && (!segment.name.trim() || track[segment.to][3]-track[segment.from][3]<100 || track[segment.to][4]!==track[segment.from][4])) {
      setMessage('Beri nama segmen dan pilih minimal 100 meter tanpa jeda.')
      return
    }
    setMessage('')
    setSaving(true)
    const id = edit?.id ?? (item ? healthId(item) : draftId.current ?? crypto.randomUUID())
    if(item && data.runs.some(r=>r.id===id)){setSaving(false);setMessage('Sesi ini sudah diimpor.');return}
    draftId.current = id
    const run = { id, sport,pulse, time:item?.time??startTime,cadence:edit?.cadence,climb:edit?.climb, shoeId:shoeId||undefined, favorite:edit?.favorite, healthSource:item?.source??edit?.healthSource, track, segment, routeName: track ? routeName.trim() : undefined, sessionId: sessionId || undefined, date, km, seconds, rpe, pain, nonstop, retest: test, notes: notes.current?.value.trim() ?? '' }
    // Let the pending label paint before recalculating milestones and writing the journal.
    await new Promise<void>(resolve => {
      const timeout = window.setTimeout(resolve, 80)
      requestAnimationFrame(() => { clearTimeout(timeout); window.setTimeout(resolve, 0) })
    })
    const committed = await onSave(run)
    setSaving(false)
    if (!committed) {
      setMessage('Tempo gagal menyimpan catatan. Coba lagi, atau ekspor JSON dari Pengaturan.')
      return
    }
    if (gpsId) {
      await clearRecording(gpsId).catch(()=>setMessage('Sesi tersimpan. Buang sisa rekaman GPS sebelum memulai lagi.'))
      setGpsId('')
      setPulse(undefined);setStartTime(undefined)
      setTrack(undefined)
      setSegment(undefined)
      setRouteName('')
    }
    draftId.current = undefined
    if (!edit && !item) {
      setTime('')
      if (notes.current) notes.current.value = ''
      setPain(false)
      setNonstop(false)
    }
    setReview(run)
    setSaved(true)
  }

  return <div className="page-stack">
    <header className="page-heading"><div className="eyebrow"><ClipboardPen size={15} /> Jurnal latihan</div><h1>{edit ? 'Edit catatan' : test ? 'Catat tes 5 km' : 'Catat lari'}<span className="accent-text">.</span></h1><p>Bagaimana larimu hari ini?</p></header>
    {android && !edit && !item && <Link to="/catat?health=1" className="text-link">Impor dari Samsung Health atau Health Connect</Link>}
    {item && <InlineTip>Periksa tanggal, jarak, durasi termasuk jeda, usaha dan nyeri dari sesi {sourceName(item.source)}. Pilih jadwal jika sesuai.
      <button type="button" className="text-link" disabled={saving} onClick={resetHealth}>{saved?'Impor sesi lain':'Kembali ke daftar'}</button></InlineTip>}
    <label className="field panel atlas-box">Jenis aktivitas<select value={sport??''} onChange={e=>{setSport((e.target.value||undefined) as Run['sport']);setSaved(false)}}>
      <option value="">Lari</option>{sports.map(x=><option key={x}>{x}</option>)}
    </select>{sport==='Lari treadmill'&&<small>Masukkan jarak dari treadmill secara manual. GPS tidak mengukur pergerakan sabuk.</small>}</label>
    {!edit && !item && <Recorder distance={session?.km} data={data} onChange={onChange} key={String(saved)} runs={data.runs} demo={data.demo} attached={!!gpsId}
      reset={()=>{setPulse(undefined);setStartTime(undefined);setGpsId('');setTrack(undefined);setSegment(undefined);setTime('');setDistance('');setRouteName('')}}
      useTrack={r=>{
        setGpsId(r.id)
        setPulse(r.pulse?.length?r.pulse:undefined)
        setStartTime(new Date(r.started).toTimeString().slice(0,5))
        setTrack(r.points)
        setDistance(String(Math.min(150,Math.round(r.meters/10)/100)))
        setTime(clock(r.elapsed/1000,true))
        setSaved(false)
        setTest(false)
        if (!data.demo) {
          const d = new Date(r.started)
          setDate(new Date(r.started-d.getTimezoneOffset()*60000).toISOString().slice(0,10))
        }
      }} />}
    <div className="log-layout">
      <form id="manual-run" className="panel form-panel" onSubmit={submit} onChange={() => setSaved(false)}>
        <SectionTitle title="Detail sesi" note={session ? kindInfo[session.kind] + ' · ' + dateLabel(session.date) : 'Pilih jadwal atau catat lari mandiri.'} />
        {data.shoes?.length ? <label className="field">Sepatu lari<select value={shoeId} onChange={e=>setShoeId(e.target.value)}>
          <option value="">Tanpa sepatu tercatat</option>
          {data.shoes.filter(s=>!s.retired||s.id===edit?.shoeId).map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
        </select></label>:null}
        {track && <>
          <label className="field">Nama rute<input maxLength={60} value={routeName} onChange={e=>setRouteName(e.target.value)} placeholder="Contoh: Taman kota" /></label>
          <RouteView track={track} segment={segment} runs={data.runs} setSegment={s=>{setSegment(s);setSaved(false)}} />
        </>}
        <SessionPicker id={sessionId} choose={choose} options={choices} />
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
        <label className="field">Catatan <small>Opsional</small><textarea ref={notes} defaultValue={edit?.notes} maxLength={1200} placeholder="Bagaimana perasaanmu saat berlari?" rows={3} /></label>
        {pain && <InlineTip danger>Jika nyeri bertambah, hentikan latihan dan beri tubuh waktu untuk pulih.</InlineTip>}
        {message && <p className="form-error" role="alert">{message}</p>}
        {saved && <motion.div className="saved-message" role="status" variants={completionMotion} initial="initial" animate="enter"><CheckMark /> Sesi tersimpan.</motion.div>}
        {saved && review ? <RunReview run={review} session={sessionFor(weeks,review.sessionId)}/> : edit && <RunReview run={edit} session={selected}/>}
        <div className="form-actions"><button className="button primary" type="submit" disabled={saved || saving}><Save size={17} /> {saving ? 'Menyimpan…' : edit ? 'Simpan perubahan' : 'Simpan lari'}</button>
          {edit && <Link className="text-link" to="/catat"><ArrowLeft size={15} /> Lari baru</Link>}</div>
        {edit?.healthSource && <div className="health-import">
          <p>Diimpor dari {sourceName(edit.healthSource)}. Penghapusan hanya berlaku di jurnal Tempo.</p>
          {deleting ? <><button className="button secondary" type="button" disabled={saving} onClick={async()=>{
            setSaving(true)
            const ok=await onChange({...data,runs:data.runs.filter(r=>r.id!==edit.id),tests:data.tests.filter(t=>t.id!==edit.id)})
            if(ok) navigate('/catat',{replace:true})
            else { setSaving(false); setMessage('Catatan belum terhapus.') }
          }}>Ya, hapus dari Tempo</button><button type="button" className="text-link" onClick={()=>confirmDelete(false)}>Batal</button></>
          : <button className="text-link" type="button" disabled={saving} onClick={()=>confirmDelete(true)}>Hapus catatan</button>}
        </div>}
      </form>
      <RecentRuns runs={data.runs} />
    </div>
  </div>
}

const SessionPicker = memo(function SessionPicker({ id, choose, options }: {
  id: string; choose: (value: string) => void; options: Session[]
}) {
  return <label className="field">Sesi program<select value={id} onChange={event => choose(event.target.value)}>
    <option value="">Lari mandiri</option>
    {options.map(item => <option key={item.id} value={item.id}>{dateLabel(item.date)} · {kindInfo[item.kind]}</option>)}
  </select></label>
}, (a, b) => a.id === b.id && a.choose === b.choose && (a.options === b.options ||
  (a.options.length === b.options.length && a.options.every((session, i) => session === b.options[i]))))

const RecentRuns = memo(function RecentRuns({ runs }: { runs: Run[] }) {
  const [limit,show]=useState(10)
  return (
    <section className="panel history-panel">
      <SectionTitle title="Lari terakhir" note="Riwayat catatan latihanmu." />
      {!runs.length && <Empty title="Belum ada catatan" text="Lari pertamamu akan muncul di sini." />}
      {[...runs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit).map(item => <Link key={item.id} to={'/catat?edit=' + item.id} className="history-item">
        <span className="metric-icon">{item.retest ? <Activity size={17} /> : <Check size={17} />}</span><div><strong>{numberLabel(item.km)} km</strong><small>{dateLabel(item.date)} · {clock(item.seconds / item.km)} menit/km</small></div><strong>{clock(item.seconds)}</strong>
      </Link>)}
      {runs.length>limit && <button type="button" className="text-link" onClick={()=>show(limit+10)}>Tampilkan lagi</button>}
    </section>
  )
})
