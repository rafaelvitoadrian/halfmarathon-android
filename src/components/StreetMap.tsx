import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import type { Point,AppData } from '../domain/model'
import { coordinate, walkingRoute, type Coordinate } from '../domain/navigation'
import { numberLabel } from '../domain/date'

export type Course=NonNullable<AppData['courses']>[number]
type Props={recording?:boolean;guide?:Point[];track?:Point[];save:(c:Course)=>Promise<boolean>}
function lines(points:Point[]) {
  const result:Coordinate[][]=[]
  for(const [i,p] of points.entries()){
    if(!i || p[4]!==points[i-1][4]) result.push([])
    result[result.length-1].push(coordinate(p))
  }
  return result
}
export default function StreetMap({guide,track,save,recording}:Props) {
  const element=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const [offline,setOffline]=useState(!navigator.onLine)
  const [planning,plan]=useState(false)
  const [moving,move]=useState(-1)
  const [markers,setMarkers]=useState<Coordinate[]>([])
  const [preview,setPreview]=useState<ReturnType<typeof walkingRoute>>()
  const [name,setName]=useState('')
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const [follow,setFollow]=useState(true)
  const last=track?.at(-1)
  const route=preview?.points ?? (planning?undefined:guide)
  useEffect(()=>{
    const view=L.map(element.current!,{attributionControl:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false})
      .setView(last?coordinate(last):[-6.1754,106.8272],15)
    map.current=view
    const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,updateWhenIdle:true,keepBuffer:1})
    tiles.on('tileerror',()=>setOffline(true)).on('tileload',()=>setOffline(false)).addTo(view)
    const restore=()=>tiles.redraw()
    window.addEventListener('online',restore)
    view.on('dragstart',()=>setFollow(false))
    const resize=new ResizeObserver(()=>view.invalidateSize({pan:false}))
    resize.observe(element.current!)
    return ()=>{resize.disconnect();window.removeEventListener('online',restore);view.remove();map.current=null}
  },[])
  useEffect(()=>{
    const view=map.current!
    if(!planning||busy) return
    const click=(event:L.LeafletMouseEvent)=>{
      const p=event.latlng.wrap()
      if(Math.abs(p.lat)>85 || (moving<0&&markers.length>=8)) return
      const next:Coordinate=[p.lat,p.lng]
      setMarkers(moving<0?[...markers,next]:markers.map((m,i)=>i===moving?next:m))
      move(-1)
      setPreview(undefined);report('')
    }
    view.on('click',click)
    return ()=>{view.off('click',click)}
  },[planning,busy,markers,moving])
  useEffect(()=>{
    const view=map.current!
    const layer=L.layerGroup().addTo(view)
    if(route?.length){
      const path=L.polyline(lines(route),{color:'#245dc2',weight:6,opacity:.9}).addTo(layer)
      view.fitBounds(path.getBounds(),{padding:[24,24],maxZoom:17,animate:false})
      for(const p of [route[0],route.at(-1)!]) L.circleMarker(coordinate(p),{radius:6,fillColor:'white',fillOpacity:1,color:'#174284'}).addTo(layer)
    }
    markers.forEach((m,i)=>L.circleMarker(m,{radius:11,fillColor:'#101826',color:'#fff',weight:2,fillOpacity:1})
      .bindTooltip(String(i+1),{permanent:true,direction:'center',className:'waypoint'}).addTo(layer))
    return ()=>{layer.remove()}
  },[route,markers])
  useEffect(()=>{
    if(!track?.length || !last) return
    const view=map.current!
    const layer=L.layerGroup().addTo(view)
    L.polyline(lines(track),{color:'#cf390e',weight:4}).addTo(layer)
    L.circleMarker(coordinate(last),{radius:8,fillColor:'#ec4516',fillOpacity:1,color:'white'}).addTo(layer)
    if(follow&&!planning) view.panTo(coordinate(last),{animate:false})
    return ()=>{layer.remove()}
  },[last,track,planning,follow])
  useEffect(()=>{if(recording)reset()},[recording])
  function locate(){
    if(last){map.current?.setView(coordinate(last),17);setFollow(true);return}
    if(!navigator.geolocation) {report('Lokasi belum tersedia. Geser peta ke titik mulai.');return}
    navigator.geolocation.getCurrentPosition(p=>{
      map.current?.setView([p.coords.latitude,p.coords.longitude],17)
      report('')
    },()=>report('Lokasi belum tersedia. Geser peta ke titik mulai.'),{enableHighAccuracy:true,timeout:12000})
  }
  async function calculate(){
    report('');wait(true)
    const controller=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),15000)
    try {
      const path=markers.map(([lat,lng])=>lng.toFixed(5)+','+lat.toFixed(5)).join(';')
      const res=await fetch('https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+path+'?steps=true&geometries=geojson&overview=full',{signal:controller.signal})
      if(!res.ok) throw Error()
      setPreview(walkingRoute(await res.json()))
    } catch {report('Rute jalan kaki belum ditemukan. Periksa koneksi atau geser titik ke jalan terdekat.')}
    finally {clearTimeout(timeout);wait(false)}
  }
  function reset(){move(-1);plan(false);setMarkers([]);setPreview(undefined);setName('');report('')}
  async function commit(){
    if(!preview||!name.trim()) return
    wait(true)
    if(await save({...preview,id:crypto.randomUUID(),name:name.trim()})) reset()
    else report('Gagal menyimpan. Periksa penyimpanan atau batas 50 rute.')
    wait(false)
  }
  return <>
    <div className="street">
      <div ref={element} className="map-canvas" aria-label="Peta jalan" />
      <div className="map-source">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · OSRM</div>
    </div>
    {offline && <p role="status">Peta jalan belum termuat. Garis rute tersimpan tetap tersedia.</p>}
    <div className="insight-line">
      <button className="text-link" onClick={locate}>Lokasi saya</button>
      <button className="button secondary" disabled={busy||recording} onClick={()=>planning?reset():plan(true)}>{planning?'Batal':'Buat rute'}</button>
    </div>
    {planning && <>
      {markers.length>0&&<><div className="chips">{markers.map((_,i)=><button disabled={busy} key={i} aria-pressed={moving===i} onClick={()=>move(i===moving?-1:i)}>Titik {i+1}</button>)}</div>
      <small>{moving<0?'Pilih nomor untuk menggeser titik.':'Ketuk posisi baru untuk titik '+(moving+1)+'.'}</small></>}
      <p>Ketuk titik awal dan tujuan di peta. Tambahkan hingga 8 titik berurutan. Saat dihitung, koordinat pilihan dikirim ke routing.openstreetmap.de.</p>
      <div className="insight-line">
        <button className="text-link" disabled={busy||!markers.length} onClick={()=>{move(-1);setMarkers(markers.slice(0,-1));setPreview(undefined)}}>Urungkan ({markers.length})</button>
        <button className="button primary" disabled={busy||markers.length<2} onClick={calculate}>{busy?'Memproses…':'Hitung rute'}</button>
      </div>
      {preview && <>
        <strong>{numberLabel(preview.points.at(-1)![3]/1000,2)} km · Jalan kaki</strong>
        <label className="field">Nama rute baru<input value={name} maxLength={64} onChange={e=>setName(e.target.value)}/></label>
        <button className="button primary" disabled={busy||!name.trim()} onClick={commit}>Simpan dan ikuti</button>
      </>}
    </>}
    {error && <p role="alert">{error}</p>}
  </>
}
