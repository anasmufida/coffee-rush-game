// Run with Node 24: node tools/vehicle-smoke.mjs
import assert from 'node:assert/strict'
import config from '../public/config.json' with {type:'json'}
import {createRig, dt, fixedClock, validateVan} from '../src/game/vehicle.ts'
import {road,height,finish} from '../src/game/terrain.ts'

const van=config.vehicles.find(v=>v.id==='van')
validateVan(van)
assert.throws(()=>validateVan({...van,radius:0}))
const path=road()
const flat=[{x:-40,y:0},{x:500,y:0}]
function check(rig,terrain){
  const {body,wheels}=rig
  assert.equal(rig.world.getJointCount(),2)
  for(const part of [body,...wheels.map(w=>w.wheel)]){
    const {x,y}=part.getPosition()
    assert([x,y,part.getAngle(),part.getAngularVelocity()].every(Number.isFinite))
    const ground=terrain===flat?0:height(terrain,x)
    assert(y>=ground+(part===body?0.5:van.radius-0.025),'road penetration')
  }
  for(const {joint,wheel} of wheels){
    const hub=body.getLocalPoint(wheel.getPosition())
    assert(Math.abs(joint.getJointTranslation())<0.3)
    assert(Math.abs(Math.abs(hub.x)-van.wheelbase/2)<0.02)
  }
}
function repeat(rig,frames,gas,brake,terrain=flat){
  for(let i=0;i<frames;i++){
    rig.step(gas,brake)
    check(rig,terrain)
  }
}
function stable(rig){
  assert(rig.grounded())
  assert(Math.abs(rig.body.getAngularVelocity())<0.05)
  assert(Math.abs(rig.body.getLinearVelocity().y)<0.05)
}
for(let n=0;n<10;n++){
  const rig=createRig(van,flat,1)
  repeat(rig,120,false,false)
  stable(rig)
  assert(Math.abs(rig.body.getPosition().y-0.92)<0.02)
  repeat(rig,180,true,false)
  assert(rig.body.getLinearVelocity().x>10)
  assert(rig.wheels.every(w=>w.wheel.getAngle()<-25))
  repeat(rig,30,false,false)
  assert(rig.body.getLinearVelocity().x>8)
  repeat(rig,120,true,true)
  assert(Math.abs(rig.body.getLinearVelocity().x)<0.1)
  stable(rig)

  const run=createRig(van,path)
  let air=0,landed=false,brake=0,braked=false
  for(let tick=0;tick<2400 && run.body.getPosition().x<finish;tick++){
    const x=run.body.getPosition().x
    if(!braked && x>=28){braked=true;brake=15+n}
    repeat(run,1,true,brake-->0,path)
    if(x>135&&!run.grounded())air++
    if(air>5 && run.grounded())landed=true
  }
  assert(braked&&landed&&run.body.getPosition().x>=finish)
  repeat(run,120,false,true,path)
  stable(run)
}
console.log('PASS 10x drop 1 m, acceleration, coast, brake priority, crest braking, hills, landing and finish')
const distances=[30,60,120].map(hz=>{
  const rig=createRig(van,path)
  let ticks=0
  const frame=fixedClock(()=>{rig.step(true,false);ticks++})
  for(let i=0;i<hz*18;i++)frame(1000/hz)
  assert.equal(ticks,18/dt)
  return rig.body.getPosition().x
})
assert(Math.max(...distances)-Math.min(...distances)<1)
console.log('PASS 30/60/120 Hz at 18 s (m)',distances)
