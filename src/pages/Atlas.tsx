import {Generator,Relief} from '../components/Explore'
import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Map, MapPin, Navigation, Route, Upload } from 'lucide-react'
import { android, importAndroidDocument } from '../android'
import { displayRuns, parseGpx } from '../domain/atlas'
import { addDays, clock, dateLabel, numberLabel } from '../domain/date'
import type { AppData } from '../domain/model'
import PersonalMap from '../components/PersonalMap'
import { OfflineMaps } from '../components/OfflineMaps'
import { Elevation, RouteFinder } from '../components/Terrain'
import Gpx from '../components/Gpx'
import StreetMap, { type Course } from '../components/StreetMap'

export function Follow({ id }: { id: string }) {
  return (
    <Link className="button primary" to="/catat" onClick={() => sessionStorage.setItem('tempo-route', id)}>
      <Navigation size={17} />
      Ikuti rute
    </Link>
  )
}
export default function Atlas({
  data,
  today,
  save,
}: {
  data: AppData
  today: string
  save: (v: AppData) => Promise<boolean>
}) {
  const [mode, setMode] = useState<'tracks' | 'heat' | 'library'>('tracks')
  const [days, range] = useState(30)
  const [selected, pick] = useState('')
  const [online, open] = useState(false)
  const [message, say] = useState('')
  const [busy, wait] = useState(false)
  const [preview, previewRoute] = useState<ReturnType<typeof parseGpx>>()
  const [name, rename] = useState('')
  const [query, search] = useState('')
  const term = useDeferredValue(query.trim().toLocaleLowerCase('id'))
  const runs = useMemo(
    () =>
      displayRuns(data.runs, data.demo)
        .filter((r) => r.track && (!term || ((r.routeName || 'Lari GPS')+' '+r.date).toLocaleLowerCase('id').includes(term)) && r.date <= today && (!days || r.date >= addDays(today, 1 - days)))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.runs, data.demo, days, today, term],
  )
  const previewTracks = useMemo(() => (preview ? [preview.points] : []), [preview])
  const courses = data.courses ?? []
  const matches = courses.filter(c => c.name.toLocaleLowerCase('id').includes(term))
  const current = matches.find((c) => c.id === selected) ?? matches[0]
  const tracks = useMemo(
    () => (mode === 'library' ? (current ? [current.points] : []) : (mode==='heat'?runs:runs.slice(0,100)).map((r) => r.track!)),
    [current, mode, runs],
  )
  const [limit, more] = useState(6)
  async function add(course: Course) {
    if (courses.length >= 50 || !(await save({ ...data, courses: [course, ...courses] }))) return false
    sessionStorage.setItem('tempo-route', course.id)
    search('')
    pick(course.id)
    setMode('library')
    open(false)
    previewRoute(undefined)
    say('Rute tersimpan dan terpilih untuk rekaman berikutnya.')
    return true
  }
  async function read(file?: File) {
    wait(true)
    say('')
    previewRoute(undefined)
    try {
      if (file && file.size > 5000000) throw Error('Ukuran GPX maksimal 5 MB.')
      const text = file ? await file.text() : (await importAndroidDocument()).text
      if (!text) return
      const result = parseGpx(text)
      rename(file?.name.replace(/\.gpx$/i, '').slice(0, 64) ?? 'Rute GPX')
      previewRoute(result)
      open(false)
      setMode('library')
    } catch (err) {
      say(err instanceof Error ? err.message : 'GPX tidak terbaca.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="page-stack atlas">
      <header className="page-heading">
        <div className="eyebrow">
          <Map size={16} />
          Peta pribadi
        </div>
        <h1>
          Jalur lari<span className="accent-text">.</span>
        </h1>
      </header>
      <div className="atlas-tabs">
        {(
          [
            ['tracks', 'Jejak'],
            ['heat', 'Frekuensi'],
            ['library', 'Rute saya'],
          ] as const
        ).map(([id, label]) => (
          <button
            aria-pressed={mode === id}
            key={id}
            onClick={() => {
              search('')
              setMode(id)
              open(false)
              previewRoute(undefined)
              say('')
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!online && !preview && (
        <label className="activity-search route-search">
          <Search size={18} />
          <input type="search" aria-label="Cari rute" placeholder={mode==='library'?'Cari rute tersimpan':'Cari lintasan atau tanggal'} value={query} onChange={e=>{search(e.target.value);more(6)}} />
        </label>
      )}
      {data.demo && mode !== 'library' && (
        <small>Mode demo memuat jalur ilustrasi. Jangan gunakan jalur contoh untuk navigasi.</small>
      )}
      {mode !== 'library' && (
        <div className="atlas-line">
          <strong>{runs.length} lari GPS</strong>
          <select aria-label="Periode peta" value={days} onChange={(e) => range(+e.target.value)}>
            <option value={7}>7 hari</option>
            <option value={30}>30 hari</option>
            <option value={90}>90 hari</option>
            <option value={0}>Semua waktu</option>
          </select>
        </div>
      )}
      {mode === 'library' && !online && !preview && current && (
        <label className="field">
          Pilih rute
          <select value={current.id} onChange={(e) => pick(e.target.value)}>
            {matches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {online ? (
        <section className="panel atlas-box">
          <button className="text-link" onClick={() => open(false)}>
            Tutup perencana
          </button>
          <StreetMap save={add} />
        </section>
      ) : preview ? (
        <section className="panel atlas-box">
          <PersonalMap tracks={previewTracks} areas={data.offlineMaps} />
          <Elevation track={preview.points} />
          <label className="field">
            Nama rute
            <input value={name} maxLength={64} onChange={(e) => rename(e.target.value)} />
          </label>
          <p>
            {numberLabel(preview.points.at(-1)![3] / 1000, 2)} km · Periksa jalur sebelum mengikuti. Arahan GPX
            diperkirakan dari bentuk jalur.
          </p>
          {preview.points.at(-1)![4] > 1 && <p>Jalur terputus. Tidak ada panduan di antara segmen terpisah.</p>}
          <button
            className="button primary"
            disabled={busy || !name.trim()}
            onClick={async () => {
              wait(true)
              try {
                if (!(await add({ ...preview, name: name.trim(), id: crypto.randomUUID() })))
                  say('Belum tersimpan. Periksa ruang dan batas 50 rute.')
              } finally {
                wait(false)
              }
            }}
          >
            Simpan rute
          </button>
          <button className="text-link" disabled={busy} onClick={() => previewRoute(undefined)}>
            Batal
          </button>
        </section>
      ) : term && !tracks.length ? (
        <section className="panel atlas-box"><h2>Tidak ada rute yang cocok</h2><button className="text-link" onClick={()=>search('')}>Hapus pencarian</button></section>
      ) : tracks.length ? (
        <section className="panel atlas-box">
          <PersonalMap
            key={current && mode === 'library' ? current.id : mode + days}
            tracks={tracks}
            areas={data.offlineMaps}
            heat={mode === 'heat'}
          />
          {mode === 'heat' && (
            <p className="heat-note">
              <i />
              Semakin pekat, semakin banyak sesi melewati area yang sama.
            </p>
          )}
          {mode === 'tracks' && runs.length > 100 && (
            <small>Peta menampilkan 100 sesi GPS terbaru dalam periode ini.</small>
          )}
          {mode === 'library' && current && (
            <>
              <strong>
                {numberLabel(current.points.at(-1)![3] / 1000, 2)} km · {current.name}
              </strong>
              <Elevation track={current.points} />
              <Relief points={current.points}/>
              <Follow id={current.id} />
              <Gpx zone={data.privateArea} key={current.id} track={current.points} />
            </>
          )}
        </section>
      ) : (
        <section className="panel atlas-box no-path">
          <Route size={38} />
          <h2>{mode === 'library' ? 'Belum ada rute tersimpan' : 'Belum ada jejak GPS'}</h2>
          <p>
            {mode === 'library'
              ? 'Impor GPX atau rancang jalur dari peta jalan.'
              : 'Rekam dengan GPS dari Tempo agar lintasan muncul di sini. Impor Health Connect saat ini hanya memuat ringkasan lari.'}
          </p>
          {mode !== 'library' && (
            <Link to="/catat" className="button primary">
              Buka rekaman
            </Link>
          )}
        </section>
      )}
      {message && <p role="status">{message}</p>}
      {!online && !preview && (
        <section className="panel atlas-box">
          <h2>Siapkan rute</h2>
          <Generator data={data} save={add}/>
          <RouteFinder data={data} />
          <OfflineMaps
            areas={data.offlineMaps}
            center={
              mode === 'library' ? current?.points[0] : data.runs.find((r) => r.id === runs[0]?.id)?.track?.[0]
            }
            save={(offlineMaps) => save({ ...data, offlineMaps })}
          />
          <div className="atlas-actions">
            {android ? (
              <button disabled={busy} className="button secondary" onClick={() => read()}>
                <Upload size={17} />
                Impor GPX
              </button>
            ) : (
              <label className="button secondary file-pick">
                <Upload size={17} />
                Impor GPX
                <input
                  aria-label="Impor GPX"
                  type="file"
                  accept=".gpx,application/gpx+xml"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void read(file)
                    e.target.value = ''
                  }}
                />
              </label>
            )}
            <button
              className="button secondary"
              onClick={() => {
                setMode('library')
                open(true)
                say('')
              }}
            >
              <MapPin size={17} />
              Peta jalan
            </button>
          </div>
          <small>
            Impor GPX tetap lokal. Peta jalan mengirim area peta ke OpenStreetMap dan titik yang dipilih ke OSRM
            saat menghitung rute.
          </small>
        </section>
      )}
      {mode !== 'library' &&
        runs.slice(0, limit).map((r) => (
          <Link
            key={r.id}
            to={'/aktivitas/' + encodeURIComponent(r.id)}
            className="panel atlas-line atlas-record"
          >
            <div>
              <strong>{r.routeName || 'Lari GPS'}</strong>
              <br />
              <small>
                {dateLabel(r.date, { day: 'numeric', month: 'short', year: 'numeric' })} ·{' '}
                {clock(r.seconds / r.km)}/km
              </small>
            </div>
            <span>{numberLabel(r.km, 2)} km →</span>
          </Link>
        ))}
      {mode !== 'library' && runs.length > limit && (
        <button className="button secondary" onClick={() => more(limit + 6)}>
          Tampilkan lagi
        </button>
      )}
    </div>
  )
}
