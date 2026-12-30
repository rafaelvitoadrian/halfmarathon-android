import {Wellness} from './Performance'
import { useState } from 'react'
import { HeartPulse } from 'lucide-react'
import type { AppData, Run, Session } from '../domain/model'
import { advise, easyKm, recentRuns, reviewRun, saveCheck, type Check } from '../domain/recovery'
import { dateLabel, numberLabel } from '../domain/date'
import { Modal } from './ui'

const questions = [
  [
    'sleep',
    'Tidur semalam',
    [
      ['poor', 'Buruk'],
      ['fair', 'Cukup'],
      ['good', 'Nyenyak'],
    ],
  ],
  [
    'energy',
    'Energi sekarang',
    [
      ['low', 'Rendah'],
      ['normal', 'Sedang'],
      ['high', 'Tinggi'],
    ],
  ],
  [
    'body',
    'Kondisi tubuh',
    [
      ['pain', 'Nyeri'],
      ['stiff', 'Kaku'],
      ['fine', 'Nyaman'],
    ],
  ],
] as const
const labels = { plan: 'Ikuti jadwal', easy: 'Kurangi intensitas', rest: 'Utamakan istirahat' }

export function Recovery({
  data,
  today,
  session,
  advice,
  done,
  save,
}: {
  data: AppData
  today: string
  session?: Session
  advice?: ReturnType<typeof advise>
  done: boolean
  save: (next: AppData) => Promise<boolean>
}) {
  const check = data.readiness?.find((c) => c.date === today)
  const [draft, edit] = useState<Partial<Check>>()
  const [busy, wait] = useState(false)
  const [error, report] = useState(false)
  const runs = recentRuns(data.runs, today)
  const changeable = session && !done && session.kind !== 'race'
  const skipped = !!session && data.skipped.includes(session.id)
  const light = session && check?.easyId === session.id
  const history = [...(data.readiness ?? [])]
    .filter((c) => c.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7)
  async function commit(next: AppData) {
    if (busy) return
    wait(true)
    try {
      const ok = await save(next)
      report(!ok)
      if (ok) edit(undefined)
    } finally {
      wait(false)
    }
  }
  const failure = error && <p role="alert">Belum tersimpan. Coba lagi.</p>
  return (
    <section className="panel recovery">
      <div className="recovery-title">
        <HeartPulse size={21} /> Pelatih harian
      </div>
      <Wellness data={data} today={today} save={save}/>
      <h2>{advice ? labels[advice.mode] : 'Bagaimana kondisimu hari ini?'}</h2>
      <p aria-live="polite">{advice?.reason ?? 'Cek tidur, energi, dan kondisi tubuh sebelum berlatih.'}</p>
      {runs.length > 0 && (
        <small>
          7 hari terakhir · {runs.length} sesi ·{' '}
          {numberLabel(
            runs.reduce((sum, r) => sum + r.km, 0),
            2,
          )}{' '}
          km
        </small>
      )}
      {changeable && check && session && (
        <>
          {skipped ? (
            <button
              className="text-button"
              disabled={busy}
              onClick={() => commit({ ...data, skipped: data.skipped.filter((id) => id !== session.id) })}
            >
              Batalkan lewati sesi
            </button>
          ) : (
            <>
              {advice?.mode === 'rest' && (
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => commit({ ...data, skipped: [...data.skipped, session.id] })}
                >
                  Istirahat dan lewati sesi
                </button>
              )}
              {light ? (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => commit(saveCheck(data, { ...check, easyId: undefined }))}
                >
                  Kembalikan sesi semula
                </button>
              ) : (
                advice?.mode === 'easy' &&
                session.km > 0.5 && (
                  <button
                    className="button primary"
                    disabled={busy}
                    onClick={() => commit(saveCheck(data, { ...check, easyId: session.id }))}
                  >
                    Ganti ke lari santai {numberLabel(easyKm(session.km), 1)} km
                  </button>
                )
              )}
              {advice?.mode === 'easy' && session.kind === 'strength' && (
                <p>Kurangi jumlah set atau lewati latihan kekuatan bila belum nyaman.</p>
              )}
            </>
          )}
        </>
      )}
      <button
        className="button secondary readiness-open"
        disabled={busy}
        onClick={() => {
          report(false)
          edit(check ?? { date: today })
        }}
      >
        {check ? 'Ubah cek hari ini' : 'Cek kesiapan'}
      </button>
      {!draft && failure}
      {history.length > 0 && (
        <details>
          <summary>Riwayat cek kesiapan</summary>
          {history.map((c) => (
            <p key={c.date}>
              {dateLabel(c.date)} ·{' '}
              {questions.map(([key, , options]) => options.find(([id]) => id === c[key])?.[1]).join(' · ')}
            </p>
          ))}
        </details>
      )}
      {draft && (
        <Modal title="Cek kesiapan" close={() => edit(undefined)}>
          <form
            className="check-body"
            onSubmit={(e) => {
              e.preventDefault()
              if (draft.sleep && draft.body && draft.energy)
                void commit(
                  saveCheck(data, {
                    ...draft,
                    date: today,
                    sleep: draft.sleep,
                    energy: draft.energy,
                    body: draft.body,
                  }),
                )
            }}
          >
            {questions.map(([key, title, options]) => (
              <fieldset key={key}>
                <legend>{title}</legend>
                <div>
                  {options.map(([id, label]) => (
                    <label key={id}>
                      <input
                        type="radio"
                        required
                        name={key}
                        value={id}
                        checked={draft[key] === id}
                        onChange={() => edit({ ...draft, [key]: id })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <p>
              Saran berdasarkan jawabanmu dan riwayat lari. Konsultasikan keluhan medis dengan tenaga kesehatan.
            </p>
            {failure}
            <button className="button primary" disabled={busy || !draft.body || !draft.sleep || !draft.energy}>
              {busy ? 'Menyimpan…' : 'Simpan dan lihat saran'}
            </button>
          </form>
        </Modal>
      )}
    </section>
  )
}

export function RunReview({ run, session }: { run: Run; session?: Session }) {
  const review = reviewRun(run, session)
  return (
    <div className="run-review" role="status">
      <strong>Evaluasi lari · {numberLabel(run.km, 2)} km</strong>
      <p>{review.summary}</p>
      <p>{review.tip}</p>
    </div>
  )
}
