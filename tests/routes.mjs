import {pedals} from './pedals.mjs'
import assert from 'node:assert/strict'
import defaults from '../public/config.json' with {type:'json'}
import {normalize} from '../src/config.ts'
import {delivery} from '../src/game/run.ts'
import {fresh,restore,settle,purchase,recoveryGap} from '../src/player.ts'
const c=normalize(defaults,defaults)
assert.deepEqual(c,defaults)
assert.deepEqual(normalize(null,defaults),defaults)
// Matched-drive regressions. Only these test fixtures expect particular
// outcomes. Gameplay remains independent of ownership and vehicle tier.
const examples=new Map([
  ['13/van','stall'],['26/van','slip'],['26/pickup','slip'],
  ['28/van','success'],['31/hilux','success'],['32/hilux','stall']
])
const player=fresh(c)
let worst=10,maxTime=0,failed=[]
for(let i=0;i<40;i++)for(const v of c.vehicles){
  const r=delivery(c,i,v),s=r.state
  let keys,peak=0
  for(let t=0;t<5400&&!s.result;t++){
    if(t%9===0)keys=pedals(r,t,v.id==='van'?'recommended':'balanced')
    r.tick(...keys)
    peak=Math.max(peak,s.distance)
    worst=Math.min(worst,s.fuel)
  }
  maxTime=Math.max(maxTime,s.time)
  const expected=examples.get((i+1)+'/'+v.id)
  if(expected)assert.equal(s.result,expected)
  const gate=c.terrain.gates.findIndex(g=>g.route===i+1)
  if(gate>=0&&c.vehicles.indexOf(v)<=gate){
    assert(['stall','slip','flip'].includes(s.result)&&s.fuel>0)
    continue
  }
  const ascent=r.terrain.ascent
  const previousTier=c.vehicles.indexOf(v)<c.terrain.gates.filter(g=>g.route<=i+1).length
  if(ascent&&previousTier&&s.result!=='success'){
    assert(peak>=ascent.start&&peak<ascent.end&&s.fuel>0,JSON.stringify([i+1,v.id,peak]))
    assert(['stall','slip','flip'].includes(s.result))
    continue
  }
  if(s.result!=='success'){failed.push([i,v.id,s.result,s.distance]);continue}
  assert.equal(s.refills,4)
  assert.equal(s.coins,80)
  if(v.id===player.selected&&player.completed.length===i){
    assert(settle(player,r,c))
    assert(!settle(player,r,c))
    assert.equal(player.completed.length,i+1)
    for(const car of c.vehicles.slice(1))if(car.unlock===i+1){
      assert(purchase(player,car))
      assert(!purchase(player,car))
    }
    assert.deepEqual(restore(c,JSON.stringify(player)),player)
  }
}
console.log({worst,maxTime,failed})
assert.equal(failed.length,0)
assert.equal(player.completed.length,40)
assert.equal(player.owned.length,4)
const p=fresh(c)
assert(!purchase(p,c.vehicles[1]))
assert.deepEqual(restore(c,'{oops'),p)
const r=delivery(c,0,c.vehicles[0])
r.state.fuel=.00001;r.tick(false,false)
assert.equal(r.state.result,'empty')
settle(p,r,c);assert.equal(p.failures,1)
const f=delivery(c,0,c.vehicles[0])
f.rig.body.setTransform({x:0,y:1.15},Math.PI)
f.rig.wheels.forEach(({wheel},i)=>wheel.setTransform({x:(i?-.5:.5)*f.v.wheelbase,y:1.77},Math.PI))
for(let i=0;i<150&&!f.state.result;i++)f.tick(false,false)
assert.equal(f.state.result,'flip')
console.log('PASS 160 expected outcomes, saves, rewards, unlocks, empty & flip')
const replay=delivery(c,0,c.vehicles[0])
for(let i=0;i<2400&&!replay.state.result;i++)replay.tick(true,false)
const before=player.balance
assert(settle(player,replay,c))
assert.equal(player.balance-before,23)
assert.equal(player.completed.length,40)
assert.equal(player.level,8)
assert.equal(player.stage,5)
const broke=fresh(c)
broke.completed=Array.from({length:20},(_,i)=>i)
assert(!purchase(broke,c.vehicles[2]))
assert.equal(broke.balance,0)
const fixed=normalize({levels:[{stages:[{meters:-5,environment:'oops'}]}],vehicles:[{speed:-1}]},defaults)
assert.deepEqual(fixed,defaults)
console.log('PASS replay, completion, insufficient balance, field fallback')

for(const [i,g] of c.terrain.gates.entries()){
  const old=c.vehicles[i],target=c.vehicles[i+1]
  const p=fresh(c)
  p.completed=Array.from({length:g.route-1},(_,n)=>n)
  p.owned=c.vehicles.slice(0,i+1).map(v=>v.id)
  p.selected=old.id
  p.balance=target.price-45
  assert.equal(recoveryGap(p,c),45)
  const job=delivery(c,0,old);job.recovery=true
  let input
  for(let t=0;t<3600&&!job.state.result;t++){
    if(t%9===0)input=pedals(job,t,'recommended')
    job.tick(...input)
  }
  assert.equal(job.state.result,'success')
  assert(settle(p,job,c));assert(!settle(p,job,c))
  assert.equal(job.state.earned,45);assert.equal(p.completed.length,g.route-1)
  assert(purchase(p,target));assert.equal(recoveryGap(p,c),0)
  const hold=delivery(c,g.route-1,old)
  while(hold.state.distance<22&&hold.state.time<8)hold.tick(true,false)
  for(let k=0;k<240;k++)hold.tick(false,true)
  assert.equal(hold.state.hillTime,0);assert.equal(hold.state.result,null)
}
console.log('PASS recovery cap, no double payment, braking on all three passes')
