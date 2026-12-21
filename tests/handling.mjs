import {pedals} from './pedals.mjs'
import assert from 'node:assert/strict'
import {delivery} from '../src/game/run.ts'
import {drivingTrack,tracks} from './drivingTracks.ts'
import {simulate} from './driving.mjs'
import cfg from '../public/config.json' with {type:'json'}

function wheelie(input){
  const r=delivery(cfg,0,cfg.vehicles[0],drivingTrack('wheelie')),g=r.rig
  let start,end
  for(let t=0;t<2400&&!r.state.result;t++){
    if(!start&&r.state.distance>29.3&&g.contact(g.wheels[0].wheel)&&!g.contact(g.wheels[1].wheel))start=t
    const correcting=start&&t-start<12
    r.tick(!correcting||input==='gas',!!correcting&&input==='brake')
    if(start&&!end&&g.wheels.every(w=>g.contact(w.wheel)))end=t
  }
  assert.equal(r.state.result,'success')
  assert(end>start)
  return (end-start)/60
}
const recovery=['gas','coast','brake'].map(wheelie)
assert(recovery[0]>recovery[1]&&recovery[0]>recovery[2])
console.log('Wheelie recovery seconds (gas/coast/brake)',recovery)

// Identical launch until the wheels have been clear for 0.1 s.
function pitch(j,input){
  const r=delivery(cfg,0,cfg.vehicles[j],drivingTrack('air')),g=r.rig
  for(let i=0;i<600;i++){
    r.tick(true,false)
    if(r.state.distance>25&&g.airTime>=.1)break
  }
  assert(g.airTime>=.1)
  for(let i=0;i<15;i++){
    r.tick(input==='gas',input==='brake')
    assert(g.airTime>0)
  }
  return g.body.getAngle()*180/Math.PI
}
for(const [j,v] of cfg.vehicles.entries()){
  const p=['gas','coast','brake'].map(k=>pitch(j,k))
  console.log(v.id,'degrees after 250 ms',p)
  assert(p[0]>p[1]&&p[1]>p[2])
}

// Detector fixture only. Old rule would fail before the roof reaches the road.
const fall=delivery(cfg,0,cfg.vehicles[0],drivingTrack('flat'))
fall.rig.body.setTransform({x:0,y:16},Math.PI)
fall.rig.wheels.forEach(({wheel},i)=>wheel.setTransform({x:(i?-.5:.5)*fall.v.wheelbase,y:16.62},Math.PI))
for(let i=0;i<81;i++)fall.tick(false,false)
assert(!fall.rig.chassis()&&!fall.state.result)
while(!fall.state.result&&fall.state.time<6)fall.tick(false,false)
assert.equal(fall.state.result,'flip')
console.log('Roof drop',fall.state.time)

for(const id in tracks){
  for(let j=0;j<4;j++){
    const path=drivingTrack(id)
    for(const mode of ['full','braking','air','poor']){
      const row=simulate(0,j,mode,60,true,path)
      for(const hz of [30,120])assert.deepEqual(simulate(0,j,mode,hz,true,path),row)
      if(id==='flat'&&mode==='full')assert.equal(row.wheelies,1)
      if(j===0){
        if(id==='uphill'&&mode==='full')assert(row.result==='flip'&&row.back>0)
        if(id==='downhill'&&mode==='poor')assert(row.result==='flip'&&row.forward>0)
        if(id==='downhill'&&mode==='braking')assert.equal(row.result,'success')
        if(id==='landing'&&mode==='poor')assert(row.forward>0)
        if(id==='landing'&&mode==='air')assert(row.result==='success'&&row.recovered>0)
      }
      console.log(id,JSON.stringify(row))
    }
  }
}
console.log('PASS 128 unlimited-fuel scenarios at 30/60/120 Hz')

// Reproduce the first downhill approach on R1, then isolate a single brake press.
const approach=delivery(cfg,0,cfg.vehicles[0])
let keys,triggered=false
for(let t=0;t<600;t++){
  if(t%9===0)keys=pedals(approach,t,'braking')
  if(keys[1]){triggered=true;break}
  approach.tick(...keys)
}
assert(triggered&&approach.state.speed>40)
for(let t=0;t<270;t++)approach.tick(false,t<30)
assert.equal(approach.state.result,null)
assert(approach.rig.grounded()&&Math.abs(approach.rig.body.getAngle())<Math.PI/4)

// A sustained high-speed stop still permits a forward rollover.
const hardStop=delivery(cfg,0,cfg.vehicles[2],drivingTrack('flat'))
for(let t=0;t<600&&hardStop.state.speed<62;t++)hardStop.tick(true,false)
assert(hardStop.state.speed>=62)
for(let t=0;t<270&&!hardStop.state.result;t++)hardStop.tick(false,t<120)
assert.equal(hardStop.state.result,'flip')
assert(hardStop.rig.body.getAngle()<0)
console.log('PASS R1 half-second correction and high-speed forward rollover')
