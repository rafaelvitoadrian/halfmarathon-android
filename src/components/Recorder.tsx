import { registerPlugin } from '@capacitor/core'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { clock, dateLabel, numberLabel } from '../domain/date'
import { Guide } from './Guide'
import type { Course } from './StreetMap'
import type { AppData, Point, Run } from '../domain/model'
import { Trace } from './RouteView'
import { android } from '../android'

const StreetMap=lazy(()=>import('./StreetMap'))
type Status = {id:string; started:number; active:boolean; elapsed:number; meters:number; points:Point[]; offset:number; signal:boolean}
const GPS = registerPlugin<{control(opts:{action:string;id?:string;offset?:number}):Promise<Status>}>('RunGPS')
export const clearRecording=(id:string)=>GPS.control({action:'clear',id})

export function Recorder({data,onChange,runs, useTrack, attached, reset, demo}:{
  data:AppData; onChange:(value:AppData)=>Promise<boolean>; runs:Run[]; useTrack:(r:Status)=>void; attached:boolean; reset:()=>void; demo:boolean
}) {
  const [status,setStatus]=useState<Status>()
  const last=useRef<Status | undefined>(undefined)
  const [error,show]=useState('')
  const [busy,setBusy]=useState(false)
  const [discard,confirm]=useState(false)
  const [route,setRoute]=useState(()=>sessionStorage.getItem('tempo-route')??'')
  const [street,setStreet]=useState(false)
  const [deleting,setDeleting]=useState(false)
  const courses=data.courses??[]
  function pick(id:string){setRoute(id);setDeleting(false);sessionStorage.setItem('tempo-route',id)}
  async function addCourse(course:Course) {
    if(courses.length>=50 || !await onChange({...data,courses:[course,...courses]})) return false
    pick(course.id)
    return true
  }
  const course=courses.find(c=>c.id===route)
  const routes=useMemo(()=>runs.filter(r=>r.track),[runs])
  const guide=course?.points??routes.find(r=>r.id===route)?.track
  const point=status?.points.at(-1)
  async function refresh() {
    const prev=last.current
    const result=await GPS.control({action:'status',id:prev?.id,offset:prev?.points.length})
    if (last.current!==prev) return
    if (result.offset && prev) result.points=result.points.length ? prev.points.concat(result.points) : prev.points
    last.current=result
    setStatus(result)
  }
  useEffect(()=>{
    if (!android) return
    let disposed=false
    let timer:number
    async function poll(){
      try { await refresh() } catch { show('Tidak dapat membaca GPS. Buka kembali Catat.') }
      if (!disposed && (last.current?.active || !last.current)) timer=window.setTimeout(poll,1000)
    }
    if (!busy) void poll()
    return ()=>{ disposed=true;clearTimeout(timer) }
  },[busy])
  async function control(action:string) {
    if (busy) return
    setBusy(true)
    show('')
    try {
      await GPS.control({action,id:status?.id})
      if (action==='start'||action==='resume') await new Promise(resolve=>setTimeout(resolve,550))
      await refresh()
      if ((action==='start'||action==='resume') && !last.current?.active) show('GPS belum aktif. Periksa izin lokasi lalu coba lagi.')
      if (action==='clear') { confirm(false);reset() }
    } catch(e) { show(e instanceof Error?e.message:'GPS belum tersedia.') }
    finally { setBusy(false) }
  }
  const s=status
  const elapsed=(s?.elapsed??0)/1000
  return <section className="panel chart-card insights">
    <h2>Rute lari</h2>
    {(courses.length>0 || routes.length>0) && <label className="field">Ikuti rute tersimpan<select value={route} onChange={e=>pick(e.target.value)}>
      <option value="">Tanpa panduan</option>
      {courses.map(c=><option key={c.id} value={c.id}>{c.name} · {numberLabel(c.points.at(-1)![3]/1000,2)} km</option>)}
      {routes.map(r=><option key={r.id} value={r.id}>{r.routeName || dateLabel(r.date)} · {numberLabel(r.km,2)} km</option>)}
    </select></label>}
    {guide && <Guide key={route} points={guide} cues={course?.cues} position={s?.active && s.signal ? point:undefined} />}
    <button className="button secondary" aria-expanded={street} onClick={()=>setStreet(!street)}>{street?'Tutup peta jalan':'Buka peta jalan'}</button>
    {street ? <Suspense fallback={<div className="skeleton map-canvas" role="status" aria-label="Memuat peta" />}>
      <StreetMap guide={guide} track={s?.points} save={addCourse}/>
    </Suspense> : <>
      {(guide || s?.points.length) ? <Trace track={s?.points??[]} guide={guide}/> : null}
      <p>Peta jalan memakai internet. OpenStreetMap menerima area peta yang dibuka.</p>
    </>}
    {guide && !course && <Link className="text-link" to={'/catat?edit='+encodeURIComponent(route)}>Lihat segmen dan waktu</Link>}
    {course && !s?.active && (deleting ? <div className="insight-line">
      <button className="text-link" onClick={()=>setDeleting(false)}>Batal</button>
      <button className="button secondary" onClick={async()=>{if(await onChange({...data,courses:courses.filter(c=>c!==course)}))pick('')}}>Ya, hapus rute</button>
    </div> : <button className="text-link" onClick={()=>setDeleting(true)}>Hapus rute</button>)}
    {android && <>
      {!s?.id && <p>GPS merekam sampai dijeda, termasuk saat layar terkunci. Rute ikut tersimpan di cadangan JSON.{demo && ' Anda sedang memakai data demo. Buat profil agar rekaman tidak hilang saat beralih.'}</p>}
      {s?.id && <>
        <div className="insight-line"><strong className="insight-value">{numberLabel(s.meters/1000,2)} km</strong><b>{clock(elapsed,true)}</b><span>{s.meters>0 ? clock(elapsed*1000/s.meters) : '—'}/km</span></div>
        <p>{s.active ? s.signal?'Merekam lokasi':'Menunggu sinyal GPS yang akurat…':'Rekaman dijeda'}</p>
      </>}
      {error && <p role="alert">{error}</p>}
      {discard ? <div className="form-actions"><button disabled={busy} className="button primary" onClick={()=>control('clear')}>Buang rekaman</button><button className="button secondary" onClick={()=>confirm(false)}>Batal</button></div>
      : <div className="form-actions">
        {!attached && <button disabled={busy || !s} className="button primary" onClick={()=>control(!s?.id?'start':s.active?'pause':'resume')}>{busy?'Menyiapkan…':!s?.id?'Mulai GPS':s.active?'Jeda':'Lanjutkan'}</button>}
        {s?.id && !s.active && <>
          {!attached && <button disabled={busy || s.meters<10 || elapsed>86400} className="button secondary" onClick={()=>useTrack(s)}>Gunakan rekaman</button>}
          <button disabled={busy} className="text-link" onClick={()=>confirm(true)}>Buang</button>
        </>}
      </div>}
      {s?.id && !s.active && <p>{attached?'Lengkapi detail sesi dan simpan lari.':s.meters<10?'Rekam sedikitnya 10 meter untuk menyimpan.':'Pilih Gunakan rekaman untuk mengisi detail sesi.'}</p>}
    </>}
  </section>
}
