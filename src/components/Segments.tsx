import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { attempts, segments, segmentCode, readSegment, type Segment } from '../domain/segments'
import { clock, dateLabel, numberLabel } from '../domain/date'
import type { JournalPage } from '../domain/community'
import { Trace } from './RouteView'

export function QR({ value }: { value: string }) {
  const [src, set] = useState('')
  return src ? (
    <img width="260" style={{ maxWidth: '100%', margin: 'auto' }} alt="Kode QR hasil" src={src} />
  ) : (
    <button
      className="text-link"
      onClick={async () => {
        try {
          const q = await import('qrcode')
          set(await q.toDataURL(value, { width: 380, margin: 4 }))
        } catch {
          set('')
        }
      }}
    >
      Tampilkan kode QR
    </button>
  )
}
type Props = Omit<JournalPage, 'today'>
export function Segments({ data, save }: Props) {
  const items = useMemo(() => segments(data.runs), [data.runs])
  const [id, set] = useState('')
  const selected = items.find((x) => x.id === id) ?? items[0]
  const [open, toggle] = useState(false)
  return (
    <details className="panel atlas-box v3" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Segmen & peringkat pribadi</summary>
      {open &&
        (!selected ? (
          <p>Buka aktivitas GPS, pilih Edit atau pilih segmen, lalu simpan lintasan minimal 100 m.</p>
        ) : (
          <>
            <label className="field">
              Pilih segmen
              <select value={selected.id} onChange={(e) => set(e.target.value)}>
                {items.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {numberLabel(x.meters / 1000, 2)} km
                  </option>
                ))}
              </select>
            </label>
            <Ranks key={selected.id} s={selected} data={data} save={save} />
          </>
        ))}
    </details>
  )
}
function Ranks({ s, data, save }: Props & { s: Segment }) {
  const records = useMemo(() => attempts(s, data.runs), [s, data.runs])
  const [message, say] = useState(''),
    [alias, set] = useState('Pelari'),
    [limit, more] = useState(8)
  const all = data.segmentFriends ?? []
  const own = records[0]
  const code =
    own && alias.trim() ? segmentCode({ alias, seconds: own.seconds, name: s.name, meters: s.meters }) : ''
  const friends = all.filter((x) => x.segmentId === s.id)
  const rows = [
    ...records.map((x) => ({
      seconds: x.seconds,
      key: 'r' + x.id,
      row: (
        <Link to={'/aktivitas/' + encodeURIComponent(x.id)}>
          {dateLabel(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}
        </Link>
      ),
    })),
    ...friends.map((x) => ({
      seconds: x.seconds,
      key: 'f' + x.alias,
      row: (
        <button
          className="text-link"
          onClick={() => save({ ...data, segmentFriends: all.filter((f) => f !== x) })}
        >
          {x.alias} · Hapus
        </button>
      ),
    })),
  ].sort((a, b) => a.seconds - b.seconds)
  return (
    <>
      <Trace track={s.path} />
      <small>Waktu tercepat per sesi berdasarkan jejak GPS. Hasil teman bersifat manual.</small>
      {rows.slice(0, limit).map((r, i) => (
        <div className="between" key={r.key}>
          <span>
            {i + 1}. {r.row}
          </span>
          <strong>{clock(r.seconds)}</strong>
        </div>
      ))}
      {rows.length > limit && (
        <button className="text-link" onClick={() => more(limit + 8)}>
          Lihat percobaan lain
        </button>
      )}
      <details>
        <summary>Tukar waktu segmen</summary>
        <p>
          Sepakati nama dan panjang segmen. Kode berisi nama segmen, alias, jarak dan waktu. Hindari nama yang
          mengungkap alamat.
        </p>
        <label className="field">
          Alias
          <input maxLength={24} value={alias} onChange={(e) => set(e.target.value)} />
        </label>
        {code && (
          <>
            <label className="field">
              Kode segmen saya
              <textarea readOnly value={code} onFocus={(e) => e.currentTarget.select()} />
            </label>
            <QR key={code} value={code} />
          </>
        )}
        <form
          className="v3"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              const result = readSegment(String(new FormData(e.currentTarget).get('code')).trim(), s)
              const others = all.filter((x) => x.segmentId !== s.id || x.alias !== result.alias)
              if (others.length >= 500) {
                say('Hapus salah satu waktu teman terlebih dulu.')
                return
              }
              say(
                (await save({
                  ...data,
                  segmentFriends: [
                    ...others,
                    { segmentId: s.id, alias: result.alias, seconds: result.seconds },
                  ],
                }))
                  ? 'Waktu tersimpan.'
                  : 'Belum tersimpan.',
              )
            } catch {
              say('Kode atau segmen tidak cocok.')
            }
          }}
        >
          <label className="field">
            Kode segmen teman
            <textarea name="code" required maxLength={910} />
          </label>
          <button className="button secondary">Simpan waktu teman</button>
        </form>
        <p role="status">{message}</p>
      </details>
    </>
  )
}
