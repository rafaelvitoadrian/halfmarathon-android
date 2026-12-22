import assert from 'node:assert/strict'
import test from 'node:test'
import { comparePace, currentPace, intervalAt } from '../src/domain/coach'
import { appSchema,type Point } from '../src/domain/model'
import { demoData } from '../src/domain/state'
const coach={audio:true,autoPause:true,pacer:true,interval:500 as const,goal:5000,pace:540,run:180,walk:60}
test('Pacer menampilkan jarak dan waktu di depan atau tertinggal',()=>{
  const slower=comparePace(600,1000,540,5000)
  assert.equal(slower.delta,60)
  assert.equal(slower.ahead,-111)
  assert.equal(slower.estimate,3000)
  assert.equal(comparePace(480,1000,540,5000).delta,-60)
  assert.equal(comparePace(1,0,540,5000).estimate,undefined)
})
test('Interval berulang mengikuti waktu aktif dan dapat dimatikan',()=>{
  assert.deepEqual(intervalAt(179.5,coach),{name:'Lari',left:1})
  assert.deepEqual(intervalAt(180,coach),{name:'Jalan',left:60})
  assert.deepEqual(intervalAt(240,coach),{name:'Lari',left:180})
  assert.equal(intervalAt(240,{...coach,interval:500,run:0,walk:0}),undefined)
})
test('Pace terkini tidak melintasi jeda atau memakai GPS usang',()=>{
  const pts:Point[]=[[0,0,0,0,1],[0,0,30,50,1],[0,0,35,50,2],[0,0,45,70,2]]
  assert.equal(currentPace(pts,45),500)
  assert.equal(currentPace(pts,60),undefined)
  assert.equal(currentPace(pts.slice(0,3),35),undefined)
})
test('Impor jurnal lama dan pengaturan lari, tolak pace nol',()=>{
  const data=demoData()
  assert.equal(appSchema.parse(data).coach,undefined)
  assert.deepEqual(appSchema.parse({...data,coach}).coach,coach)
  assert.equal(appSchema.safeParse({...data,coach:{...coach,pace:0}}).success,false)
})
