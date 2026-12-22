import { useMemo } from 'react'
import type { Point, Run } from '../domain/model'
import { clock, dateLabel, numberLabel } from '../domain/date'
import { segmentTime, splits } from '../domain/routes'

export function Trace({ track, guide = [], highlight = [] }: { track: Point[]; guide?: Point[]; highlight?: Point[] }) {
  const origin = guide[0] ?? track[0]
  if (!origin) return null
  const longitude = Math.cos(origin[0]*Math.PI/18000000)
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for (const points of [guide,track]) for (const p of points) {
    left=Math.min(left,p[1]); right=Math.max(right,p[1]); top=Math.max(top,p[0]); bottom=Math.min(bottom,p[0])
  }
  const scale=Math.min(290/Math.max(1,(right-left)*longitude),164/Math.max(1,top-bottom))
  const x=(p:Point)=>160+(p[1]-(left+right)/2)*scale*longitude
  const y=(p:Point)=>96-(p[0]-(top+bottom)/2)*scale
  function path(points:Point[]) {
    return points.map((p,i)=>(i && points[i-1][4]===p[4]?'L':'M')+x(p).toFixed(1)+' '+y(p).toFixed(1)).join('')
  }
  const last=track.at(-1)
  return <svg viewBox="0 0 320 192" className="route-map" role="img" aria-label="Lintasan dari titik awal ke posisi terakhir. Utara di atas.">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={path(guide)} stroke="var(--muted)" strokeDasharray="5 4" strokeWidth="4"/>
      <path d={path(track)} stroke="var(--text)" strokeWidth="3"/>
      <path d={path(highlight)} stroke="var(--accent)" strokeWidth="5"/>
    </g>
    <circle cx={x(origin)} cy={y(origin)} r="6" fill="var(--surface)" stroke="var(--text)" strokeWidth="3"/>
    {last && <circle cx={x(last)} cy={y(last)} r="6" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2"/>}
  </svg>
}

export function RouteView({ track, segment, setSegment, runs }: {
  track: Point[]; segment: Run['segment']; setSegment: (s: Run['segment'])=>void; runs: Run[]
}) {
  const times=useMemo(()=>splits(track),[track])
  const from=segment?.from ?? 0, to=segment?.to ?? track.length-1
  const valid=track[from][4]===track[to][4] && track[to][3]-track[from][3]>=100
  const selected=useMemo(()=>track.slice(from,to+1),[track,from,to])
  const matches=useMemo(()=>!segment || !valid ? [] : runs.flatMap(r=>{
    if (!r.track || r.track===track) return []
    const seconds=segmentTime(selected,r.track)
    return seconds ? [{seconds,id:r.id,date:r.date}] : []
  }).sort((a,b)=>a.seconds-b.seconds).slice(0,5),[selected,!!segment,valid,runs,track])
  return <div className="insights">
    <Trace track={track} highlight={segment?selected:[]}/>
    {times.length>0 && <details><summary>Waktu per kilometer</summary>{times.map((s,i)=><div className="insight-line" key={i}><span>Km {i+1}</span><b>{clock(s)}</b></div>)}</details>}
    {!segment ? <button type="button" className="button secondary" disabled={track.at(-1)![3]<100} onClick={()=>setSegment({name:'Segmen 1',from,to})}>Buat segmen</button> : <>
      <label className="field">Nama segmen<input required maxLength={60} value={segment.name} onChange={e=>setSegment({...segment,name:e.target.value})}/></label>
      <label className="field">Mulai · {numberLabel(track[from][3]/1000,2)} km<input type="range" min={0} max={to-1} value={from} onChange={e=>setSegment({...segment,from:+e.target.value})}/></label>
      <label className="field">Akhir · {numberLabel(track[to][3]/1000,2)} km<input type="range" min={from+1} max={track.length-1} value={to} onChange={e=>setSegment({...segment,to:+e.target.value})}/></label>
      {valid ? <><strong>{numberLabel((track[to][3]-track[from][3])/1000,2)} km · {clock(track[to][2]-track[from][2])}</strong>
        <p>{matches.length?'Waktu terbaik di lari lain dengan lintasan serupa (perkiraan GPS)':'Belum ada lintasan lain yang cocok.'}</p>
        {matches.map(m=><div className="insight-line" key={m.id}>{dateLabel(m.date)}<b>{clock(m.seconds)}</b></div>)}</> : <p>Pilih bagian sepanjang minimal 100 meter tanpa jeda.</p>}
      <button type="button" className="text-link" onClick={()=>setSegment(undefined)}>Hapus segmen</button>
    </>}
  </div>
}
