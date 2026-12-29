import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Bookmark, CalendarDays, ChevronRight, Footprints, Settings } from 'lucide-react'
import { numberLabel, clock } from '../domain/date'
import { earned } from '../domain/state'
import type { Week } from '../domain/model'
import { shoeTotals, type JournalPage } from '../domain/community'

export default function Profile({ data, today, weeks, save }: JournalPage & { weeks: Week[] }) {
  const [year, select] = useState(today.slice(0, 4))
  const [message, say] = useState('')
  const [busy, lock] = useState(false)
  const [adding, toggle] = useState(false)
  const runs = data.runs.filter((r) => r.date <= today && r.date.startsWith(year))
  const totals = shoeTotals(data)
  const years = [...new Set([today.slice(0, 4), ...data.runs.map((r) => r.date.slice(0, 4))])].sort().reverse()
  async function update(shoes: typeof data.shoes) {
    if (busy) return
    lock(true)
    try {
      if (await save({ ...data, shoes })) {
        toggle(false)
        say('Perubahan tersimpan.')
      } else say('Sepatu gagal disimpan.')
    } finally {
      lock(false)
    }
  }
  return (
    <div className="social-feed">
      <section className="feed-block profile-overview">
        <div className="author">
          <span className="runner-avatar">{data.profile.name[0].toUpperCase()}</span>
          <div>
            <h1>{data.profile.name}</h1>
            <small>Pelari · Profil pribadi</small>
          </div>
          <Link aria-label="Buka pengaturan" to="/pengaturan">
            <Settings />
          </Link>
        </div>
        <div className="between">
          <h2>Statistik lari</h2>
          <select aria-label="Periode statistik" value={year} onChange={(e) => select(e.target.value)}>
            {years.map((y) => (
              <option key={y}>{y}</option>
            ))}
            <option value="">Semua waktu</option>
          </select>
        </div>
        <dl className="run-numbers">
          <div>
            <dt>Aktivitas</dt>
            <dd>{runs.length}</dd>
          </div>
          <div>
            <dt>Jarak</dt>
            <dd>{numberLabel(runs.reduce((s, r) => s + r.km, 0))} km</dd>
          </div>
          <div>
            <dt>Waktu</dt>
            <dd>
              {clock(
                runs.reduce((s, r) => s + r.seconds, 0),
                true,
              )}
            </dd>
          </div>
        </dl>
      </section>
      <section className="feed-block profile-links">
        <Link to="/program">
          <CalendarDays />
          Program latihan
          <ChevronRight />
        </Link>
        <Link to="/progres#pencapaian">
          <Award />
          {earned(data, weeks).size} pencapaian
          <ChevronRight />
        </Link>
        <Link to="/aktivitas?filter=saved">
          <Bookmark />
          Aktivitas tersimpan
          <ChevronRight />
        </Link>
      </section>
      <section className="feed-block local-form">
        <div className="between">
          <h2>Sepatu lari</h2>
          <button
            className="text-link"
            onClick={() => {
              toggle(!adding)
              say('')
            }}
          >
            {adding ? 'Batal' : 'Tambah sepatu'}
          </button>
        </div>
        {message && <small role="status">{message}</small>}
        {adding && (
          <form
            className="local-form"
            onSubmit={(e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              const name = String(fd.get('shoe')).trim()
              if (!name || totals.length >= 100) {
                say('Isi nama sepatu. Maksimal 100 pasang.')
                return
              }
              void update([
                ...(data.shoes ?? []),
                {
                  id: crypto.randomUUID(),
                  name,
                  initial: Number(fd.get('initial')),
                  limit: Number(fd.get('limit')),
                  retired: false,
                },
              ])
            }}
          >
            <label className="field">
              Nama sepatu
              <input name="shoe" required maxLength={48} />
            </label>
            <label className="field">
              Jarak sebelumnya (km)
              <input name="initial" type="number" min={0} max={50000} step=".01" defaultValue="0" required />
            </label>
            <label className="field">
              Ingatkan setelah (km)
              <input name="limit" type="number" min={1} max={50000} defaultValue="600" required />
            </label>
            <button disabled={busy} className="button primary">
              Simpan sepatu
            </button>
          </form>
        )}
        <small>Pilih sepatu saat mencatat atau mengedit lari untuk memperbarui jarak pemakaian.</small>
        {totals.map((s) => (
          <div key={s.id} className="shoe-row">
            <strong>
              <Footprints size={18} /> {s.name}
            </strong>
            <progress max={s.limit} value={Math.min(s.km, s.limit)} aria-label={s.name} />
            <div className="between">
              <small>
                {numberLabel(s.km, 2)} / {numberLabel(s.limit)} km
              </small>
              <button
                disabled={busy}
                className="text-link"
                onClick={() =>
                  update(data.shoes!.map((x) => (x.id === s.id ? { ...x, retired: !x.retired } : x)))
                }
              >
                {s.retired ? 'Aktifkan' : 'Arsipkan'}
              </button>
            </div>
            {!s.retired && s.km >= s.limit && <b>Periksa kondisi sepatu</b>}
          </div>
        ))}
      </section>
    </div>
  )
}
