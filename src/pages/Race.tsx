import {ShareCard} from '../components/ShareCard'
import { RaceStrategy } from '../components/RaceStrategy'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Sparkles, Trophy } from 'lucide-react'
import { Counter, Modal } from '../components/ui'
import { clock, dateLabel, daysBetween, parseClock } from '../domain/date'
import { type AppData } from '../domain/model'

export default function Race({ data, today, reduced, save, onFinish }: {
  save:(next:AppData)=>Promise<boolean>; data: AppData; today: string; reduced: boolean; onFinish: (seconds: number) => Promise<boolean>
}) {
  const [now, setNow] = useState(Date.now())
  const [open, setOpen] = useState(false)
  const [time, setTime] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (data.demo || today >= data.profile.race) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [data.demo, data.profile.race, today])
  const diff = data.demo ? Math.max(0, daysBetween(today, data.profile.race) * 86400)
    : Math.max(0, Math.ceil((new Date(data.profile.race + 'T00:00:00').getTime() - now) / 1000))
  const count = [Math.floor(diff / 86400), Math.floor(diff / 3600) % 24, Math.floor(diff / 60) % 60, diff % 60]
  const labels = ['Hari', 'Jam', 'Menit', 'Detik']
  const finishAvailable = today >= data.profile.race
  async function finish(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    const seconds = parseClock(time)
    if (!Number.isFinite(seconds) || seconds < 1 || seconds > 86400) {
      setError('Masukkan waktu finis dalam format JJ:MM:DD.')
      return
    }
    setSaving(true)
    const saved = await onFinish(seconds)
    setSaving(false)
    if (saved) setOpen(false)
    else setError('Tempo gagal menyimpan waktu finis. Coba lagi.')
  }
  return <div className="page-stack">
    <Link to="/latihan" className="text-link"><ArrowLeft size={16} /> Kembali ke Hari Ini</Link>
    <section className="race-screen">
      <span className="race-orb one" /><span className="race-orb two" />
      <span className="sky-object"><img src={data.raceFinish ? '/welcome/medal.webp' : '/welcome/flag.webp'} alt="" /></span>
      <div className="eyebrow">21,1 km · {dateLabel(data.profile.race, { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      <h1>{data.raceFinish ? 'Kamu finis!' : finishAvailable ? 'Hari lomba' : 'Menuju garis finis'}<span>.</span></h1>
      {data.raceFinish ? <><strong className="finish-time">{clock(data.raceFinish, true)}</strong><p>{data.raceFinish <= data.profile.cot ? 'Kamu finis dalam batas waktu lomba.' : 'Kamu sudah menuntaskan jarak half marathon.'}</p></>
      : finishAvailable ? <p>Mulai dengan ritme yang sudah kamu latih. Selamat berlari!</p> : <div className="race-clock">
        {count.map((value, index) => <div key={index}><strong>{String(value).padStart(2, '0')}</strong><small>{labels[index]}</small></div>)}
      </div>}
      <p className="race-cot">Batas waktu <Counter value={data.profile.cot} reduced={reduced} format={value => clock(value, true)} /></p>
      {data.raceFinish ? <Link className="button primary" to="/progres">Lihat pencapaian</Link> : <button className="button primary" disabled={!finishAvailable} onClick={() => setOpen(true)}><Sparkles size={17} /> Saya Finis!</button>}
      {!finishAvailable && <small className="race-note">Pencatatan finis tersedia mulai hari lomba.</small>}
    </section>
    {data.raceFinish&&<section className="panel atlas-box"><ShareCard km={21.0975} seconds={data.raceFinish} date={data.profile.race} finisher={data.profile.name}/></section>}
    <Link className="button secondary" to="/catat?lomba=1">Rekam dengan layar lomba</Link>
    <RaceStrategy key={data.profile.race} data={data} today={today} save={save} />
    {open && <Modal title="Catat waktu finis" close={() => setOpen(false)}>
      <form className="form-fields" onSubmit={finish}><label className="field">Waktu resmi (JJ:MM:DD)<input required value={time} onChange={event => setTime(event.target.value)} placeholder="3:24:00" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}<button className="button primary" type="submit" disabled={saving}><Trophy size={17} /> Simpan finis</button></form>
    </Modal>}
  </div>
}
