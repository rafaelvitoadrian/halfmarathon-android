import { z } from 'zod'
import { apart } from './routes'
import type { Point } from './model'

export const cueSchema = z.object({ index:z.int().nonnegative(), text:z.string().min(1).max(180) })
export type Cue = z.infer<typeof cueSchema>
export type Coordinate = [number,number]
export const coordinate = (p:Point):Coordinate => [p[0]/1e5,p[1]/1e5]
const coordinates = z.tuple([z.number().min(-180).max(180),z.number().min(-85).max(85)])
const response = z.object({
  code:z.literal('Ok'),
  routes:z.array(z.object({legs:z.array(z.object({steps:z.array(z.object({
    geometry:z.object({ coordinates:z.array(coordinates).min(1) }),
    maneuver:z.object({type:z.string(),modifier:z.string().optional(),exit:z.number().optional()}),
    name:z.string()
  }))}))})).min(1)
})
function instruction(type:string, modifier?:string, exit?:number) {
  if (type==='arrive') return 'Tiba di tujuan'
  if (type==='depart') return 'Mulai mengikuti rute'
  if (exit && type.includes('roundabout')) return 'Di bundaran, ambil jalan keluar ke-'+exit
  return ({left:'Belok kiri',right:'Belok kanan','slight left':'Serong kiri','slight right':'Serong kanan',
    'sharp left':'Belok tajam ke kiri','sharp right':'Belok tajam ke kanan',uturn:'Putar balik'} as Record<string,string>)[modifier??''] ?? 'Lurus'
}

export function walkingRoute(raw:unknown) {
  const legs=response.parse(raw).routes[0].legs
  const points:Point[]=[], cues:Cue[]=[]
  let metres=0
  for (const [i,leg] of legs.entries()) for (const step of leg.steps) {
    const m=step.maneuver
    const coords=step.geometry.coordinates
    let index=0
    for (const [j,[lon,lat]] of coords.entries()) {
      const prev=points.at(-1)
      const point:Point=[Math.round(lat*1e5),Math.round(lon*1e5),0,0,1]
      if (!prev || prev[0]!==point[0] || prev[1]!==point[1]) {
        if (prev) metres+=apart(prev,point)
        point[3]=Math.round(metres)
        points.push(point)
      }
      if (!j) index=points.length-1
    }
    if (m.type==='depart' && i>0) continue
    const action = m.type==='arrive' && i<legs.length-1 ? 'Lewati titik antara' : instruction(m.type,m.modifier,m.exit)
    cues.push({index,text:(action+(step.name?' · '+step.name:'')).slice(0,180)})
  }
  if (points.length<2 || points.length>18000 || metres<10 || metres>150000 || cues.length>2000) throw Error('Rute di luar batas')
  return {points,cues}
}

export function bends(track:Point[]):Cue[] {
  const result:Cue[]=[]
  let before=0,after=1,last=-40
  for (let i=1;i<track.length-1;i++) {
    const b=track[i]
    while (before+1<i && track[before+1][3]<=b[3]-22) before++
    while (after<track.length-1 && track[after][3]<b[3]+22) after++
    const a=track[before],c=track[after]
    if (a[4]!==c[4] || b[3]-a[3]<15 || c[3]-b[3]<15 || b[3]-last<35) continue
    const heading=(p:Point,q:Point)=>Math.atan2((q[1]-p[1])*Math.cos(b[0]*Math.PI/18000000),q[0]-p[0])
    const angle=((heading(b,c)-heading(a,b))*180/Math.PI+540)%360-180
    if (Math.abs(angle)<48) continue
    result.push({index:i,text:Math.abs(angle)>150?'Putar balik':angle>0?'Belok kanan':'Belok kiri'})
    last=b[3]
  }
  result.push({index:track.length-1,text:'Tiba di tujuan'})
  return result
}

export function directions(track:Point[], cues:Cue[], here:Point, previous?:number) {
  let distance=Infinity, progress=0, score=Infinity
  const cos=Math.cos(here[0]*Math.PI/18000000)
  for (let i=1;i<track.length;i++) {
    const a=track[i-1],b=track[i]
    if (a[4]!==b[4]) continue
    const x=(a[1]-here[1])*cos,y=a[0]-here[0],dx=(b[1]-a[1])*cos,dy=b[0]-a[0]
    const part=Math.min(1,Math.max(0,-(x*dx+y*dy)/(dx*dx+dy*dy||1)))
    const away=Math.hypot(x+part*dx,y+part*dy)*1.112
    const along=a[3]+(b[3]-a[3])*part
    const cost=away+Math.min(20,Math.abs(along-(previous??0))*.08)
    if (cost<score) {score=cost; distance=away; progress=along}
  }
  if (distance>35) return {progress:previous, text:'Di luar rute', metres:Math.round(distance),key:'away'}
  const next=cues.find(c=>track[c.index][3]>progress+4)
  if (!next || track.at(-1)![3]-progress<=10) return {progress,text:'Tiba di tujuan',metres:0,key:'end'}
  const metres=Math.round(track[next.index][3]-progress)
  return {progress,text:next.text,metres,key:String(next.index)}
}
