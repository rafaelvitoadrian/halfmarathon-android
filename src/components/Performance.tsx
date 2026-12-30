import { useMemo, useState } from 'react'
import { registerPlugin } from '@capacitor/core'
import { android } from '../android'
import { appSchema, type AppData, type Run } from '../domain/model'
import { paceStats, zonesOf, effort, readiness } from '../domain/performance'
import { clock, numberLabel } from '../domain/date'
import type { JournalPage } from '../domain/community'

const health = registerPlugin<{
  metrics(
    input: Record<string, unknown>,
  ): Promise<{
    state: string
    days?: AppData['wellness']
    pulse?: Run['pulse']
    cadence?: number
    climb?: number
  }>
}>('TempoHealth')
export function useRequest() {
  const [busy, lock] = useState(false),
    [notice, say] = useState('')
  async function load(job: () => Promise<string>) {
    if (busy) return
    lock(true)
    say('')
    try {
      say(await job())
    } catch {
      say('Gagal. Periksa izin Health Connect, waktu sesi, dan ruang penyimpanan.')
    } finally {
      lock(false)
    }
  }
  return { busy, load, feedback: <p role="status">{busy ? 'Memproses…' : notice}</p> }
}
export async function persist(data: AppData, save: JournalPage['save']) {
  if (!appSchema.safeParse(data).success || !(await save(data))) throw Error()
  return 'Data tersimpan di jurnal.'
}
export function Wellness({ data, today, save }: JournalPage) {
  const report = readiness(data, today)
  const { busy, load, feedback } = useRequest()
  const day = report?.d
  return (
    <div className="v3">
      {report && (
        <>
          <b>Kesiapan {report.score}/100</b>
          <progress value={report.score} max={100} aria-label="Kesiapan" />
          <p>
            {report.factors.join(' · ') || 'Belum ada sinyal untuk mengurangi beban dari data yang terisi.'}
          </p>
          <small>
            Estimasi dari {report.check ? 'cek harian' : ''}
            {day ? (report.check ? ' dan ' : '') + 'Health Connect' : ''}.{' '}
            {day && report.check ? 'Keyakinan sedang.' : 'Data terbatas.'} Ikuti kondisi tubuh dan saran
            istirahat.
          </small>
        </>
      )}
      {day && (
        <p>
          {[
            day.sleep && 'Tidur ' + clock(day.sleep * 60, true),
            day.rest && 'Istirahat ' + day.rest + ' dpm',
            day.hrv && 'HRV ' + numberLabel(day.hrv) + ' ms',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {android && !data.demo && (
        <details>
          <summary>Pemulihan dari Health Connect</summary>
          <p>
            Ambil durasi sesi tidur terpanjang, detak istirahat dan HRV sampai 14 hari. Perbandingan pribadi
            mulai setelah 5 hari data. Ringkasan ikut dalam cadangan.
          </p>
          <button
            className="button secondary"
            disabled={busy}
            onClick={() =>
              load(async () => {
                const { state, days } = await health.metrics({ action: 'rest' })
                if (state !== 'ready') return 'Periksa ketersediaan dan izin Health Connect.'
                if (!days?.length) return 'Belum ada pengukuran yang tersedia.'
                return persist({ ...data, wellness: days }, save)
              })
            }
          >
            Perbarui pemulihan
          </button>
          {data.wellness && (
            <button
              className="text-link"
              disabled={busy}
              onClick={() =>
                load(async () =>
                  (await save({ ...data, wellness: undefined }))
                    ? 'Ringkasan lokal dihapus.'
                    : 'Belum terhapus.',
                )
              }
            >
              Hapus ringkasan lokal
            </button>
          )}
          {feedback}
        </details>
      )}
    </div>
  )
}
export function DetailMetrics({ run, data, save }: { run: Run; data: AppData; save: JournalPage['save'] }) {
  const { busy, load, feedback } = useRequest()
  const [time, set] = useState(run.time ?? '')
  const stats = useMemo(() => run.track && paceStats(run.track), [run.track])
  const e = effort(run, data.maxHR)
  async function session(action: 'read' | 'write') {
    const { pulse, climb, cadence, state } = await health.metrics({
      action,
      id: run.id,
      date: run.date,
      time,
      seconds: run.seconds,
      meters: run.km * 1000,
    })
    if (state !== 'ready') return 'Berikan izin yang sesuai di Health Connect.'
    if (action === 'write') return 'Waktu dan jarak dikirim ke Health Connect.'
    if (!pulse?.length && climb == null && cadence == null) return 'Tidak ada sampel pada waktu tersebut.'
    return persist(
      {
        ...data,
        runs: data.runs.map((r) =>
          r.id === run.id
            ? { ...r, time, pulse: pulse ?? r.pulse, climb: climb ?? r.climb, cadence: cadence ?? r.cadence }
            : r,
        ),
      },
      save,
    )
  }
  return (
    <section className="panel atlas-box v3">
      <h2>Intensitas sesi</h2>
      {e ? (
        <strong>
          {Math.round(e.load)} poin · {e.source}
        </strong>
      ) : (
        <p>Belum ada RPE atau data detak yang memadai.</p>
      )}
      {stats?.consistency != null && (
        <p>Variasi pace per km {numberLabel(stats.consistency)}%. Semakin kecil, semakin stabil.</p>
      )}
      {stats?.gap != null && (
        <p>
          Pace setara datar {clock(stats.gap)}/km · Estimasi kasar dari kemiringan GPS setiap 50 m. Keyakinan
          rendah di medan curam.
        </p>
      )}
      {run.cadence != null && <b>{numberLabel(run.cadence)} langkah/menit</b>}
      {run.climb != null && <b>Tanjakan {numberLabel(run.climb)} m</b>}
      {!!run.pulse?.length && (
        <>
          <p>
            {run.pulse.length} sampel detak ·{' '}
            {Math.round(run.pulse.reduce((n, x) => n + x[1], 0) / run.pulse.length)} dpm rata-rata
          </p>
          {data.maxHR ? (
            zonesOf(run.pulse, run.seconds, data.maxHR).map((s, i) => (
              <div key={i}>
                <div className="between">
                  <span>
                    Zona {i + 1} · {['<60%', '60–69%', '70–79%', '80–89%', '≥90%'][i]}
                  </span>
                  <b>{clock(s)}</b>
                </div>
                <progress aria-label={'Zona ' + (i + 1)} max={run.seconds} value={s} />
              </div>
            ))
          ) : (
            <p>Isi detak maksimum di Anda → Progres untuk melihat lima zona.</p>
          )}
        </>
      )}
      {android && !data.demo && (
        <details>
          <summary>Health Connect</summary>
          <label className="field">
            Jam mulai setempat
            <input type="time" value={time} onChange={(e) => set(e.target.value)} />
          </label>
          <p>
            Gunakan rentang waktu sesi untuk membaca detak, langkah dan kenaikan elevasi dari sumber yang
            diizinkan. Periksa waktu jika ada jeda.
          </p>
          <button
            className="button secondary"
            disabled={!time || busy}
            onClick={() => load(() => session('read'))}
          >
            Ambil data sensor
          </button>
          {!run.healthSource && (
            <details>
              <summary>Salin sesi ke Health Connect</summary>
              <p>
                Tulis waktu dan jarak tanpa GPS. Aplikasi lain yang Anda izinkan dapat membacanya. Periksa
                duplikat dari jam. Pengiriman ulang memperbarui salinan Tempo.
              </p>
              <button
                className="button primary"
                disabled={!time || busy}
                onClick={() => load(() => session('write'))}
              >
                Kirim waktu dan jarak
              </button>
            </details>
          )}
          {feedback}
        </details>
      )}
    </section>
  )
}
