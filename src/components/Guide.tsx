import { useEffect,useMemo,useRef } from 'react'
import { ArrowUp, CornerUpLeft, CornerUpRight, Flag, Navigation } from 'lucide-react'
import { bends,directions,type Cue } from '../domain/navigation'
import type { Point } from '../domain/model'
import { numberLabel } from '../domain/date'

export function Guide({points,cues,position}:{points:Point[];cues?:Cue[];position?:Point}) {
  const steps=useMemo(()=>cues??bends(points),[points,cues])
  const previous=useRef<number|undefined>(undefined)
  const update=useMemo(()=>position?directions(points,steps,position,previous.current):undefined,[points,steps,position])
  useEffect(()=>{if(update) previous.current=update.progress},[update])
  const label=update?.text??'Ikuti rute'
  const Icon=update?.key==='away'?Navigation:update?.key==='end'?Flag:label.includes('kiri')?CornerUpLeft:label.includes('kanan')?CornerUpRight:ArrowUp
  return <>
    <div className="next-turn" role="status">
      <Icon size={32} aria-hidden="true" />
      <div><strong>{update && update.metres>0 ? (update.key==='away'?'Kembali ke jalur · ':'Dalam ')+update.metres+' m':!update?numberLabel(points.at(-1)![3]/1000,2)+' km':'Finis'}</strong>
      <div>{update?label:'Menunggu posisi GPS'}</div></div>
    </div>
    <details><summary>{cues?'Petunjuk jalan kaki':'Perkiraan belokan dari GPS'}</summary>
      <ol className="turn-list">{steps.map((step,i)=><li key={i}><b>{numberLabel(points[step.index][3]/1000,2)} km</b> {step.text}</li>)}</ol>
    </details>
  </>
}
