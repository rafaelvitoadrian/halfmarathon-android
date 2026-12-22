import type { Point } from './model'

export function apart(a: Point,b: Point) {
  return Math.hypot(a[0]-b[0],(a[1]-b[1])*Math.cos(a[0]*Math.PI/18000000))*1.112
}

// Compare positions along the course, not just start and finish gates.
export function segmentTime(reference: Point[], track: Point[]) {
  const start = reference[0], end = reference.at(-1)!
  const distance = end[3]-start[3]
  if (distance < 100 || start[4] !== end[4]) return
  let best: number | undefined
  for (let i=0;i<track.length;i++) {
    const a = track[i]
    if (apart(a,start)>18) continue
    if (i+1<track.length && apart(track[i+1],start)<apart(a,start)) continue
    if (i && apart(track[i-1],start)<=apart(a,start)) continue
    let j=i, valid=true
    const steps = Math.min(reference.length-1,Math.max(12,Math.ceil(distance/30)))
    for (let k=1;k<=steps;k++) {
      const ref = reference[Math.round(k*(reference.length-1)/steps)]
      const goal = a[3]+ref[3]-start[3]
      while (j+1<track.length && track[j+1][4]===a[4] && track[j+1][3]<=goal) j++
      if (Math.abs(track[j][3]-goal)<1 && apart(track[j],ref)>30) { valid=false; break }
      let closest = j
      while (j+1<track.length && track[j+1][4]===a[4] && track[j+1][3]<=goal+Math.min(40,distance*.08)
        && apart(track[j+1],ref)<apart(track[j],ref)) closest=++j
      if (Math.abs(track[closest][3]-goal)>Math.min(40,distance*.08) || apart(track[closest],ref)>(k===steps?18:30)) {
        valid=false
        break
      }
    }
    const time=track[j][2]-a[2]
    if (valid && time>0 && (best===undefined || time<best)) best=time
  }
  return best
}

export function splits(track: Point[]) {
  const times:number[] = []
  let previous=0
  for (let i=1;i<track.length;i++) {
    const a=track[i-1], b=track[i]
    const next=(times.length+1)*1000
    if (b[3]<next || b[3]===a[3]) continue
    const crossing=Math.round(a[2]+(b[2]-a[2])*(next-a[3])/(b[3]-a[3]))
    times.push(crossing-previous)
    previous=crossing
  }
  return times
}

// Estimate the fastest continuous window ending at a recorded point.
// The left cursor only advances, keeping each distance scan linear.
export function bestWindow(track: Point[], metres: number) {
  if (track.at(-1)![3] < metres) return
  let left=0, best=Infinity
  for (let right=1; right<track.length; right++) {
    const finish=track[right]
    const target=finish[3]-metres
    if (target<0) continue
    while (left+1<right && track[left+1][3]<=target) left++
    const a=track[left], b=track[left+1]
    if (a[4]!==finish[4] || b[3]===a[3]) continue
    const seconds=finish[2]-a[2]-(target-a[3])/(b[3]-a[3])*(b[2]-a[2])
    if (seconds>0) best=Math.min(best,seconds)
  }
  return Number.isFinite(best) ? Math.round(best) : undefined
}
