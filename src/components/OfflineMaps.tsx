import { useEffect, useRef, useState } from 'react'
import { Download, MapPinned, Upload } from 'lucide-react'
import { android, importAndroidDocument } from '../android'
import { type Area, areaBounds, downloadArea, readOsm } from '../domain/offline'
import type { AppData, Point } from '../domain/model'
import { numberLabel } from '../domain/date'
import PersonalMap from './PersonalMap'

export function OfflineMaps({
  areas = [],
  center,
  save,
}: {
  areas?: Area[]
  center?: Point
  save: (maps: NonNullable<AppData['offlineMaps']>) => Promise<boolean>
}) {
  const [busy, setBusy] = useState(false)
  const [message, say] = useState('')
  const [preview, show] = useState<Area>()
  const [visible, reveal] = useState('')
  const [remove, ask] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function load(mode: 'file' | 'download', file?: File) {
    if (controller.current || busy) return
    const request = new AbortController()
    controller.current = request
    const timeout = setTimeout(() => request.abort(), 25000)
    setBusy(true)
    say('')
    try {
      if (file && file.size > 8000000) throw Error('Ukuran file maksimal 8 MB.')
      const text =
        mode === 'file' ? (file ? await file.text() : (await importAndroidDocument()).text) : undefined
      if (mode === 'file' && !text) return
      const ways = text ? readOsm(text) : await downloadArea(center!, request.signal)
      show({
        id: crypto.randomUUID(),
        ways,
        name: file?.name.replace(/\.osm$/i, '').slice(0, 60) || 'Area ' + (areas.length + 1),
      })
    } catch (e) {
      say(
        request.signal.aborted
          ? 'Unduhan dihentikan.'
          : e instanceof Error && /^(Ukuran|Peta|Area|Layanan)/.test(e.message)
            ? e.message
            : 'Gagal membaca peta. Periksa koneksi atau pilih file .osm lain.',
      )
    } finally {
      clearTimeout(timeout)
      controller.current = null
      setBusy(false)
    }
  }
  async function commit(next: Area[], msg: string) {
    if (busy) return
    setBusy(true)
    try {
      if (await save(next)) {
        show(undefined)
        ask('')
        say(msg)
      } else say('Peta gagal disimpan. Periksa ruang penyimpanan.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <details className="gpx-share">
      <summary>
        <MapPinned size={17} /> Peta offline · {areas.length}/3
      </summary>
      <div className="offline-tools">
        <p>
          Jalan, jalur pejalan kaki, taman, dan perairan akan tampil di peta tanpa internet. Ketuk jalan untuk
          melihat namanya.
        </p>
        {areas.map((area) => (
          <div className="atlas-line" key={area.id}>
            <button
              className="text-link"
              aria-expanded={visible === area.id}
              onClick={() => reveal(visible === area.id ? '' : area.id)}
            >
              {area.name}
            </button>
            {visible === area.id && (
              <div style={{ width: '100%' }}>
                <PersonalMap tracks={[]} localOnly areas={[area]} />
              </div>
            )}
            {remove === area.id ? (
              <>
                <button
                  disabled={busy}
                  className="text-link"
                  onClick={() =>
                    commit(
                      areas.filter((a) => a.id !== area.id),
                      'Peta dihapus. Riwayat lari tetap ada.',
                    )
                  }
                >
                  Ya, hapus peta
                </button>
                <button className="text-link" onClick={() => ask('')}>
                  Batal
                </button>
              </>
            ) : (
              <button disabled={busy} className="text-link" onClick={() => ask(area.id)}>
                Hapus peta
              </button>
            )}
          </div>
        ))}
        {preview ? (
          <>
            <PersonalMap tracks={[]} areas={[preview]} localOnly />
            <label className="field">
              Nama area
              <input
                maxLength={60}
                value={preview.name}
                onChange={(e) => show({ ...preview, name: e.target.value })}
              />
            </label>
            <p>{numberLabel(preview.ways.length)} objek peta · © OpenStreetMap, ODbL</p>
            <button
              disabled={busy || !preview.name.trim()}
              className="button primary"
              onClick={() =>
                commit([{ ...preview, name: preview.name.trim() }, ...areas], 'Peta tersedia offline.')
              }
            >
              Simpan area
            </button>
            <button disabled={busy} className="text-link" onClick={() => show(undefined)}>
              Batal
            </button>
          </>
        ) : (
          areas.length < 3 && (
            <>
              {center && (
                <>
                  <small>
                    Saat Anda menekan Unduh, Overpass menerima alamat IP dan batas area 0,02° di sekitar titik
                    awal lintasan yang dipilih ({areaBounds(center)}). Riwayat lari tetap di perangkat.
                  </small>
                  <button disabled={busy} className="button secondary" onClick={() => load('download')}>
                    <Download size={17} />
                    Unduh area awal rute
                  </button>
                </>
              )}
              <small>
                Anda juga bisa memakai file .osm dari menu Ekspor OpenStreetMap. Maksimal 8 MB dan 30.000 titik
                jalan per area. Impor berlangsung di perangkat.
              </small>
              {android ? (
                <button className="button secondary" disabled={busy} onClick={() => load('file')}>
                  <Upload size={17} />
                  Impor peta .osm
                </button>
              ) : (
                <label className="button secondary file-pick">
                  <Upload size={17} />
                  Impor peta .osm
                  <input
                    aria-label="Impor peta .osm"
                    type="file"
                    accept=".osm,.xml"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void load('file', f)
                      e.target.value = ''
                    }}
                  />
                </label>
              )}
            </>
          )
        )}
        {busy && <div className="skeleton" role="status" aria-label="Memproses peta" style={{ height: 52 }} />}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  )
}
