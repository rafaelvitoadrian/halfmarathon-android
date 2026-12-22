import { registerPlugin } from '@capacitor/core'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { clock, dateLabel, numberLabel } from '../domain/date'
import { apart } from '../domain/routes'
import type { Point, Run } from '../domain/model'
import { Trace } from './RouteView'
import { android } from '../android'

type Status = {id:string; started:number; active:boolean; elapsed:number; meters:number; points:Point[]; offset:number; signal:boolean}
const GPS = registerPlugin<{control(opts:{action:string;id?:string;offset?:number}):Promise<Status>}>('RunGPS')
export const clearRecording=(id:string)=>GPS.control({action:'clear',id})

export function Recorder({runs, useTrack, attached, reset, demo}:{
  runs:Run[]; useTrack:(r:Status)=>void; attached:boolean; reset:()=>void; demo:boolean
}) {
  const [status,setStatus]=useState<Status>()
  const last=useRef<Status | undefined>(undefined)
  const [error,show]=useState('')
  const [busy,setBusy]=useState(false)
  const [discard,confirm]=useState(false)
  const [route,pick]=useState('')
  const routes=useMemo(()=>runs.filter(r=>r.track),[runs])
  const guide=routes.find(r=>r.id===route)?.track
  const point=status?.points.at(-1)
  const distance=useMemo(()=>guide && point ? guide.reduce((d,p)=>Math.min(d,apart(point,p)),Infinity) : null,[guide,point])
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
    {routes.length>0 && <label className="field">Ikuti rute tersimpan<select value={route} onChange={e=>pick(e.target.value)}>
      <option value="">Tanpa panduan</option>
      {routes.map(r=><option key={r.id} value={r.id}>{r.routeName || dateLabel(r.date)} · {numberLabel(r.km,2)} km</option>)}
    </select></label>}
    {(guide || s?.points.length) ? <Trace track={s?.points??[]} guide={guide}/> : null}
    {guide && <><p>Garis putus-putus menunjukkan rute acuan. Utara di atas.{distance!==null && s?.signal && ' Jarak ke lintasan sekitar '+Math.round(distance)+' m.'}</p>
      <Link className="text-link" to={'/catat?edit='+encodeURIComponent(route)}>Lihat segmen dan waktu</Link></>}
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
