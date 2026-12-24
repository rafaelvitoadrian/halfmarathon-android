import { RACE_KM, type RacePlan } from './model'

export const marks = [5, 10, 15, 20, RACE_KM] as const

export function raceSplits(plan: RacePlan) {
  const moving = plan.target - plan.stops
  // Allow 3% more time per km for the opening 5 km, then distribute the balance evenly.
  const base = moving / (RACE_KM + (plan.gentle ? 0.15 : 0))
  return marks.map((km, i) => {
    const pace = plan.gentle && !i ? base * 1.03 : base
    const stopped = Math.round((plan.stops * Math.min(4, i + 1)) / 4)
    const elapsed = Math.round(base * (km + (plan.gentle ? 0.15 : 0))) + stopped
    return { km, elapsed, pace, stopped }
  })
}

export function remainingAt(plan: RacePlan, cot: number, index: number, elapsed: number) {
  const split = raceSplits(plan)[index]
  if (!split || split.km >= RACE_KM || !Number.isInteger(elapsed) || elapsed <= 0) return
  const left = RACE_KM - split.km
  const remaining = cot - elapsed - (plan.stops - split.stopped)
  return {
    difference: elapsed - split.elapsed,
    margin: cot - (plan.target + elapsed - split.elapsed),
    // One second under the cut-off, with conservative rounding to whole seconds per km.
    pace: Math.max(0, Math.floor((remaining - 1) / left)),
  }
}
