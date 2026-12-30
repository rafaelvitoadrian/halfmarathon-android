import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDays, clock, dateLabel, dayNames, numberLabel, weekday } from '../domain/date'
import { distances, journal, monday, weekStats } from '../domain/insights'
import { type AppData } from '../domain/model'
import { fiveKAt, zones } from '../domain/plan'
import { SectionTitle } from './ui'

const tabs = ['Jurnal', 'Beban', 'Rekor', 'Prediksi']
const label = (date: string) => dateLabel(date, { day: 'numeric', month: 'short', year: 'numeric' })
const km = (value: number) => numberLabel(value, 2) + ' km'

export default function Insights({ data, today, onChange }: {
  data: AppData; today: string; onChange: (value: AppData) => Promise<boolean>
}) {
  const [tab, select] = useState(0)
  const current = monday(today)
  const [start, setStart] = useState(current)
  const [editing, edit] = useState(false)
  const [saving, save] = useState(false)
  const { days, records, first } = useMemo(() => journal(data, today,tab===2), [tab===2,data.runs, data.raceFinish, data.profile.race, today])
  const history = useMemo(() => Array.from({ length: 5 }, (_, i) => weekStats(days, addDays(start, (i-4)*7))), [days, start])
  const week = history[4]
  const max = Math.max(1, ...history.map(w => w.effort))
  const goal = data.weeklyKm
  const five = fiveKAt(data, today)
  const pace = zones(five, data.training)
  async function update(value?: number) {
    if (saving) return
    save(true)
    if (await onChange({ ...data, weeklyKm: value })) edit(false)
    save(false)
  }
  return <section className="panel chart-card insights">
    <SectionTitle title="Analisis lari" />
    <div className="insight-tabs">{tabs.map((name, i) =>
      <button key={name} aria-pressed={tab === i} onClick={() => select(i)}>{name}</button>)}</div>
    {tab < 2 && <div className="insight-line">
      <button className="icon-button" aria-label="Minggu sebelumnya" disabled={first >= start} onClick={() => setStart(addDays(start,-7))}><ChevronLeft /></button>
      <strong aria-live="polite">{dateLabel(start)} – {label(week.dates[6])}</strong>
      <button className="icon-button" aria-label="Minggu berikutnya" disabled={start >= current} onClick={() => setStart(addDays(start,7))}><ChevronRight /></button>
    </div>}
    {tab < 2 && start !== current && <button className="text-link" onClick={() => setStart(current)}>Kembali ke minggu ini</button>}
    {tab === 0 && <>
      <div className="insight-line"><strong className="insight-value">{km(week.km)}</strong><span>{week.entries.length} sesi · {clock(week.seconds, true)}</span></div>
      {start === current && <>
        {goal && <><progress aria-label="Target jarak mingguan" max={goal} value={Math.min(goal,week.km)} />
          <p>{week.km >= goal ? 'Target tercapai' : 'Tersisa ' + km(goal-week.km)} · Target {km(goal)} per minggu</p></>}
        {editing ? <form onSubmit={event => {
          event.preventDefault()
          void update(Number(new FormData(event.currentTarget).get('goal')))
        }}>
          <label className="field">Target mingguan (km)<input type="number" name="goal" required min="0.01" max="1000" step="0.01" inputMode="decimal" defaultValue={goal} /></label>
          <p>Target ini hanya untuk memantau jarak. Ikuti jadwal pemulihan meski target belum tercapai.</p>
          <div className="form-actions">
            <button className="button primary" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan target'}</button>
            <button type="button" className="text-link" disabled={saving} onClick={() => edit(false)}>Batal</button>
            {goal && <button type="button" className="text-link" disabled={saving} onClick={() => update()}>Hapus target</button>}
          </div>
        </form> : <button className="text-link" onClick={() => edit(true)}>{goal ? 'Ubah target' : 'Atur target mingguan'}</button>}
      </>}
      {!week.entries.length && <p>Belum ada lari yang tercatat pada minggu ini.</p>}
      {week.dates.map(date => {
        const list = days.get(date)
        return <details key={date} className="journal-day">
          <summary>{dayNames[weekday(date)]}, {dateLabel(date)} <b>{list ? km(list.reduce((sum,r) => sum+r.km,0)) : '—'}</b></summary>
          {list?.map(r => <div key={r.id ?? 'race'} className="insight-line">
            <span>{km(r.km)} · {clock(r.seconds)}<br/>{clock(r.seconds/r.km)}/km {r.rpe && ' · RPE ' + r.rpe}{r.pain && ' · Nyeri'}</span>
            {r.id ? <Link className="text-link" to={'/catat?edit='+encodeURIComponent(r.id)}>Detail</Link> : 'Lomba'}
          </div>) ?? <p>{date > today ? 'Belum tiba.' : 'Tidak ada catatan lari.'}</p>}
        </details>
      })}
    </>}
    {tab === 1 && <>
      <strong className="insight-value">{week.entries.length > week.missing ? week.effort + ' poin' : 'Belum ada skor'}</strong>
      <p>Durasi setiap lari dalam menit dikalikan tingkat usaha (RPE 1–10), lalu dijumlahkan per minggu. Bandingkan dengan empat minggu sebelumnya.</p>
      {history.map(w => <div key={w.start} className="effort-row"><span>{dateLabel(w.start)}</span>
        <div><i style={{ width: w.effort / max * 100 + '%' }} /></div>
        <b>{w.entries.length > w.missing ? w.effort : '—'}{w.missing > 0 && '*'}</b></div>)}
      {history.some(w => w.missing) && <p>* Sesi tanpa RPE tidak dihitung. Lengkapi melalui detail sesi di Jurnal.</p>}
      {week.entries.some(r => r.pain) && <p>Ada keluhan nyeri. Utamakan istirahat sebelum menaikkan beban.</p>}
    </>}
    {tab === 2 && <>
      <p>Rekor GPS memakai perkiraan waktu tercepat tanpa jeda di dalam rute. Catatan manual memakai waktu sesi utuh. Buka jarak untuk melihat tiga waktu terbaik.</p>
      {distances.map(d => {
        const results = records.get(d)
        return results ? <details className="journal-day" key={d}><summary>{km(d)} <b>{clock(results[0].seconds)}</b></summary>
          {results.slice(0,3).map(r => <div key={r.id ?? 'finish'} className="insight-line"><span>{label(r.date)}{r.gps && ' · GPS'}</span><b>{clock(r.seconds)}</b><span>{clock(r.seconds/r.km)}/km</span></div>)}
        </details> : <div key={d} className="insight-line"><b>{km(d)}</b><span>Belum tercatat</span></div>
      })}
    </>}
    {tab === 3 && <>
      <p>Perkiraan Riegel dari waktu 5 km terakhir ({clock(five)}). Keyakinan rendah untuk jarak yang belum pernah ditempuh. Daya tahan, cuaca, dan medan memengaruhi hasil.</p>
      {distances.filter(d => d >= 5).map(d => {
        const seconds = five * (d/5)**1.06
        return <div className="insight-line" key={d}><span>{km(d)}</span><b>{clock(seconds)}</b><span>{clock(seconds/d)}/km</span></div>
      })}
      <h3>Zona pace latihan</h3>
      {([['Mudah dan jauh',pace.easy],['Half marathon',pace.race],['Tempo',pace.tempo],['Strides',pace.strides]] as const).map(([name,range]) =>
        <div className="insight-line" key={name}><span>{name}</span><b>{clock(range[0])}–{clock(range[1])}/km</b></div>)}
      <Link to="/catat?tes=1" className="text-link">Perbarui dengan tes 5 km</Link>
    </>}
  </section>
}
