import assert from 'node:assert/strict'
import c from '../public/config.json' with {type:'json'}
import {delivery} from '../src/game/run.ts'
import {pedals} from './pedals.mjs'
import {fresh,settle} from '../src/player.ts'
import {normalize} from '../src/config.ts'
import {defaults} from '../src/defaults.ts'

const van=c.vehicles[0],run=()=>delivery(c,0,van)
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,[a,b].join(' != '))
const legacy=structuredClone(c)
for(const v of legacy.vehicles)for(const key of ['startScale','idleScale','driveRate','throttleCost','loadCost','rpmCost'])delete v[key]
legacy.fuel={initial:2,pickup:1.1,idle:.008}
const recovered=normalize(legacy,defaults)
assert.equal(recovered.fuel.idle,.008)
assert.deepEqual(recovered.vehicles,c.vehicles)
for(const v of c.vehicles){
  const r=delivery(c,0,v)
  for(let i=0;i<180;i++)r.tick(false,false)
  const start=r.state.fuel
  for(let i=0;i<600;i++)r.tick(false,false)
  const idle=start-r.state.fuel
  close(idle,10*c.fuel.idle*v.idleScale)
  console.log('idle 10s',v.id,idle)
}
for(const [i,g] of c.terrain.gates.entries()){
  const v=c.vehicles[i],r=delivery(c,g.route-1,v)
  let slow=0,burn=0,maxLoad=0
  for(let k=0;k<3600&&!r.state.result;k++){
    const prior=r.state.fuel
    r.tick(true,false)
    if(r.state.hillTime>0&&r.state.speed<2){
      slow++;burn+=prior-r.state.fuel
      maxLoad=Math.max(maxLoad,r.meter.load)
    }
  }
  console.log('hill',g.route,r.state.result,slow,burn,maxLoad)
  assert(['slip','stall'].includes(r.state.result)&&r.state.fuel>0)
  assert(slow>0&&burn>slow/60*c.fuel.idle*v.idleScale)
}
const rev=run()
for(const part of [rev.rig.body,...rev.rig.wheels.map(w=>w.wheel)])part.setLinearVelocity({x:-5,y:0})
rev.tick(false,false)
assert(rev.rig.body.getPosition().x<0&&rev.meter.km>0&&rev.state.fuel<c.fuel.initial)

function atStart(r,x){
  const p=r.pickups.find(p=>p.kind==='fuel')
  r.pickups.splice(0,r.pickups.length,{...p,x,y:1.2})
}
const capped=run()
capped.state.fuel=van.tank-.031
atStart(capped,0)
capped.tick(false,false)
close(capped.state.fuel,van.tank)
close(capped.meter.gained+capped.meter.waste,c.fuel.pickup)
close(capped.bursts[0].gain,capped.meter.gained)
for(let i=0;i<30;i++)capped.tick(false,false)
assert.equal(capped.state.refills,1)
console.log('partial refill',capped.meter.gained,capped.meter.waste)
const fast=delivery(c,0,c.vehicles[3])
atStart(fast,2.8)
for(const part of [fast.rig.body,...fast.rig.wheels.map(w=>w.wheel)])part.setLinearVelocity({x:22,y:0})
fast.tick(false,false)
assert(fast.state.speed>70&&fast.state.refills===1)
console.log('high speed',fast.state.speed)
const fail=run(),player=fresh(c)
fail.state.fuel=.000001
atStart(fail,3.1)
fail.tick(false,false)
assert.equal(fail.state.result,'empty')
assert.equal(fail.state.refills,0)
assert(settle(player,fail,c)&&!settle(player,fail,c))
assert.equal(player.failures,1);assert.equal(player.completed.length,0);assert.equal(player.balance,0)
const rescue=run()
rescue.state.fuel=.000001
atStart(rescue,0)
rescue.tick(false,false)
close(rescue.state.fuel,c.fuel.pickup);assert.equal(rescue.state.result,null)
for(const gap of [.02,1]){
  const r=run()
  while(r.state.distance<220)r.tick(true,false)
  r.state.fuel=.000001
  const end=r.route.meters
  r.route.meters=r.state.distance+gap
  r.tick(true,false)
  r.route.meters=end
  assert.equal(r.state.result,gap<.1?'success':'empty')
}
console.log('PASS reverse, partial, high speed, settlement, contact and finish at depletion')
for(const mode of ['full','recommended']){
  for(const skip of [-1,0,1,2,3]){
    const r=run()
    if(skip>=0)r.pickups.splice(r.pickups.indexOf(r.pickups.filter(p=>p.kind==='fuel')[skip]),1)
    let pair
    for(let t=0;t<5400&&!r.state.result;t++){
      if(t%9===0)pair=pedals(r,t,mode)
      r.tick(...pair)
    }
    console.log('route 1',mode,'omit',skip+1,r.state.result,r.state.refills,r.state.fuel.toFixed(3))
    assert(r.state.result)
    if(skip<0)assert.equal(r.state.refills,4)
    if(mode==='full'&&skip>=0)assert.equal(r.state.result,'empty')
  }
}

// R20 is a traction gate. A careful Hilux run can miss any one can.
for(let skip=0;skip<4;skip++){
  const r=delivery(c,19,c.vehicles[2])
  const can=r.pickups.filter(p=>p.kind==='fuel')[skip]
  assert(can)
  r.pickups.splice(r.pickups.indexOf(can),1)
  let keys
  for(let t=0;t<5400&&!r.state.result;t++){
    if(t%9===0)keys=pedals(r,t,'balanced')
    r.tick(...keys)
  }
  assert.equal(r.state.result,'success','R20 without can '+(skip+1))
  assert.equal(r.state.refills,3)
  assert(r.state.fuel>0)
}
console.log('PASS R20 single missed fuel pickup at each position')
