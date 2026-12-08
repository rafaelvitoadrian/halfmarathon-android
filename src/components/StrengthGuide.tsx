import { useCallback, useState } from 'react'
import { trainingRules, type TrainingConfig } from '../domain/config'
import { cooldownIds, warmupIds, strengthIds, strengthCatalog, type MovementId } from '../domain/strength'
import StrengthViewer from './StrengthViewer'

export function StrengthGuide({ training, reduced }: { training: TrainingConfig; reduced: boolean }) {
  const rules = trainingRules(training)
  const [selected, setSelected] = useState<MovementId>()
  const [group, setGroup] = useState<'strength' | 'warmup' | 'cooldown'>('strength')
  const [playing, setPlaying] = useState(training.strengthMotion && !reduced)
  const pause = useCallback(() => setPlaying(false), [])
  const choices: readonly MovementId[] = group === 'warmup' ? warmupIds : group === 'cooldown' ? cooldownIds : strengthIds
  const active = selected && choices.includes(selected) ? selected : choices[0]
  if (!active) return null

  const movement = strengthCatalog[active]
  const repetitions = movement.timed ? rules.plankSeconds + ' detik' : rules.strengthReps + ' repetisi'
  return <div className="strength-guide">
    <div className="strength-movements" role="group" aria-label="Kelompok gerakan">
      {(['strength', 'warmup', 'cooldown'] as const).map((id, index) => <button key={id} className="button secondary small" aria-pressed={group === id} onClick={() => { setGroup(id); setPlaying(training.strengthMotion && !reduced) }}>{['Kekuatan (8)', 'Sebelum lari (3)', 'Setelah lari (2)'][index]}</button>)}
    </div>
    <p>{group === 'warmup' ? 'Awali dengan jalan 3–5 menit. Lakukan gerakan dinamis dengan jangkauan nyaman, lalu mulai lari pelan.' : group === 'cooldown' ? 'Jalan santai 5–10 menit setelah lari. Peregangan bersifat opsional; tahan nyaman tanpa memantul.' : 'Pilih gerakan di Pengaturan untuk menyesuaikan sesi kekuatan. Mulai dengan gerakan terkontrol.'} Hentikan gerakan bila timbul nyeri, pusing, atau rasa tidak nyaman.</p>
    <div className="strength-movements" role="group" aria-label="Pilih gerakan">
      {choices.map(exercise => <button key={exercise} type="button" className="button secondary small" aria-pressed={exercise === active}
        onClick={() => { setSelected(exercise); setPlaying(training.strengthMotion && !reduced) }}>{strengthCatalog[exercise].name}</button>)}
    </div>
    <div className="strength-instruction">
      <StrengthViewer key={active + String(reduced)} exercise={active} reduced={reduced} playing={playing}
        toggle={() => setPlaying(value => !value)} pause={pause} />
      <div className="strength-steps">
        <h3>{movement.name}</h3>
        {group === 'strength' && <p className="movement-schedule">{training.exercises.includes(active as typeof training.exercises[number]) ? 'Dipilih dalam sesi Anda' : 'Pilihan tambahan. Aktifkan di Pengaturan untuk memasukkannya ke sesi.'}</p>}
        {(group === 'cooldown' || active === 'single-leg-balance') && <p>Animasi menunjukkan cara masuk dan keluar posisi. Saat latihan, tahan sesuai durasi di bawah; jangan memantul.</p>}
        <p>{movement.dose ?? `${rules.strengthSets} set · ${repetitions}${movement.eachSide ? ' per sisi' : ''}`}</p>
        <ol>{movement.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
      </div>
    </div>
  </div>
}
