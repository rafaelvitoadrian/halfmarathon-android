import { useMemo } from 'react'
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { dateLabel, numberLabel } from '../domain/date'
import type { JournalPage } from '../domain/community'
import { fitness } from '../domain/performance'
import { useRequest, persist } from './Performance'
export function Trends({ data, today, save }: JournalPage) {
  const { series, current, previous, count, spike, easy } = useMemo(
    () => fitness(data.runs, today, data.maxHR),
    [data.runs, today, data.maxHR],
  )
  const latest = series.at(-1)!
  const { busy, load, feedback } = useRequest()
  return (
    <section className="panel atlas-box v3">
      <h2>Kebugaran & pemulihan</h2>
      {count ? (
        <>
          <dl className="run-numbers">
            {[
              ['Kebugaran', latest.fitness],
              ['Kelelahan', latest.fatigue],
              ['Kesegaran', latest.fresh],
            ].map(([name, n]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{numberLabel(+n, 1)}</dd>
              </div>
            ))}
          </dl>
          <div style={{ height: 155 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <XAxis
                  dataKey="date"
                  tickFormatter={dateLabelShort}
                  minTickGap={32}
                  tick={{ fontSize: 11, fill: 'var(--muted)' }}
                />
                <Tooltip
                  contentStyle={{ background: 'var(--surface)' }}
                  formatter={(n) => numberLabel(Number(n), 1)}
                />
                <Line
                  name="Kebugaran"
                  type="monotone"
                  strokeWidth={2.5}
                  dataKey="fitness"
                  stroke="var(--accent)"
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  name="Kelelahan"
                  strokeWidth={2}
                  dataKey="fatigue"
                  stroke="var(--muted)"
                  strokeDasharray="4 3"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <small>42 hari · Oranye untuk kebugaran, garis putus-putus untuk kelelahan.</small>
          {easy !== undefined && (
            <>
              <b>{easy}% waktu mudah · 28 hari</b>
              <progress aria-label="Waktu mudah" value={easy} max={100} />
              <small>Zona 1–2 atau RPE 1–4. Acuan sekitar 80% dari waktu terukur.</small>
            </>
          )}
        </>
      ) : (
        <p>Isi RPE atau lengkapi detak jantung untuk melihat tren.</p>
      )}
      <h3>Evaluasi 7 hari</h3>
      <p>
        {numberLabel(current)} km dibanding {numberLabel(previous)} km sebelumnya.{' '}
        {spike
          ? 'Kenaikan melebihi 10%. Tahan penambahan jarak dan prioritaskan pemulihan.'
          : current
            ? 'Ikuti jadwal dan cek kesiapan sebelum sesi berikutnya.'
            : 'Belum ada lari minggu ini.'}
      </p>
      <details>
        <summary>Cara membaca estimasi</summary>
        <p>
          Beban relatif memakai menit × RPE. Jika detak tersedia minimal 70% sesi, tiap menit di zona 1–5
          berbobot 1, 3, 5, 7, 9. Kebugaran dan kelelahan adalah rata-rata berbobot eksponensial 42 dan 7
          hari. Kesegaran adalah selisihnya. Hari kosong dihitung nol. Keyakinan rendah bila jurnal tidak
          lengkap. Ini bukan penilaian medis.
        </p>
      </details>
      <form
        className="v3"
        onSubmit={(e) => {
          e.preventDefault()
          const maxHR = Number(new FormData(e.currentTarget).get('bpm')) || undefined
          void load(() => persist({ ...data, maxHR }, save))
        }}
      >
        <label className="field">
          Detak maksimum pribadi (dpm)
          <input
            type="number"
            name="bpm"
            min={100}
            max={240}
            defaultValue={data.maxHR}
            placeholder="Isi jika sudah diketahui"
          />
        </label>
        <button className="button secondary" disabled={busy}>
          Simpan zona detak
        </button>
        {feedback}
      </form>
    </section>
  )
}
const dateLabelShort = (d: string) => dateLabel(d)
