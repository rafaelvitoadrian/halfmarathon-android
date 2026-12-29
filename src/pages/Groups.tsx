import { useState } from 'react'
import { CalendarDays, Medal, Mountain, CalendarCheck, Plus, Trash2 } from 'lucide-react'
import { useSearchParams, Link } from 'react-router-dom'
import Leaderboard from '../components/Leaderboard'
import { monthlyGoals, type JournalPage } from '../domain/community'
import { dateLabel, numberLabel } from '../domain/date'

export default function Groups({ data, today, save }: JournalPage) {
  const [query, choose] = useSearchParams()
  const [busy, lock] = useState(false)
  const [error, say] = useState('')
  const [remove, confirm] = useState('')
  const tabs = ['Tantangan', 'Klub', 'Acara']
  const tab = tabs.find((t) => t === query.get('tab')) ?? tabs[0]
  const start = today.slice(0, 7) + '-01'
  const events = [...(data.events ?? [])].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  async function persist(next: typeof data) {
    if (busy) return false
    lock(true)
    say('')
    try {
      const ok = await save(next)
      if (!ok) say('Belum tersimpan. Periksa ruang penyimpanan.')
      return ok
    } finally {
      lock(false)
    }
  }
  return (
    <div className="social-feed group-page">
      <h1 className="sr-only">Grup</h1>
      <div className="sub-tabs">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            onClick={() => {
              choose({ tab: t })
              say('')
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === 'Klub' && <Leaderboard data={data} today={today} onChange={save} expanded />}
      {tab === 'Tantangan' && (
        <>
          <div className="feed-label">
            <h2>Tantangan bulan ini</h2>
            <small>
              {dateLabel(today, { month: 'long', year: 'numeric' })} · Berdasarkan lari yang tersimpan
            </small>
          </div>
          {monthlyGoals(data.runs, today).map((goal, i) => {
            const Icon = [Medal, CalendarCheck, Mountain][i]
            const joined = data.challenges?.some((c) => c.key === goal.key && c.start === start)
            const done = goal.value >= goal.target
            return (
              <section key={goal.key} className="feed-block challenge">
                <span className="challenge-shield">
                  <Icon size={32} />
                </span>
                <div>
                  <h2>{goal.title}</h2>
                  <small>
                    {numberLabel(goal.value, 2)} dari {goal.target} {goal.unit}
                  </small>
                  <progress
                    value={Math.min(goal.target, goal.value)}
                    max={goal.target}
                    aria-label={goal.title}
                  />
                </div>
                <div className="between">
                  <strong>{joined ? (done ? 'Tercapai' : 'Sedang diikuti') : 'Tantangan pribadi'}</strong>
                  <button
                    type="button"
                    disabled={busy}
                    className="text-link"
                    onClick={() => {
                      const all = data.challenges ?? []
                      if (!joined && all.length >= 1000) {
                        say('Batas tantangan tercapai.')
                        return
                      }
                      void persist({
                        ...data,
                        challenges: joined
                          ? all.filter((c) => c.start !== start || c.key !== goal.key)
                          : [...all, { start, key: goal.key }],
                      })
                    }}
                  >
                    {joined ? 'Keluar' : 'Ikuti tantangan'}
                  </button>
                </div>
              </section>
            )
          })}
          <small className="feed-label">Utamakan pemulihan dan ikuti batas latihan di program Anda.</small>
        </>
      )}
      {tab === 'Acara' && (
        <>
          <Link className="feed-block today-link" to="/race">
            <CalendarDays />
            <div>
              <strong>Half marathon</strong>
              <small>
                {dateLabel(data.profile.race, { day: 'numeric', month: 'long', year: 'numeric' })} · Strategi
                lomba
              </small>
            </div>
          </Link>
          {events.map((e) => (
            <section key={e.id} className="feed-block between">
              <div>
                <h2>{e.title}</h2>
                <small>
                  {dateLabel(e.date, { day: 'numeric', month: 'short', year: 'numeric' })} · {e.time} ·{' '}
                  {numberLabel(e.km, 2)} km
                </small>
              </div>
              {remove === e.id ? (
                <div className="between">
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() => persist({ ...data, events: events.filter((x) => x.id !== e.id) })}
                  >
                    Ya, hapus
                  </button>
                  <button className="text-link" onClick={() => confirm('')}>
                    Batal
                  </button>
                </div>
              ) : (
                <button aria-label={'Hapus ' + e.title} onClick={() => confirm(e.id)}>
                  <Trash2 size={20} />
                </button>
              )}
            </section>
          ))}
          <form
            className="feed-block local-form"
            onSubmit={async (e) => {
              e.preventDefault()
              const form = e.currentTarget,
                fd = new FormData(form)
              const title = String(fd.get('title')).trim()
              if (!title || events.length >= 200) {
                say('Isi nama acara dan pastikan jumlah acara kurang dari 200.')
                return
              }
              if (
                await persist({
                  ...data,
                  events: [
                    ...events,
                    {
                      id: crypto.randomUUID(),
                      title,
                      date: String(fd.get('date')),
                      time: String(fd.get('time')),
                      km: Number(fd.get('km')),
                    },
                  ],
                })
              )
                form.reset()
            }}
          >
            <h2>Jadwalkan lari bersama</h2>
            <small>Jadwal pribadi di ponsel ini. Teman tidak menerima undangan otomatis.</small>
            <label className="field">
              Nama acara
              <input required name="title" maxLength={60} />
            </label>
            <label className="field">
              Tanggal acara
              <input type="date" required name="date" defaultValue={today} min={today} max="9999-12-31" />
            </label>
            <label className="field">
              Jam mulai
              <input type="time" name="time" required defaultValue="06:00" />
            </label>
            <label className="field">
              Jarak (km)
              <input
                type="number"
                inputMode="decimal"
                min=".1"
                max="150"
                step=".01"
                name="km"
                required
                defaultValue="5"
              />
            </label>
            <button disabled={busy} className="button primary">
              <Plus size={18} />
              Simpan acara
            </button>
          </form>
        </>
      )}
    </div>
  )
}
