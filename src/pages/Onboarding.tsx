import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CalendarDays, Flag, Footprints } from 'lucide-react'
import { onboardingDelay, quick, stepsMotion } from '../animation'
import { InlineTip, Logo } from '../components/ui'
import { addDays, dayNames, daysBetween, parseClock } from '../domain/date'
import { DEFAULT_COT, DEFAULT_START, profileSchema, type Profile } from '../domain/model'

export default function Onboarding({ onFinish, reduced, replacing }: { onFinish: (profile: Profile) => void; reduced: boolean; replacing: boolean }) {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [name, setName] = useState('')
  const [start, setStart] = useState(DEFAULT_START)
  const [race, setRace] = useState('')
  const [fiveK, setFiveK] = useState('45:00')
  const [cot, setCot] = useState('3:30:00')
  const [days, setDays] = useState<3 | 4>(3)
  const [longDay, setLongDay] = useState(0)
  const [error, setError] = useState('')
  const [ready, setReady] = useState<Profile | null>(null)

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => onFinish(ready), reduced ? 0 : onboardingDelay)
    return () => window.clearTimeout(timer)
  }, [ready, reduced, onFinish])

  function advance(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (step === 0 && (!name.trim() || !Number.isFinite(parseClock(fiveK)) || parseClock(fiveK) < 300 || parseClock(fiveK) > 10800)) {
      setError('Isi nama dan waktu 5 km antara 5:00 dan 3:00:00.')
      return
    }
    if (step === 1) {
      const effectiveStart = race ? start : DEFAULT_START
      const effectiveRace = race || addDays(DEFAULT_START, 223)
      const result = profileSchema.safeParse({ name, start: effectiveStart, race: effectiveRace, fiveK: parseClock(fiveK), cot: cot.trim() ? parseClock(cot) : DEFAULT_COT, days, longDay })
      if (!result.success) {
        setError('Periksa tanggal mulai, tanggal race, dan COT antara 1:00:00 dan 24:00:00.')
        return
      }
    }
    if (step === 2) {
      const profile = profileSchema.parse({
        name, start: race ? start : DEFAULT_START, race: race || addDays(DEFAULT_START, 223), fiveK: parseClock(fiveK),
        cot: cot.trim() ? parseClock(cot) : DEFAULT_COT, days, longDay,
      })
      setReady(profile)
      return
    }
    setDirection(1)
    setStep(step + 1)
  }

  const content = [
    { title: 'Kenalan dulu', detail: 'Waktu 5 km membantu Tempo menentukan zona pace awal.', Icon: Footprints },
    { title: 'Kapan lombamu?', detail: 'Pilih tanggal dan batas waktu resmi lomba.', Icon: Flag },
    { title: 'Atur ritme mingguan', detail: 'Pilih hari lari yang cocok dengan keseharianmu.', Icon: CalendarDays },
  ][step]

  const short = race && start && daysBetween(start, race) < 111

  return <main className="onboarding-layout">
    <div className="onboarding-top"><Logo /><Link className="text-link" to="/latihan">Hari Ini <ArrowRight size={16} /></Link></div>
    <div className="panel onboarding-card">
      <div className="onboarding-progress"><span>Langkah {ready ? 3 : step + 1} dari 3</span><div><motion.i initial={false} animate={{ scaleX: (ready ? 3 : step + 1) / 3 }} transition={quick} /></div></div>
      {ready ? <div className="building-state" role="status"><span className="metric-icon"><CalendarDays size={23} /></span><h1>Program kamu sedang disusun</h1><p>Tempo sedang menyiapkan jadwal menuju garis finis.</p><div className="skeleton skeleton-long" /><div className="skeleton skeleton-short" /><div className="skeleton skeleton-long" /></div>
      : <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <motion.form className="onboarding-form" key={step} custom={direction} variants={reduced ? undefined : stepsMotion} initial="initial" animate="enter" exit="exit" onSubmit={advance}>
          <div className="sky-object"><img src={'/welcome/' + ['shoe', 'flag', 'watch'][step] + '.webp'} alt="" /></div><h1>{content.title}<span className="accent-text">.</span></h1><p>{content.detail}</p>
          {step === 0 && <div className="form-fields">
            <label className="field">Nama<input value={name} maxLength={60} required autoComplete="given-name" onChange={event => setName(event.target.value)} placeholder="Nama kamu" /></label>
            <label className="field">Waktu 5 km terakhir (MM:DD)<input value={fiveK} required onChange={event => setFiveK(event.target.value)} /></label>
            <InlineTip>Tempo bukan pengganti saran dokter. Konsultasikan kondisi kesehatan atau nyeri yang menetap kepada tenaga kesehatan.</InlineTip>
          </div>}
          {step === 1 && <div className="form-fields">
            <label className="field">Tanggal race <small>Opsional</small><input type="date" value={race} onChange={event => setRace(event.target.value)} /></label>
            <label className="field">Tanggal mulai<input type="date" required={Boolean(race)} value={race ? start : DEFAULT_START} disabled={!race} onChange={event => setStart(event.target.value)} /></label>
            <p className="field-hint">Jika tanggal race kosong, Tempo memakai program 32 minggu mulai Senin, 14 Desember 2026.</p>
            <label className="field">Cut-off time (JJ:MM:DD)<input value={cot} onChange={event => setCot(event.target.value)} placeholder="3:30:00" /></label>
            {short && <InlineTip danger>Waktu latihan kurang dari 16 minggu. Pertimbangkan memilih race yang lebih jauh tanggalnya.</InlineTip>}
          </div>}
          {step === 2 && <div className="form-fields">
            <fieldset className="choice-group"><legend>Hari lari per minggu</legend><div>
              {[3, 4].map(value => <label className={days === value ? 'selected' : ''} key={value}><input type="radio" name="days" checked={days === value} onChange={() => setDays(value as 3 | 4)} />{value} hari</label>)}
            </div></fieldset>
            <label className="field">Hari lari jarak jauh<select value={longDay} onChange={event => setLongDay(Number(event.target.value))}>{dayNames.map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
            <p className="field-hint">Fase Fondasi selalu memakai tiga sesi lari per minggu.</p>
            {replacing && <InlineTip>Program baru akan menggantikan jadwal dan catatan yang tersimpan. Ekspor cadangan di Pengaturan jika ingin menyimpan datamu.</InlineTip>}
          </div>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="onboarding-actions">{step > 0 && <button type="button" data-back className="button secondary" onClick={() => { setDirection(-1); setError(''); setStep(step - 1) }}><ArrowLeft size={17} /> Kembali</button>}
            <button className="button primary" type="submit">{step === 2 ? 'Susun program' : 'Lanjut'} <ArrowRight size={17} /></button></div>
        </motion.form>
      </AnimatePresence>}
    </div>
  </main>
}
