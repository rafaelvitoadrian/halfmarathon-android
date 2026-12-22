import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bends,directions,walkingRoute } from '../src/domain/navigation'
import { decodeResult,encodeResult,mine,rankings } from '../src/domain/standings'
import { appSchema,type Point } from '../src/domain/model'
import { demoData } from '../src/domain/state'

const path:Point[]=[[0,0,0,0,1],[100,0,40,111,1],[100,100,80,222,1]]
test('Arah belokan mengikuti rute, jarak, dan posisi GPS',()=>{
  const cues=bends(path)
  assert.equal(cues[0].text,'Belok kanan')
  assert.equal(directions(path,cues,[50,0,20,55,1]).metres,56)
  assert.equal(directions(path,cues,[80,1000,30,90,1]).key,'away')
  assert.equal(directions(path,cues,path[2]).key,'end')
  assert.equal(bends([path[0],path[1],[100,-100,80,222,1]])[0].text,'Belok kiri')
  assert.equal(bends([path[0],path[1],[100,-100,80,222,2]]).length,1)
})
test('Rute pejalan kaki menyimpan petunjuk dan mengabaikan duplikasi koordinat',()=>{
  const step=(type:string,coordinates:number[][])=>({maneuver:{type,modifier:'left'},geometry:{coordinates},name:'Melati'})
  const route=walkingRoute({code:'Ok',routes:[{legs:[{steps:[step('depart',[[0,0],[0,.001]]),step('turn',[[0,.001],[-.001,.001]]),step('arrive',[[-.001,.001]])]}]}]})
  assert.deepEqual(route.points.map(p=>p[3]),[0,111,222])
  assert.equal(route.cues[1].text,'Belok kiri · Melati')
  assert.throws(()=>walkingRoute({code:'NoRoute'}))
  assert.ok(appSchema.safeParse({...demoData(),courses:[{id:crypto.randomUUID(),name:'Pagi',...route}]}).success)
})
test('Kode hanya memuat ringkasan dan urutan memperhitungkan seri',()=>{
  const data=demoData()
  const r={id:crypto.randomUUID(),group:'Pagi',alias:'Sari',week:'2027-01-18',demo:true,...mine(data,'2027-01-22','2027-01-18')}
  assert.deepEqual(decodeResult(encodeResult(r)),r)
  assert.throws(()=>encodeResult({...r,...{track:path}}))
  assert.throws(()=>decodeResult('TEMPO1-invalid'))
  assert.deepEqual(rankings([{...r,metres:2},r,r],'metres').map(v=>v.rank),[1,1,3])
  assert.deepEqual(rankings([{...r,five:1500},{...r,five:1440},{...r,five:null}],'five').map(v=>v.value),[1440,1500])
})
