import { registerPlugin } from '@capacitor/core'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HeartPulse } from 'lucide-react'
import { healthItem, healthKm, matchRun, samsung, sourceName, type HealthItem } from '../domain/health'
import type { AppData } from '../domain/model'
import { dateLabel, clock, numberLabel } from '../domain/date'
import { SectionTitle } from './ui'

type Status = 'idle' | 'loading' | 'denied' | 'update' | 'unavailable' | 'error' | 'ready'
const bridge = registerPlugin<{
  read: (args: { request: boolean }) => Promise<{ state: Status; items: unknown[] }>
  settings: (args: { update: boolean }) => Promise<void>
}>('TempoHealth')

export function HealthImport({ data, pick }: { data: AppData; pick: (item: HealthItem) => void }) {
  const [state, set] = useState<Status>('idle')
  const [items, list] = useState<HealthItem[]>([])
  const [filter, choose] = useState(false)
  const [limit, more] = useState(5)
  const [notice, warn] = useState('')
  const shown = items.filter((i) => !filter || i.source === samsung)
  async function load() {
    if (state === 'loading') return
    set('loading')
    warn('')
    list([])
    more(5)
    try {
      const res = await bridge.read({ request: true })
      if (res.state === 'ready') list(healthItem.array().max(50).parse(res.items))
      set(res.state)
    } catch {
      set('error')
    }
  }
  return (
    <section className="panel settings-card health-import">
      <div className="recovery-title">
        <HeartPulse size={20} />
        Health Connect
      </div>
      <SectionTitle
        title="Impor lari"
        note="Di Samsung Health, buka Pengaturan → Health Connect. Izinkan Samsung Health menulis latihan dan jarak. Setelah sinkronisasi, beri Tempo izin membaca kedua data itu."
      />
      <p>
        Tempo menampilkan hingga 50 lari terbaru dalam 30 hari. Durasi mencakup jeda. Hanya sesi yang kamu
        simpan masuk ke jurnal dan cadangan JSON. Tempo tidak mengubah data di Samsung Health.
      </p>
      {data.demo ? (
        <Link to="/onboarding" className="button secondary">
          Buat profil untuk mengimpor
        </Link>
      ) : (
        <>
          <button className="button primary" disabled={state === 'loading'} onClick={load}>
            {state === 'loading'
              ? 'Membaca sesi…'
              : state === 'idle'
                ? 'Hubungkan Health Connect'
                : 'Muat ulang sesi'}
          </button>
          <div role="status">
            {state === 'denied' &&
              'Izinkan akses baca sesi olahraga dan jarak untuk Tempo di Health Connect, lalu muat ulang.'}
            {state === 'unavailable' &&
              'Health Connect tidak tersedia di perangkat ini. Kamu tetap bisa mencatat lari manual.'}
            {state === 'update' && 'Pasang atau perbarui Health Connect melalui Google Play.'}
            {state === 'error' && 'Sesi belum terbaca. Cek izin dan coba lagi.'}
            {state === 'ready' &&
              !shown.length &&
              'Belum ada sesi lari yang cocok. Periksa sinkronisasi dan izin aplikasi sumber.'}
            {notice}
          </div>
          {state === 'ready' && items.length > 0 && (
            <>
              <label className="setting-row">
                Hanya Samsung Health
                <input
                  type="checkbox"
                  checked={filter}
                  onChange={(e) => {
                    choose(e.target.checked)
                    more(5)
                  }}
                />
              </label>
              {shown.slice(0, limit).map((item) => {
                const status = matchRun(item, data.runs)
                const km = healthKm(item)
                return (
                  <article key={item.id}>
                    <strong>
                      {dateLabel(item.date)} · {item.time} ·{' '}
                      {km ? numberLabel(km, 2) + ' km' : 'Isi jarak manual'}
                    </strong>
                    <p>
                      {sourceName(item.source)} · {clock(item.seconds, true)}
                    </p>
                    {status === 'similar' && (
                      <p>Ada catatan serupa di jurnal. Periksa sebelum menyimpan ulang.</p>
                    )}
                    <button
                      className="button secondary"
                      disabled={status === 'saved'}
                      onClick={() => pick(item)}
                    >
                      {status === 'saved' ? 'Sudah diimpor' : 'Tinjau sesi'}
                    </button>
                  </article>
                )
              })}
              {limit < shown.length && (
                <button className="text-link" onClick={() => more(limit + 5)}>
                  Tampilkan lagi
                </button>
              )}
            </>
          )}
          {state !== 'unavailable' && (
            <button
              className="text-link"
              onClick={() =>
                bridge
                  .settings({ update: state === 'update' })
                  .catch(() => warn(' Buka Health Connect lewat Pengaturan Android.'))
              }
            >
              {state === 'update' ? 'Buka Google Play' : 'Kelola izin Health Connect'}
            </button>
          )}
        </>
      )}
      <Link className="text-link" to="/catat">
        Kembali ke catatan manual
      </Link>
    </section>
  )
}
