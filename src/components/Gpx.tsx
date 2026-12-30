import { useState } from 'react'
import { Download } from 'lucide-react'
import type { Point,AppData } from '../domain/model'
import { gpxText } from '../domain/atlas'
import { exportFile } from '../domain/state'
import { android, exportAndroidDocument } from '../android'

export default function Gpx({ track,zone }: { track: Point[];zone?:AppData['privateArea'] }) {
  const [radius, set] = useState(200)
  const [message, say] = useState('')
  const [busy, wait] = useState(false)
  async function save() {
    wait(true)
    try {
      const content = gpxText(track, radius,zone)
      const name = 'tempo-rute.gpx',
        mime = 'application/gpx+xml'
      if (android) {
        const result = await exportAndroidDocument(content, name, mime)
        say(result.saved ? 'GPX tersimpan.' : 'Penyimpanan dibatalkan.')
      } else {
        exportFile(name, mime, content)
        say('Unduhan GPX dimulai.')
      }
    } catch (e) {
      say(e instanceof Error ? e.message : 'GPX belum tersimpan.')
    } finally {
      wait(false)
    }
  }
  return (
    <details className="gpx-share">
      <summary>Ekspor GPX</summary>
      <p>
        File berisi koordinat dan elevasi yang tersedia, tanpa nama dan waktu. Periksa jalurnya sebelum berbagi. Radius menghapus titik di
        sekitar awal dan akhir, tetapi lokasi masih bisa dikenali.
      </p>
      {zone&&<small>Zona pribadi {zone.metres} m selalu dikecualikan, termasuk saat ekspor jalur lengkap.</small>}
      <label className="field">
        Sembunyikan titik
        <select
          value={radius}
          onChange={(e) => {
            set(+e.target.value)
            say('')
          }}
        >
          <option value="200">Dalam radius 200 m</option>
          <option value="500">Dalam radius 500 m</option>
          <option value="0">Tidak ada, ekspor jalur lengkap</option>
        </select>
      </label>
      <button className="button secondary" disabled={busy} onClick={save}>
        <Download size={17} />
        Simpan GPX
      </button>
      {message && <p role="status">{message}</p>}
    </details>
  )
}
