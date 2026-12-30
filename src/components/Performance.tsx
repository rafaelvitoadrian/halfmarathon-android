import {useMemo,useState} from 'react'
import {registerPlugin} from '@capacitor/core'
import {LineChart,Line,ResponsiveContainer,Tooltip,XAxis} from 'recharts'
import {android} from '../android'
import {appSchema,type AppData,type Run} from '../domain/model'
import {fitness,paceStats,zonesOf,effort,readiness} from '../domain/performance'
import {clock,numberLabel,dateLabel} from '../domain/date'
import type {JournalPage} from '../domain/community'

const health=registerPlugin<{metrics(input:Record<string,unknown>):Promise<{state:string;days?:AppData['wellness'];pulse?:Run['pulse'];cadence?:number;climb?:number}>}>('TempoHealth')
function useRequest(){
 const [busy,lock]=useState(false),[notice,say]=useState('')
 async function load(job:()=>Promise<string>){
  if(busy)return
  lock(true);say('')
  try{say(await job())}catch{say('Gagal. Periksa izin Health Connect, waktu sesi, dan ruang penyimpanan.')}finally{lock(false)}
 }
 return {busy,load,feedback:<p role="status">{busy?'Memproses…':notice}</p>}
}
async function persist(data:AppData,save:JournalPage['save']){
 if(!appSchema.safeParse(data).success||!await save(data))throw Error()
 return 'Data tersimpan di jurnal.'
}
export function Wellness({data,today,save}:JournalPage){
 const report=readiness(data,today)
 const {busy,load,feedback}=useRequest()
 const day=report?.d
 return <div className="v3">
 {report&&<><b>Kesiapan {report.score}/100</b><progress value={report.score} max={100} aria-label="Kesiapan"/>
 <p>{report.factors.join(' · ')||'Belum ada sinyal untuk mengurangi beban dari data yang terisi.'}</p>
 <small>Estimasi dari {report.check?'cek harian':''}{day?(report.check?' dan ':'')+'Health Connect':''}. {day&&report.check?'Keyakinan sedang.':'Data terbatas.'} Ikuti kondisi tubuh dan saran istirahat.</small></>}
 {day&&<p>{[day.sleep&&'Tidur '+clock(day.sleep*60,true),day.rest&&'Istirahat '+day.rest+' dpm',day.hrv&&'HRV '+numberLabel(day.hrv)+' ms'].filter(Boolean).join(' · ')}</p>}
 {android&&!data.demo&&<details><summary>Pemulihan dari Health Connect</summary>
 <p>Ambil durasi sesi tidur terpanjang, detak istirahat dan HRV sampai 14 hari. Perbandingan pribadi mulai setelah 5 hari data. Ringkasan ikut dalam cadangan.</p>
 <button className="button secondary" disabled={busy} onClick={()=>load(async()=>{
 const {state,days}=await health.metrics({action:'rest'})
 if(state!=='ready')return 'Periksa ketersediaan dan izin Health Connect.'
 if(!days?.length)return 'Belum ada pengukuran yang tersedia.'
 return persist({...data,wellness:days},save)
 })}>Perbarui pemulihan</button>
 {data.wellness&&<button className="text-link" disabled={busy} onClick={()=>load(async()=>await save({...data,wellness:undefined})?'Ringkasan lokal dihapus.':'Belum terhapus.')}>Hapus ringkasan lokal</button>}
 {feedback}</details>}
 </div>
}
export function Trends({data,today,save}:JournalPage){
 const {series,current,previous,count,spike,easy}=useMemo(()=>fitness(data.runs,today,data.maxHR),[data.runs,today,data.maxHR])
 const latest=series.at(-1)!
 const {busy,load,feedback}=useRequest()
 return <section className="panel atlas-box v3">
 <h2>Kebugaran & pemulihan</h2>
 {count?<><dl className="run-numbers">{[['Kebugaran',latest.fitness],['Kelelahan',latest.fatigue],['Kesegaran',latest.fresh]].map(([name,n])=><div key={name}><dt>{name}</dt><dd>{numberLabel(+n,1)}</dd></div>)}</dl>
 <div style={{height:155}}><ResponsiveContainer width="100%" height="100%"><LineChart data={series}><XAxis dataKey="date" tickFormatter={dateLabelShort} minTickGap={32} tick={{fontSize:11,fill:'var(--muted)'}}/><Tooltip contentStyle={{background:'var(--surface)'}} formatter={n=>numberLabel(Number(n),1)}/>
 <Line name="Kebugaran" type="monotone" strokeWidth={2.5} dataKey="fitness" stroke="var(--accent)" dot={false} isAnimationActive={false}/>
 <Line name="Kelelahan" strokeWidth={2} dataKey="fatigue" stroke="var(--muted)" strokeDasharray="4 3" dot={false} isAnimationActive={false}/>
 </LineChart></ResponsiveContainer></div>
 <small>42 hari · Oranye untuk kebugaran, garis putus-putus untuk kelelahan.</small>
 {easy!==undefined&&<><b>{easy}% waktu mudah · 28 hari</b><progress aria-label="Waktu mudah" value={easy} max={100}/><small>Zona 1–2 atau RPE 1–4. Acuan sekitar 80% dari waktu terukur.</small></>}</>:<p>Isi RPE atau lengkapi detak jantung untuk melihat tren.</p>}
 <h3>Evaluasi 7 hari</h3>
 <p>{numberLabel(current)} km dibanding {numberLabel(previous)} km sebelumnya. {spike?'Kenaikan melebihi 10%. Tahan penambahan jarak dan prioritaskan pemulihan.':current?'Ikuti jadwal dan cek kesiapan sebelum sesi berikutnya.':'Belum ada lari minggu ini.'}</p>
 <details><summary>Cara membaca estimasi</summary><p>Beban relatif memakai menit × RPE. Jika detak tersedia minimal 70% sesi, tiap menit di zona 1–5 berbobot 1, 3, 5, 7, 9. Kebugaran dan kelelahan adalah rata-rata berbobot eksponensial 42 dan 7 hari. Kesegaran adalah selisihnya. Hari kosong dihitung nol. Keyakinan rendah bila jurnal tidak lengkap. Ini bukan penilaian medis.</p></details>
 <form className="v3" onSubmit={e=>{e.preventDefault();const maxHR=Number(new FormData(e.currentTarget).get('bpm'))||undefined;void load(()=>persist({...data,maxHR},save))}}>
 <label className="field">Detak maksimum pribadi (dpm)<input type="number" name="bpm" min={100} max={240} defaultValue={data.maxHR} placeholder="Isi jika sudah diketahui"/></label>
 <button className="button secondary" disabled={busy}>Simpan zona detak</button>{feedback}</form>
 </section>
}
const dateLabelShort=(d:string)=>dateLabel(d)
export function DetailMetrics({run,data,save}:{run:Run;data:AppData;save:JournalPage['save']}){
 const {busy,load,feedback}=useRequest()
 const [time,set]=useState(run.time??'')
 const stats=useMemo(()=>run.track&&paceStats(run.track),[run.track])
 const e=effort(run,data.maxHR)
 async function session(action:'read'|'write'){
 const {pulse,climb,cadence,state}=await health.metrics({action,id:run.id,date:run.date,time,seconds:run.seconds,meters:run.km*1000})
 if(state!=='ready')return 'Berikan izin yang sesuai di Health Connect.'
 if(action==='write')return 'Waktu dan jarak dikirim ke Health Connect.'
 if(!pulse?.length&&climb==null&&cadence==null)return 'Tidak ada sampel pada waktu tersebut.'
 return persist({...data,runs:data.runs.map(r=>r.id===run.id?{...r,time,pulse:pulse??r.pulse,climb:climb??r.climb,cadence:cadence??r.cadence}:r)},save)
 }
 return <section className="panel atlas-box v3">
 <h2>Intensitas sesi</h2>
 {e?<strong>{Math.round(e.load)} poin · {e.source}</strong>:<p>Belum ada RPE atau data detak yang memadai.</p>}
 {stats?.consistency!=null&&<p>Variasi pace per km {numberLabel(stats.consistency)}%. Semakin kecil, semakin stabil.</p>}
 {stats?.gap!=null&&<p>Pace setara datar {clock(stats.gap)}/km · Estimasi kasar dari kemiringan GPS setiap 50 m. Keyakinan rendah di medan curam.</p>}
 {run.cadence!=null&&<b>{numberLabel(run.cadence)} langkah/menit</b>}
 {run.climb!=null&&<b>Tanjakan {numberLabel(run.climb)} m</b>}
 {!!run.pulse?.length&&<><p>{run.pulse.length} sampel detak · {Math.round(run.pulse.reduce((n,x)=>n+x[1],0)/run.pulse.length)} dpm rata-rata</p>
 {data.maxHR?zonesOf(run.pulse,run.seconds,data.maxHR).map((s,i)=><div key={i}><div className="between"><span>Zona {i+1} · {['<60%','60–69%','70–79%','80–89%','≥90%'][i]}</span><b>{clock(s)}</b></div><progress aria-label={'Zona '+(i+1)} max={run.seconds} value={s}/></div>):<p>Isi detak maksimum di Anda → Progres untuk melihat lima zona.</p>}</>}
 {android&&!data.demo&&<details><summary>Health Connect</summary>
 <label className="field">Jam mulai setempat<input type="time" value={time} onChange={e=>set(e.target.value)}/></label>
 <p>Gunakan rentang waktu sesi untuk membaca detak, langkah dan kenaikan elevasi dari sumber yang diizinkan. Periksa waktu jika ada jeda.</p>
 <button className="button secondary" disabled={!time||busy} onClick={()=>load(()=>session('read'))}>Ambil data sensor</button>
 {!run.healthSource&&<details><summary>Salin sesi ke Health Connect</summary><p>Tulis waktu dan jarak tanpa GPS. Aplikasi lain yang Anda izinkan dapat membacanya. Periksa duplikat dari jam. Pengiriman ulang memperbarui salinan Tempo.</p>
 <button className="button primary" disabled={!time||busy} onClick={()=>load(()=>session('write'))}>Kirim waktu dan jarak</button></details>}{feedback}</details>}
 </section>
}
