import test from 'node:test'
import assert from 'node:assert/strict'
import { demoData } from '../src/domain/state'
import { appSchema, RACE_KM } from '../src/domain/model'
import { journal, monday, weekStats } from '../src/domain/insights'

test('Weekly distance survives the journal round trip and old backups are valid', () => {
  const data = demoData()
  assert.equal(appSchema.parse(data).weeklyKm, undefined)
  assert.equal(appSchema.parse(JSON.parse(JSON.stringify({...data, weeklyKm: 14.5}))).weeklyKm,14.5)
  assert.equal(appSchema.safeParse({...data, weeklyKm: -1}).success,false)
})

test('Include multiple runs, ignore future entries and count effort only for recorded RPE', () => {
  const data = demoData()
  const run = {...data.runs[0], date:'2027-01-03', km: 5, seconds: 1800, rpe: 4}
  data.runs = [run, {...run,id:'other',seconds:1750,rpe:undefined},{...run,id:'future',date:'2027-01-04', seconds:1500}]
  const { days, records } = journal(data,run.date)
  assert.equal(monday(run.date),'2026-12-28')
  const week = weekStats(days,monday(run.date))
  assert.equal(week.km,10)
  assert.equal(week.missing,1)
  assert.equal(week.effort,120)
  assert.equal(records.get(5)?.[0].seconds,1750)
  assert.equal(records.has(1),false)
})

test('Only real finishes count toward race records', () => {
  const data = demoData()
  data.runs = []
  data.raceFinish = 12000
  assert.equal(journal(data,'2027-01-01').records.size,0)
  assert.equal(journal(data,data.profile.race).records.get(RACE_KM)?.[0].seconds,12000)
})

import { segmentTime, splits } from '../src/domain/routes'
import type { Point } from '../src/domain/model'

test('GPS matches forward routes and rejects shortcuts and disconnected legs',()=>{
  const track:Point[] = Array.from({length:101},(_,i)=>[i*9,0,i*6,i*10,1])
  assert.deepEqual(splits(track),[600])
  assert.equal(segmentTime(track.slice(20,61), track),240)
  assert.equal(segmentTime(track,track.map(([lat,lng,t,m,l])=>[900-lat,lng,t,m,l])),undefined)
  assert.equal(segmentTime(track,track.map(([lat,lng,t,m,l])=>[lat,t===300?100:lng,t,m,l])),undefined)
  assert.equal(segmentTime(track,track.map(([lat,lng,t,m])=>[lat,lng,t,m,m>500?2:1])),undefined)
  const data=demoData()
  data.runs[0].track=track
  data.runs[0].segment={name:'Taman',from:10,to:85}
  assert.deepEqual(appSchema.parse(JSON.parse(JSON.stringify(data))).runs[0].track,track)
  data.runs[0].segment.to=200
  assert.equal(appSchema.safeParse(data).success,false)
})

test('Rekor 1 km di dalam rute 2 km mengabaikan lintasan yang melewati jeda',()=>{
  const data=demoData()
  const track:Point[]=Array.from({length:201},(_,i)=>[i*9,0,i<=100?i*6:600+(i-100)*4,10*i,1])
  data.runs=[{...data.runs[0],km:2,seconds:1000,track}]
  assert.equal(journal(data,'2027-01-22').records.get(1)?.[0].seconds,400)
  track.forEach((p,i)=>{p[4]=1+Math.floor(i/80)})
  assert.equal(journal(data,'2027-01-22').records.get(1),undefined)
})
