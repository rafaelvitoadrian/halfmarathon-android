import {QR} from './Segments'
import { useMemo,useState } from 'react'
import { Trophy } from 'lucide-react'
import { addDays, clock, dateLabel, numberLabel } from '../domain/date'
import { monday } from '../domain/insights'
import type { AppData } from '../domain/model'
import { decodeResult,encodeResult,mine,nickname,rankings,type Result } from '../domain/standings'

type Board=NonNullable<AppData['board']>
const format=(v:number)=>numberLabel(v/1000,2)+' km'
export default function Leaderboard({data,today,onChange,expanded=false}:{expanded?:boolean;
  data:AppData;today:string;onChange:(d:AppData)=>Promise<boolean>
}){
  const [open,setOpen]=useState(expanded)
  return <section className="panel chart-card insights">
    <button className="insight-line standings-head" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <span><Trophy size={20}/> Peringkat teman</span><span>{open?'Tutup':'Buka'}</span>
    </button>
    {open && <BoardPanel data={data} today={today} onChange={onChange}/>}
  </section>
}

function BoardPanel({data,today,onChange}:{data:AppData;today:string;onChange:(d:AppData)=>Promise<boolean>}){
  const board=data.board
  const [alias,name]=useState(board?.alias??'')
  const [group,choose]=useState(board?.group??'')
  const [editing,edit]=useState(!board)
  const [week,setWeek]=useState(monday(today))
  const [metric,setMetric]=useState<'metres'|'five'|'ten'>('metres')
  const [message,setMessage]=useState('')
  const [input,setInput]=useState('')
  const [pending,preview]=useState<Result>()
  const [busy,wait]=useState(false)
  const [visible,show]=useState(10)
  const stats=useMemo(()=>mine(data,today,week),[data.runs,data.profile.race,data.raceFinish,today,week])
  const own=board && stats.metres>0 ? {group:board.group,alias:board.alias,id:board.id,week,demo:data.demo,...stats}:undefined
  const friends=board?.friends.filter(r=>r.week===week && r.group===board.group && r.demo===data.demo)??[]
  const rows=rankings(own?[own,...friends]:friends,metric)
  const code=own?encodeResult(own):''
  async function save(next:Board){
    if(busy)return
    wait(true)
    const ok=await onChange({...data,board:next})
    wait(false)
    setMessage(ok?'Tersimpan di perangkat ini.':'Gagal menyimpan perubahan.')
    if(ok){ edit(false); preview(undefined);setInput('') }
  }
  function check(){
    if(!board)return
    try {
      const result=decodeResult(input)
      if(result.id===board.id) return setMessage('Ini kode Anda sendiri.')
      if(result.demo!==data.demo) return setMessage('Hasil demo dan hasil pribadi dipisahkan.')
      if(result.group!==board.group) return setMessage('Nama grup berbeda. Gunakan grup '+result.group+'.')
      if(result.week>monday(today)) return setMessage('Minggu tersebut belum dimulai.')
      preview(result);setMessage('')
    } catch {setMessage('Kode tidak valid. Salin seluruh kode TEMPO1 dari teman.')}
  }
  return <>
    {editing || !board ? <>
      <p>Sepakati nama grup dengan teman, lalu saling kirim kode hasil setiap minggu. Peringkat hanya tersimpan di HP ini.</p>
      <label className="field">Nama grup<input value={group} maxLength={24} onChange={e=>choose(e.target.value)} placeholder="Pelari Minggu"/></label>
      <label className="field">Nama samaran<input value={alias} maxLength={24} onChange={e=>name(e.target.value)}/></label>
      <button className="button primary" disabled={busy} onClick={()=>{
        if(!nickname.safeParse(group).success||!nickname.safeParse(alias).success) return setMessage('Isi kedua nama dengan huruf atau angka, maksimal 24 karakter.')
        void save({id:board?.id??crypto.randomUUID(),alias:alias.trim(),group:group.trim(),friends:board?.friends??[]})
      }}>Simpan grup</button>
      {board && <button className="text-link" onClick={()=>edit(false)}>Batal</button>}
    </> : <>
      <div className="insight-line"><strong>{board.group}{data.demo?' · Demo':''}</strong><button className="text-link" onClick={()=>{edit(true);preview(undefined);setMessage('')}}>Ubah grup</button></div>
      <div className="insight-line">
        <button className="icon-button" aria-label="Pekan sebelumnya" onClick={()=>setWeek(addDays(week,-7))}>‹</button>
        <b>{dateLabel(week)} – {dateLabel(addDays(week,6),{day:'numeric',month:'short',year:'numeric'})}</b>
        <button className="icon-button" aria-label="Pekan berikutnya" disabled={week>=monday(today)} onClick={()=>setWeek(addDays(week,7))}>›</button>
      </div>
      <div className="insight-tabs rank-tabs">{(['metres','five','ten'] as const).map((m,i)=><button key={m} aria-pressed={metric===m} onClick={()=>setMetric(m)}>{['Jarak','5 km','10 km'][i]}</button>)}</div>
      {rows.slice(0,visible).map(({result:r,rank,value})=><div className="rank-row" key={r.id}>
        <strong>{rank}</strong><span>{r.alias}{board.id===r.id?' (Anda)':''}</span><b>{metric==='metres'?format(value):clock(value)}</b>
      </div>)}
      {!rows.length && <p>Belum ada hasil untuk kategori ini.</p>}
      {rows.length>visible && <button className="text-link" onClick={()=>show(visible+10)}>Lihat lainnya</button>}
      <p>Hasil teman berasal dari kode yang Anda masukkan dan belum diverifikasi. Kirim kode baru untuk memperbarui skor.</p>
      {own ? <details><summary>Bagikan hasil saya</summary>
        <p>{own.alias} · {format(own.metres)} · 5 km {own.five?clock(own.five):'—'} · 10 km {own.ten?clock(own.ten):'—'}</p>
        <label className="field">Kode hasil tanpa lokasi<textarea readOnly value={code} onFocus={e=>e.target.select()}/></label>
        <QR key={code} value={code}/>
        <button className="text-link" onClick={async()=>{try{await navigator.clipboard.writeText(code);setMessage('Kode disalin.')}catch{setMessage('Pilih teks kode lalu salin secara manual.')}}}>Salin kode</button>
      </details> : <p>Catat lari untuk membuat kode minggu ini.</p>}
      <label className="field">Kode hasil teman<textarea maxLength={1010} value={input} onChange={e=>{setInput(e.target.value);preview(undefined);setMessage('')}} placeholder="TEMPO1-…"/></label>
      {pending ? <><p>{pending.alias} · {dateLabel(pending.week)} · {format(pending.metres)}</p>
        <button className="button primary" disabled={busy} onClick={()=>{
          const rest=board.friends.filter(r=>r.id!==pending.id || r.week!==pending.week || r.group!==pending.group)
          if(rest.length>=500)return setMessage('Hapus hasil lama sebelum menambah kode baru.')
          setWeek(pending.week);setMetric('metres');void save({...board,friends:[pending,...rest]})
        }}>Simpan hasil teman</button></> : <button className="button secondary" disabled={!input.trim()||busy} onClick={check}>Periksa kode</button>}
      {friends.length>0 && <details><summary>Kelola hasil minggu ini</summary>{friends.map(r=><div className="insight-line" key={r.id}>
        {r.alias}<button className="text-link" disabled={busy} onClick={()=>save({...board,friends:board.friends.filter(f=>f!==r)})}>Hapus</button></div>)}</details>}
    </>}
    {message && <p role="status">{message}</p>}
  </>
}
