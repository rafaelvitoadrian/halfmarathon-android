import { addDays } from './date'
import { resultSchema,type Result } from './boardSchema'
export { nickname,type Result } from './boardSchema'
import type { AppData } from './model'
import { journal,weekStats } from './insights'

export function mine(data:AppData,today:string,week:string) {
  const end=addDays(week,6)
  const {days,records}=journal({...data,runs:data.runs.filter(r=>r.date>=week && r.date<=end),
    raceFinish:data.profile.race>=week && data.profile.race<=end?data.raceFinish:null},today)
  return {metres:Math.round(weekStats(days,week).km*1000),five:records.get(5)?.[0].seconds??null,ten:records.get(10)?.[0].seconds??null}
}
export function encodeResult(result:Result){
  const bytes=new TextEncoder().encode(JSON.stringify(resultSchema.parse(result)))
  return 'TEMPO1-'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_')
}
export function decodeResult(raw:string) {
  const code=raw.trim()
  if(!/^TEMPO1-[A-Za-z0-9_-]{1,1000}={0,2}$/.test(code)) throw Error()
  const bytes=Uint8Array.from(atob(code.slice(7).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  return resultSchema.parse(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
}
export function rankings(results:Result[],metric:'metres'|'five'|'ten'){
  const sorted=results.filter(r=>r[metric]!=null).sort((a,b)=>(metric==='metres'?-1:1)*(a[metric]!-b[metric]!))
  let rank=0
  return sorted.map((r,i)=>{
    if(!i || r[metric]!==sorted[i-1][metric]) rank=i+1
    return {result:r,rank,value:r[metric]!}
  })
}
