import { useCallback, useEffect, useRef, useState } from 'react'
import { useInView } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { trainingRules, type TrainingConfig } from '../domain/config'
import { strengthCatalog, type StrengthId } from '../domain/strength'

function Figure({ exercise, reduced, playing, toggle, pause }: {
  exercise: StrengthId; reduced: boolean; playing: boolean; toggle: () => void; pause: () => void
}) {
  const figure = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const visible = useInView(figure, { amount: 0.25 })
  const [source, setSource] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [retryFormat, setRetryFormat] = useState(false)
  const base = import.meta.env.BASE_URL + 'strength/' + exercise
  const label = 'Peragaan ' + strengthCatalog[exercise].name
  const playbackError = useCallback(() => {
    if (retryFormat) {
      setFailed(true)
    } else {
      setSource(undefined)
      setRetryFormat(true)
    }
  }, [retryFormat])

  useEffect(() => {
    if (reduced) return
    const controller = new AbortController()
    let objectUrl: string | undefined
    const player = video.current
    const options = player?.canPlayType('video/mp4; codecs="avc1.4D401E"')
      ? [{ type: 'video/mp4', ext: 'mp4' }, { type: 'video/webm', ext: 'webm' }]
      : [{ type: 'video/webm', ext: 'webm' }, { type: 'video/mp4', ext: 'mp4' }]

    async function load() {
      for (const { type, ext } of retryFormat ? options.slice(1) : options) {
        try {
          const response = await fetch(base + '.' + ext, { signal: controller.signal })
          if (!response.ok) continue
          const bytes = await response.arrayBuffer()
          if (controller.signal.aborted) return
          objectUrl = URL.createObjectURL(new Blob([bytes], { type }))
          setSource(objectUrl)
          return
        } catch {
          if (controller.signal.aborted) return
        }
      }
      setFailed(true)
    }

    void load()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [base, reduced, retryFormat])

  useEffect(() => {
    const player = video.current
    if (!player || !source) return
    if (!visible || !playing) {
      player.pause()
      return
    }
    player.muted = true
    void player.play().catch((error: DOMException) => {
      if (error.name === 'NotAllowedError') pause()
      if (error.name === 'NotSupportedError') playbackError()
    })
  }, [source, playing, visible, pause, playbackError])

  return <div className="strength-visual" ref={figure}>
    {reduced || failed ? <img className="strength-figure" src={base + '.webp'} alt={label} width={560} height={420} />
      : <video className="strength-figure" src={source} poster={base + '.webp'} ref={video} muted loop playsInline preload="metadata"
        width={560} height={420} role="img" aria-label={label} onError={playbackError} />}
    {reduced ? <small>Pratinjau statis</small> : failed ? <small>Video gagal dimuat. Ikuti petunjuk gerakan.</small>
      : <button type="button" className="button secondary small" disabled={!source} onClick={toggle}>
        {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Jeda animasi' : 'Putar animasi'}
      </button>}
  </div>
}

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
      <Figure key={active + String(reduced)} exercise={active} reduced={reduced} playing={playing} toggle={() => setPlaying(value => !value)} pause={pause} />
      <div className="strength-steps">
        <h3>{movement.name}</h3>
        <p>{rules.strengthSets} set · {repetitions}{movement.eachSide ? ' per sisi' : ''}</p>
        <ol>{movement.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
      </div>
    </div>
  </div>
}
