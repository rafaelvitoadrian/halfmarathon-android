import { useEffect, useRef, useState } from 'react'
import { animate, motion, useInView, useMotionValue, useTransform, type MotionValue } from 'framer-motion'
import { Pause, Play } from 'lucide-react'
import { strengthDemoMotion } from '../animation'
import { trainingRules, type TrainingConfig } from '../domain/config'
import { strengthCatalog, type StrengthId } from '../domain/strength'

type Point = readonly [number, number]
type Pose = readonly [head: Point, neck: Point, hip: Point, elbow: Point, hand: Point, knee: Point, ankle: Point, toe: Point, otherKnee: Point, otherAnkle: Point, otherToe: Point]
type Movement = readonly [Pose, Pose]

const floor = 152
const stepFrames: Record<StrengthId, Movement> = {
  squat: [
    [[104,38],[101,51],[97,91],[115,67],[132,62],[100,119],[102,145],[115,149],[92,118],[90,144],[103,149]],
    [[119,57],[111,68],[84,108],[128,78],[146,69],[115,111],[102,145],[115,149],[105,111],[90,144],[103,149]],
  ],
  lunge: [
    [[101,38],[100,51],[98,90],[109,70],[107,89],[123,117],[137,145],[151,149],[77,115],[61,142],[74,149]],
    [[112,52],[109,64],[107,103],[119,82],[117,102],[139,112],[137,145],[151,149],[79,138],[61,142],[74,149]],
  ],
  'calf-raise': [
    [[103,37],[100,50],[96,91],[111,69],[112,86],[101,119],[102,146],[117,149],[91,117],[89,145],[104,149]],
    [[107,29],[104,42],[100,82],[116,61],[116,78],[105,112],[107,137],[117,149],[96,110],[94,136],[104,149]],
  ],
  'glute-bridge': [
    [[50,138],[64,139],[104,141],[79,145],[93,147],[133,107],[154,145],[169,149],[126,110],[147,144],[161,149]],
    [[50,138],[64,138],[106,116],[79,143],[93,147],[134,107],[154,145],[169,149],[127,110],[147,144],[161,149]],
  ],
  plank: [
    [[65,118],[79,125],[121,137],[79,146],[58,148],[145,141],[167,145],[175,150],[141,143],[160,145],[170,150]],
    [[65,114],[79,120],[122,129],[79,146],[58,148],[146,135],[167,145],[175,150],[142,137],[160,145],[170,150]],
  ],
}

type Bone = readonly [start: number, end: number, width: number, back?: boolean]
const bones: Bone[] = [
  [2, 8, 6, true], [8, 9, 5, true], [9, 10, 4, true],
  [1, 2, 11], [2, 5, 8], [5, 6, 6], [6, 7, 5],
  [1, 3, 6], [3, 4, 5], [0, 1, 5],
]

function position(progress: number, first: Point, second: Point): Point {
  return [first[0] + (second[0] - first[0]) * progress, first[1] + (second[1] - first[1]) * progress]
}

function BoneLine({ bone, frames, progress }: { bone: Bone; frames: Movement; progress: MotionValue<number> }) {
  const [start, end, width, back] = bone
  const transform = useTransform(progress, current => {
    const [x, y] = position(current, frames[0][start], frames[1][start])
    const [toX, toY] = position(current, frames[0][end], frames[1][end])
    const angle = Math.atan2(toY - y, toX - x) * 180 / Math.PI
    const length = Math.hypot(toX - x, toY - y)
    return 'translate(' + x + 'px,' + y + 'px) rotate(' + angle + 'deg) scaleX(' + length + ')'
  })

  return <motion.g style={{ transform }}>
    <line x1="0" y1="0" x2="1" y2="0" strokeWidth={width} vectorEffect="non-scaling-stroke"
      strokeLinecap="round" className={back ? 'strength-limb-back' : 'strength-limb'} />
  </motion.g>
}

function Figure({ exercise, playing }: { exercise: StrengthId; playing: boolean }) {
  const figure = useRef<SVGSVGElement>(null)
  const visible = useInView(figure, { amount: 0.25 })
  const progress = useMotionValue(playing ? 0 : 1)
  const frames = stepFrames[exercise]
  const head = useTransform(progress, current => {
    const [x, y] = position(current, frames[0][0], frames[1][0])
    return 'translate(' + x + 'px,' + y + 'px)'
  })
  useEffect(() => {
    if (!playing || !visible) return
    const controls = animate(progress, [0, 1, 0], strengthDemoMotion)
    return () => controls.stop()
  }, [playing, progress, visible])

  return <svg ref={figure} className="strength-figure" viewBox="0 0 215 173" role="img" aria-label={'Peragaan ' + strengthCatalog[exercise].name} data-playing={playing && visible}>
    <ellipse cx="108" cy="152" rx="72" ry="9" className="strength-shadow" />
    <circle cx="108" cy="87" r="58" className="strength-halo" />
    <path d={'M24 ' + floor + 'H191'} className="strength-floor" />
    {bones.map(bone => <BoneLine key={bone[1]} bone={bone} frames={frames} progress={progress} />)}
    <motion.circle cx="0" cy="0" r="9" className="strength-head" style={{ transform: head }} />
  </svg>
}

export function StrengthGuide({ training, reduced }: { training: TrainingConfig; reduced: boolean }) {
  const rules = trainingRules(training)
  const [selected, setSelected] = useState<StrengthId>()
  const [playing, setPlaying] = useState(training.strengthMotion && !reduced)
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
      <div className="strength-visual">
        <Figure key={active} exercise={active} playing={playing && !reduced} />
        {reduced ? <small>Pratinjau statis</small>
          : <button type="button" className="button secondary small" onClick={() => setPlaying(value => !value)}>
            {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? 'Jeda animasi' : 'Putar animasi'}
          </button>}
      </div>
      <div className="strength-steps">
        <h3>{movement.name}</h3>
        <p>{rules.strengthSets} set · {repetitions}{movement.eachSide ? ' per sisi' : ''}</p>
        <ol>{movement.instructions.map(instruction => <li key={instruction}>{instruction}</li>)}</ol>
      </div>
    </div>
  </div>
}
