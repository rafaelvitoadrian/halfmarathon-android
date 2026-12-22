import { useState } from 'react'
import { AudioLines, LockKeyhole, Settings2, Timer, UnlockKeyhole } from 'lucide-react'
import { clock, numberLabel, parseClock } from '../domain/date'
import { coachSchema, comparePace, currentPace, intervalAt, type Coach } from '../domain/coach'
import type { Point } from '../domain/model'

export type Recording={
  id:string; started:number; active:boolean; elapsed:number; meters:number; points:Point[]; offset:number
  signal:boolean; autoPaused?:boolean; settings?:Coach; cue?:string
}
export function CoachSettings({config,busy,save,sample}:{config:Coach;busy:boolean;save:(c:Coach)=>Promise<boolean>;sample:()=>void}){
  const [note,status]=useState('')
  const [interval,toggle]=useState(!!config.run)
  return <details className="coach-settings">
    <summary><Settings2 size={18}/> Pengaturan lari</summary>
    <form className="coach-options" onSubmit={async e=>{
      e.preventDefault()
      const form=new FormData(e.currentTarget)
      const val=(key:string)=>Number(String(form.get(key)).replace(',','.'))
      const parsed=coachSchema.safeParse({
        audio:form.has('audio'),autoPause:form.has('pause'),pacer:form.has('pacer'),interval:val('interval'),
        goal:Math.round(val('goal')*1000),pace:parseClock(String(form.get('pace'))),
        run:interval?Math.round(val('run')*60):0,walk:interval?Math.round(val('walk')*60):0,
      })
      if(!parsed.success){status('Periksa target pace (02:00–30:00) dan durasi interval.');return}
      status(await save(parsed.data)?'Pengaturan tersimpan.':'Gagal menyimpan pengaturan.')
    }} onChange={()=>status('')}>
      <label className="coach-toggle"><input name="audio" type="checkbox" defaultChecked={config.audio}/>Audio Coach bahasa Indonesia</label>
      <button type="button" className="text-link" onClick={sample}><AudioLines size={18}/> Coba suara</button>
      <label className="field">Pengumuman<select name="interval" defaultValue={config.interval}>
        <option value={500}>Setiap 500 meter</option><option value={1000}>Setiap 1 km</option><option value={0}>Setiap 5 menit</option>
      </select></label>
      <label className="coach-toggle"><input name="pause" type="checkbox" defaultChecked={config.autoPause}/>Jeda dan lanjut otomatis</label>
      <label className="coach-toggle"><input name="pacer" type="checkbox" defaultChecked={config.pacer}/>Virtual pacer</label>
      <div className="coach-pair">
        <label className="field">Target (km)<input name="goal" type="number" min="0.1" max="150" step="0.01" inputMode="decimal" defaultValue={config.goal/1000} required/></label>
        <label className="field">Pace (menit/km)<input name="pace" required defaultValue={clock(config.pace)} pattern="[0-9]{1,2}:[0-5][0-9]" placeholder="09:00"/></label>
      </div>
      <label className="coach-toggle"><input type="checkbox" checked={interval} onChange={e=>toggle(e.target.checked)}/>Interval lari dan jalan</label>
      {interval && <div className="coach-pair">
        <label className="field">Lari (menit)<input required type="number" name="run" min="0.5" max="60" step="0.5" defaultValue={config.run/60||3}/></label>
        <label className="field">Jalan (menit)<input required type="number" name="walk" min="0.5" max="30" step="0.5" defaultValue={config.walk/60||1}/></label>
      </div>}
      <button disabled={busy} className="button secondary">Simpan pengaturan lari</button>
      {note && <p role="status">{note}</p>}
    </form>
  </details>
}

export function LiveRun({s,config,busy,control}:{s:Recording; config:Coach;busy:boolean;control:(action:string)=>void}){
  const [locked,lock]=useState(false)
  const seconds=s.elapsed/1000
  const km=s.meters/1000
  const pace=s.active && s.signal && !s.autoPaused ? currentPace(s.points,seconds) : undefined
  const phase=intervalAt(seconds,config)
  const pacer=comparePace(seconds,s.meters,config.pace,config.goal)
  const bar=(m:number)=>({transform:'scaleX('+Math.min(1,m/config.goal)+')'})
  const running=s.active && !s.autoPaused
  const status=!s.active?'Rekaman dijeda':!s.signal?'Mencari sinyal GPS':s.autoPaused?'Jeda otomatis':'GPS aktif'
  return <div className="live-run">
    <div className="insight-line"><span className="live-status">{status}</span>
      {s.active && <button className="icon-button" aria-label={locked?'Buka kunci jeda':'Kunci tombol jeda'} onClick={()=>lock(!locked)}>{locked?<LockKeyhole size={20}/>:<UnlockKeyhole size={20}/>}</button>}
    </div>
    <div className="live-distance"><strong className="insight-value">{km.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})}</strong> km</div>
    <div className="live-stats">
      <div><b>{clock(seconds,true)}</b>Waktu aktif</div>
      <div><b>{pace?clock(pace):'—'}</b>Pace kini</div>
      <div><b>{km>0?clock(seconds/km):'—'}</b>Rata-rata</div>
    </div>
    {phase && <div className="live-phase"><Timer size={19}/>{phase.name} · {clock(phase.left)}</div>}
    <div className="live-race">
      <div className="insight-line"><strong>{s.meters>=config.goal?'Target tercapai':'Anda'}</strong><span>Target {numberLabel(config.goal/1000,2)} km</span></div>
      <div className="lane"><i style={bar(s.meters)}/></div>
      {config.pacer && <>
        <div className="lane ghost"><i style={bar(pacer.virtual)}/></div>
        <div className="insight-line"><strong>Virtual pacer</strong><span>{clock(config.pace)} /km</span></div>
        <p>{!s.signal && running?'Menunggu GPS untuk membandingkan pace.':s.meters<10?'Mulai bergerak untuk melihat selisih.':Math.abs(pacer.delta)<=1?'Sejajar dengan target':clock(Math.abs(pacer.delta))+(pacer.delta<0?' lebih cepat':' lebih lambat')+' · '+Math.abs(pacer.ahead)+' m'}</p>
      </>}
      {pacer.estimate && s.meters<config.goal && <p>Perkiraan finis {clock(pacer.estimate,true)}</p>}
    </div>
    {s.active && s.cue && <p className="audio-line">{s.cue}</p>}
    {s.active && <button className="button primary" disabled={busy||locked} onClick={()=>control('pause')}>{locked?'Jeda terkunci':'Jeda'}</button>}
    {s.autoPaused && <p>Bergerak lagi untuk melanjutkan otomatis. Ketuk Jeda jika ingin menyimpan sesi.</p>}
  </div>
}
