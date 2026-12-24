import { memo, useState } from 'react'
import { Flag } from 'lucide-react'
import { clock, parseClock } from '../domain/date'
import { racePlanSchema, type AppData, type RacePlan } from '../domain/model'
import { fiveKAt, predict } from '../domain/plan'
import { marks, raceSplits, remainingAt } from '../domain/racePlan'

const asTime = (s: number) => clock(s, true)
function duration(value: string) {
  return /^\d{1,2}:[0-5]\d:[0-5]\d$/.test(value) ? parseClock(value) : NaN
}

function RaceCheck({ plan, cot }: { plan: RacePlan; cot: number }) {
  const [index, select] = useState(0)
  const [time, setTime] = useState('')
  const result = remainingAt(plan, cot, index, duration(time))
  return (
    <details className="race-check">
      <summary>Cek waktu di lintasan</summary>
      <p>
        Masukkan waktu sejak start sesuai acuan panitia, termasuk jeda. Gunakan saat berhenti di tempat aman.
      </p>
      <div className="race-inputs">
        <label className="field">
          Titik jarak
          <select
            value={index}
            onChange={(e) => {
              select(+e.target.value)
              setTime('')
            }}
          >
            {marks.slice(0, -1).map((km, i) => (
              <option key={km} value={i}>
                {km} km
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Waktu berlalu
          <input value={time} onChange={(e) => setTime(e.target.value)} placeholder="0:50:00" maxLength={8} />
        </label>
      </div>
      {time && (
        <div role="status" className="race-feedback">
          {result ? (
            <>
              <strong>
                {result.difference === 0
                  ? 'Tepat sesuai target'
                  : clock(Math.abs(result.difference)) +
                    (result.difference > 0 ? ' lebih lambat' : ' lebih cepat')}
              </strong>
              <p>
                Jika sisa rencana diikuti,{' '}
                {result.margin > 0
                  ? 'cadangan ' + clock(result.margin)
                  : result.margin === 0
                    ? 'finis tepat di batas waktu'
                    : 'melewati batas ' + clock(-result.margin)}
                .
              </p>
              <p>
                {result.pace >= 150
                  ? 'Untuk finis sebelum batas waktu, rata-rata sisa perjalanan perlu ' +
                    clock(result.pace) +
                    '/km atau lebih cepat, di luar sisa jeda.'
                  : 'Waktu tersisa terlalu sempit. Ikuti arahan panitia.'}{' '}
                Jangan memaksakan diri.
              </p>
            </>
          ) : (
            'Isi waktu positif dalam format JJ:MM:DD.'
          )}
        </div>
      )}
    </details>
  )
}

export const RaceStrategy = memo(function RaceStrategy({
  data,
  today,
  save,
}: {
  data: AppData
  today: string
  save: (next: AppData) => Promise<boolean>
}) {
  const cot = data.profile.cot
  const estimate = Math.round(predict(fiveKAt(data, today)))
  const [time, setTime] = useState(asTime(data.racePlan?.target ?? Math.max(3600, cot - 300)))
  const [minutes, setMinutes] = useState(String((data.racePlan?.stops ?? 0) / 60))
  const [gentle, setGentle] = useState(data.racePlan?.gentle ?? true)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const plan = racePlanSchema.safeParse({
    target: duration(time),
    stops: minutes.trim() === '' ? NaN : Number(minutes) * 60,
    gentle,
  }).data
  const margin = plan ? cot - plan.target : 0
  const busy = status === 'saving'
  return (
    <section className="panel race-plan" id="strategi">
      <div className="recovery-title">
        <Flag size={19} /> Strategi lomba
      </div>
      <h2>Rencana 21,1 km</h2>
      <p>
        Prediksi dari waktu 5 km terakhir <strong>{asTime(estimate)}</strong>. Pilih target sesuai latihanmu.
      </p>
      <form
        onChange={() => setStatus('idle')}
        onSubmit={async (e) => {
          e.preventDefault()
          if (!plan || busy) return
          setStatus('saving')
          try {
            setStatus((await save({ ...data, racePlan: plan })) ? 'saved' : 'error')
          } catch {
            setStatus('error')
          }
        }}
      >
        <div className="race-inputs">
          <label className="field">
            Target finis
            <input
              disabled={busy}
              required
              value={time}
              maxLength={8}
              placeholder="3:25:00"
              onChange={(e) => setTime(e.target.value)}
            />
          </label>
          <label className="field">
            Jeda (menit)
            <input
              disabled={busy}
              required
              type="number"
              inputMode="numeric"
              min="0"
              max="30"
              step="1"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
          </label>
        </div>
        <label className="field">
          Strategi pace
          <select
            disabled={busy}
            value={gentle ? 'gentle' : 'even'}
            onChange={(e) => setGentle(e.target.value === 'gentle')}
          >
            <option value="gentle">5 km pertama lebih santai</option>
            <option value="even">Pace merata</option>
          </select>
        </label>
        {!plan ? (
          <p role="alert">Gunakan JJ:MM:DD untuk target, jeda 0–30 menit, dan waktu bergerak minimal 1 jam.</p>
        ) : (
          <>
            <div className="race-feedback" aria-live="polite">
              <strong>
                {margin > 0
                  ? 'Cadangan ' + clock(margin)
                  : margin < 0
                    ? 'Melewati batas ' + clock(-margin)
                    : 'Tanpa cadangan waktu'}
              </strong>
              {plan.target < estimate && (
                <p>
                  Target lebih cepat dari prediksi. Sesuaikan dengan kemampuanmu dan jangan mengejar waktu saat
                  nyeri.
                </p>
              )}
            </div>
            <table aria-label="Target kumulatif">
              <thead>
                <tr>
                  <th>Jarak</th>
                  <th>Pace/km</th>
                  <th>Waktu total</th>
                </tr>
              </thead>
              <tbody>
                {raceSplits(plan).map((s, i) => (
                  <tr key={s.km}>
                    <th scope="row">{i === 4 ? 'Finis' : s.km + ' km'}</th>
                    <td>{clock(s.pace)}</td>
                    <td>{asTime(s.elapsed)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Pace berlaku untuk tiap segmen. Waktu total mencakup jeda yang dibagi rata di empat titik 5 km.
              Periksa batas waktu resmi tiap pos dari panitia.
            </p>
          </>
        )}
        <button className="button primary" disabled={!plan || busy}>
          {busy ? 'Menyimpan…' : 'Simpan strategi'}
        </button>
        {status === 'saved' && <p role="status">Strategi tersimpan di perangkat.</p>}
        {status === 'error' && <p role="alert">Strategi belum tersimpan. Coba lagi.</p>}
      </form>
      {plan && <RaceCheck plan={plan} cot={cot} />}
    </section>
  )
})
