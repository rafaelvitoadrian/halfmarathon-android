import { useCallback, useState } from 'react'
import { trainingRules, type TrainingConfig } from '../domain/config'
import { strengthCatalog, type StrengthId } from '../domain/strength'
import StrengthViewer from './StrengthViewer'

export function StrengthGuide({ training, reduced }: { training: TrainingConfig; reduced: boolean }) {
  const rules = trainingRules(training)
  const [selected, setSelected] = useState<StrengthId>()
  const [playing, setPlaying] = useState(training.strengthMotion && !reduced)
  const pause = useCallback(() => setPlaying(false), [])
  const active = selected && training.exercises.includes(selected) ? selected : training.exercises[0]
  if (!active) return null

  const movement = strengthCatalog[active]
  const repetitions = movement.timed ? rules.plankSeconds + ' detik' : rules.strengthReps + ' repetisi'
  return <div className="strength-guide">
    <div className="strength-movements" role="group" aria-label="Pilih gerakan">
      {training.exercises.map(exercise => <button key={exercise} type="button" className="button secondary small" aria-pressed={exercise === active}
        onClick={() => setSelected(exercise)}>{strengthCatalog[exercise].name}</button>)}
    </div>
    <div className="strength-instruction">
      <StrengthViewer key={active + String(reduced)} exercise={active} reduced={reduced} playing={playing}
        toggle={() => setPlaying(value => !value)} pause={pause} />
      <div className="strength-steps">
        <h3>{movement.name}</h3>
        <p>{rules.strengthSets} set · {repetitions}{movement.eachSide ? ' per sisi' : ''}</p>
        <ol>{movement.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
      </div>
    </div>
  </div>
}
