import { z } from 'zod'
import type { Point } from './model'

export const coachSchema=z.object({
  eco:z.boolean().optional(),amoled:z.boolean().optional(),
  drink:z.int().min(0).max(240).optional(),fuel:z.int().min(0).max(240).optional(),
  audio:z.boolean(), autoPause:z.boolean(), pacer:z.boolean(),
  interval:z.union([z.literal(0),z.literal(500),z.literal(1000)]),
  goal:z.int().min(100).max(150000), pace:z.int().min(120).max(1800),
  run:z.int().min(0).max(3600), walk:z.int().min(0).max(1800),
}).refine(c=>(c.run===0)===(c.walk===0))
export type Coach=z.infer<typeof coachSchema>

export function comparePace(seconds:number, metres:number, target:number, goal:number) {
  const delta=Math.round(seconds-metres*target/1000)
  return {
    delta, virtual:seconds*1000/target, ahead:Math.round(metres-seconds*1000/target),
    estimate:metres>=30 ? (metres>=goal ? seconds : seconds*goal/metres) : undefined,
  }
}

export function intervalAt(seconds:number,c:Coach) {
  if(!c.run || !c.walk) return
  const offset=Math.floor(seconds)%(c.run+c.walk)
  return offset<c.run ? {name:'Lari',left:c.run-offset} : {name:'Jalan',left:c.run+c.walk-offset}
}

export function currentPace(points:Point[],seconds:number) {
  const last=points.at(-1)
  if(!last || seconds-last[2]>12) return
  let start=last
  for(let i=points.length-2;i>=0 && points[i][4]===last[4];i--) {
    start=points[i]
    if(last[2]-start[2]>=30) break
  }
  if(last[3]-start[3]<10 || last[2]<=start[2]) return
  return (last[2]-start[2])*1000/(last[3]-start[3])
}
