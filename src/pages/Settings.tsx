import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Calculator, CalendarDays, Download, HardDriveDownload, MonitorSmartphone, Moon, Settings2, Upload, UserRound, Waves } from 'lucide-react'
import { InlineTip, Modal, SectionTitle } from '../components/ui'
import { calendar } from '../domain/calendar'
import { clock, dateLabel, numberLabel, parseClock, todayISO } from '../domain/date'
import { phaseInfo, type AppData, type Week } from '../domain/model'
import { TrainingSettings } from '../components/TrainingSettings'
import { exportFile, updateTraining } from '../domain/state'
import { android, exportAndroidDocument, importAndroidDocument } from '../android'
import { JOURNAL_LIMIT, parseJournal } from '../domain/journal'

export type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export default function Settings({ theme, data, weeks, onChange, install, installed }: {
  theme: AppData['theme']; data: AppData; weeks: Week[]; onChange: (data: AppData, restore?: boolean) => Promise<boolean>; install?: () => void; installed: boolean
}) {
  const [backup, setBackup] = useState<AppData | null>(null)
  const [status, setStatus] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const [configSaving, setConfigSaving] = useState(false)
  const [working, setWorking] = useState(false)

  async function exportBackup(type: 'json' | 'ics') {
    setWorking(true)
    setStatus('Menyiapkan berkas…')
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
    const isJson = type === 'json'
    const text = isJson ? JSON.stringify(data) : calendar(data, weeks)
    const mime = isJson ? 'application/json' : 'text/calendar'
    if (!android) {
      exportFile(isJson ? 'tempo-cadangan.json' : 'tempo-jadwal.ics', mime, text)
      setWorking(false)
      setStatus('')
      return
    }
    try {
      const filename = (isJson ? 'tempo-cadangan-' : 'tempo-jadwal-') + todayISO() + '.' + type
      const result = await exportAndroidDocument(text, filename, mime)
      setStatus(result.saved ? (isJson ? 'Cadangan JSON tersimpan.' : 'Jadwal .ics tersimpan.') : '')
    } catch {
      setStatus('Tempo gagal menyimpan berkas. Coba lokasi lain.')
    } finally {
      setWorking(false)
    }
  }

  async function pickBackup() {
    if (!android) {
      fileRef.current?.click()
      return
    }
    setWorking(true)
    setStatus('')
    try {
      const { text } = await importAndroidDocument()
      if (text !== undefined) restorePreview(text)
    } catch {
      setStatus('Tempo gagal membuka berkas. Pilih cadangan JSON yang bisa diakses.')
    } finally {
      setWorking(false)
    }
  }

  function restorePreview(text: string) {
    try {
      setBackup(parseJournal(text))
      setStatus('')
    } catch {
      setStatus('Cadangan tidak valid. Pilih file JSON versi 1 yang diekspor dari Tempo, hingga 48 MB.')
    }
  }

  async function restore() {
    if (!backup || working) return
    setWorking(true)
    const saved = await onChange(backup, true)
    setWorking(false)
    if (!saved) {
      setStatus('Tempo gagal menyimpan cadangan di perangkat. Coba pulihkan lagi.')
      return
    }
    setBackup(null)
    setSettingsNotice('')
    setStatus('Cadangan berhasil dipulihkan.')
  }

  async function importBackup(file?: File) {
    if (!file) return
    try {
      if (file.size > JOURNAL_LIMIT) throw new Error('Terlalu besar')
      restorePreview(await file.text())
    } catch {
      setStatus('Cadangan tidak valid. Pilih file JSON versi 1 yang diekspor dari Tempo, hingga 48 MB.')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return <div className="page-stack">
    <header className="page-heading"><div className="eyebrow"><Settings2 size={15} /> Tempo</div><h1>Pengaturan<span className="accent-text">.</span></h1><p>Profil, tampilan, dan cadangan latihan.</p></header>
    <div className="settings-grid">
      <section className="panel settings-card">
        <SectionTitle title="Profil latihan"><span className="metric-icon"><UserRound size={20} /></span></SectionTitle>
        <dl className="profile-list">
          <div><dt>Nama</dt><dd>{data.profile.name}</dd></div>
          <div><dt>Tanggal race</dt><dd>{dateLabel(data.profile.race, { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
          <div><dt>Waktu 5 km awal</dt><dd>{clock(data.profile.fiveK)}</dd></div>
          <div><dt>Frekuensi</dt><dd>{data.profile.days} hari/minggu</dd></div>
          <div><dt>Fase pertama</dt><dd>{phaseInfo[weeks[0].phase].name}</dd></div>
        </dl>
        <Link className="button secondary small" to={{ pathname: "/pengaturan", hash: "#konfigurasi" }}>Ubah profil <ArrowUpRight size={15} /></Link>
      </section>
      <section className="panel settings-card">
        <SectionTitle title="Tampilan" />
        <label className="setting-row"><MonitorSmartphone size={20} /><span><strong>Ikuti tema perangkat</strong><small>Sesuaikan tampilan saat tema Android berubah.</small></span><input type="checkbox" role="switch" checked={Boolean(data.followSystem)} onChange={event => onChange({ ...data, theme, followSystem: event.target.checked })} /></label>
        <label className="setting-row"><Moon size={20} /><span><strong>Mode gelap</strong><small>Pilih tema secara manual.</small></span><input type="checkbox" role="switch" checked={theme === 'dark'} onChange={event => onChange({ ...data, followSystem: false, theme: event.target.checked ? 'dark' : 'light' })} /></label>
        <label className="setting-row"><Waves size={20} /><span><strong>Kurangi animasi</strong><small>Matikan confetti, efek pantul, dan gerak berulang.</small></span><input type="checkbox" role="switch" checked={data.reduceMotion} onChange={event => onChange({ ...data, reduceMotion: event.target.checked })} /></label>
        {!android && <><div className="setting-row"><MonitorSmartphone size={20} /><span><strong>Pasang aplikasi</strong><small>{installed ? 'Tempo sudah terpasang.' : 'Pasang Tempo ke layar utama untuk akses cepat.'}</small></span></div>
        {install ? <button className="button secondary small" onClick={install}>Pasang Tempo</button> : !installed && <p className="field-hint">Di Safari iPhone, ketuk Bagikan lalu Tambahkan ke Layar Utama. Di browser lain, gunakan opsi pasang di menu browser jika tersedia.</p>}</>}
      </section>
      {android && <section className="panel settings-card">
        <SectionTitle title="Samsung Health" note="Pilih sesi lari dari Health Connect untuk ditambahkan ke jurnal Tempo."/>
        <Link to="/catat?health=1" className="button secondary">Impor lari</Link>
      </section>}
      <section className="panel settings-card backup-card">
        <SectionTitle title="Cadangan dan kalender" note={android ? 'Cadangan JSON memuat progres dan koordinat rute GPS. Simpan di tempat pribadi.' : 'Data latihan tersimpan di browser perangkat ini.'} />
        <div className="backup-actions">
          <button className="button secondary small" disabled={working} onClick={() => void exportBackup('json')}><Download size={17} /> Ekspor JSON</button>
          <button className="button secondary small" disabled={working} onClick={() => void pickBackup()}><Upload size={17} /> Impor JSON</button>
          <button className="button secondary small" disabled={working} onClick={() => void exportBackup('ics')}><CalendarDays size={17} /> Ekspor jadwal .ics</button>
          <input type="file" className="sr-only" tabIndex={-1} ref={fileRef} accept=".json,application/json" aria-label="Pilih cadangan JSON" onChange={event => void importBackup(event.target.files?.[0])} />
        </div>
        {status && <p className="field-hint" role="status">{status}</p>}
      </section>
    </div>
    <TrainingSettings saving={configSaving} key={JSON.stringify([data.profile, data.training])} profile={data.profile} training={data.training}
      notice={settingsNotice} onSave={(profile, training) => {
        if (configSaving) return
        setConfigSaving(true)
        void onChange(updateTraining(data, profile, training)).then(saved => {
          setConfigSaving(false)
          setSettingsNotice(saved ? 'Konfigurasi tersimpan. Jadwal sudah diperbarui.' : 'Tempo gagal menyimpan perubahan. Coba simpan lagi.')
        })
      }} />
    <PaceCalculator />
    <Link className="text-link" to="/onboarding">Buat program baru <ArrowUpRight size={15} /></Link>
    {backup && <Modal title="Pulihkan cadangan?" close={() => setBackup(null)}>
      <p>Cadangan {backup.profile.name} berisi {backup.runs.length} catatan lari dan akan menggantikan data di perangkat ini.</p>
      {status && <p className="form-error" role="alert">{status}</p>}
      <div className="form-actions"><button className="button primary" disabled={working} onClick={() => void restore()}><HardDriveDownload size={17} /> Pulihkan data</button>
        <button className="button secondary" onClick={() => setBackup(null)}>Batal</button></div>
    </Modal>}
  </div>
}

export function PaceCalculator() {
  const [mode, setMode] = useState<'pace' | 'time'>('time')
  const [distance, setDistance] = useState('21,0975')
  const [input, setInput] = useState('9:00')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  function calculate(event: FormEvent) {
    event.preventDefault()
    const km = Number(distance.replace(',', '.'))
    const seconds = parseClock(input)
    if (!(km > 0 && km <= 150) || !(seconds > 0)) {
      setError('Masukkan jarak 0–150 km dan waktu dengan format MM:DD atau JJ:MM:DD.')
      return
    }
    setError('')
    setResult(mode === 'time' ? clock(seconds * km, true) + ' untuk ' + numberLabel(km, 2) + ' km' : clock(seconds / km) + ' menit/km')
  }
  return <section className="panel settings-card calculator" id="kalkulator">
    <SectionTitle title="Kalkulator pace dan finis" note="Hitung pace rata-rata atau perkiraan waktu pada jarak pilihan."><span className="metric-icon"><Calculator size={19} /></span></SectionTitle>
    <form onSubmit={calculate} onChange={() => setResult('')}>
      <div className="form-grid calculator-fields">
        <label className="field">Yang ingin dihitung<select value={mode} onChange={event => { const next = event.target.value as 'pace' | 'time'; setMode(next); setInput(next === 'time' ? '9:00' : '3:30:00'); setError('') }}><option value="time">Waktu finis</option><option value="pace">Pace rata-rata</option></select></label>
        <label className="field">Jarak (km)<input required inputMode="decimal" value={distance} onChange={event => setDistance(event.target.value)} /></label>
        <label className="field">{mode === 'time' ? 'Pace (menit/km)' : 'Durasi lari'}<input required value={input} onChange={event => setInput(event.target.value)} /></label>
      </div>
      <div className="form-actions"><button className="button primary small" type="submit">Hitung</button>{result && <strong role="status">{result}</strong>}</div>
      {error && <InlineTip danger>{error}</InlineTip>}
    </form>
  </section>
}
