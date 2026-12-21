import assert from 'node:assert/strict'
import {delivery} from '../src/game/run.ts'
import {height} from '../src/game/terrain.ts'
import {defaults as c} from '../src/defaults.ts'
import {pedals} from './pedals.mjs'
import {observe} from './telemetry.mjs'

const round=n=>typeof n==='number'?+n.toFixed(4):n
const results=new Map()
let first=true
function output(row){
  results.set(row.route+row.mode,row)
  if(first)console.log(Object.keys(row).join(','))
  first=false
  console.log(Object.values(row).map(round).join(','))
}
function run(n,mode){
  const v=c.vehicles[Math.min(3,Math.floor(n/10))]
  const r=delivery(c,n-1,v),g=r.rig,b=g.body,s=r.state,o=observe(r)
  const part=r.terrain.parts.find(p=>p.kind!=='flat'),sign=r.terrain.markers.find(p=>p.x===part.start-9)
  const loads=[0,0]
  let keys,release=-1,firstSign,firstEdge,entry,exit,entryKmh,before,late,frontMax=0,frontMin=1
  g.world.on('post-solve',(contact,impulse)=>{
    const a=contact.getFixtureA().getBody(),d=contact.getFixtureB().getBody()
    if(!a.isStatic()&&!d.isStatic())return
    const idx=g.wheels.findIndex(w=>w.wheel===a||w.wheel===d)
    if(idx>=0)loads[idx]+=impulse.normalImpulses[0]
  })
  for(let k=0;k<5400&&!s.result;k++){
    const x=b.getPosition().x,air=g.airTime>0
    if(k%9===0){
      keys=pedals(r,k,mode)
      if(mode==='lepas'||mode==='ketuk'){
        if(release<0&&x>part.start+5&&g.contact(g.wheels[0].wheel)&&!g.contact(g.wheels[1].wheel))release=k
        keys=release>=0&&k-release<18?[false,mode==='ketuk']:[true,false]
      }
      if(mode==='tanpa')keys=[!air,false]
      if(mode==='tahan-rem')keys=x>=part.start+8&&x<part.start+23?[false,true]:[true,false]
      if(mode==='rem-awal')keys=x>part.start-9&&x<part.end?[s.speed<25,s.speed>30]:[true,false]
      if(mode.startsWith('laju'))keys=[s.speed<+mode.slice(4),false]
    }
    assert(keys)
    loads.fill(0)
    r.tick(...keys);o.sample()
    const front=g.wheels[1].wheel.getPosition().x
    const projected=(u,dy,pad)=>{
      const px=418+(u-b.getPosition().x)*78
      const py=391+(s.camera-height(r.path,u))*78-dy
      return px>418&&px+pad<=1280&&py-pad>90&&py+pad<410
    }
    if(sign&&firstSign===undefined&&projected(sign.x,117,sign.label?67:50))firstSign=s.time
    if(firstEdge===undefined&&projected(part.start,0,0))firstEdge=s.time
    if(front>=part.start&&entry===undefined){entry=s.time;entryKmh=s.speed}
    if(front>=part.end&&exit===undefined)exit=s.speed
    if(loads[0]+loads[1]>0&&x<part.end+5){
      const f=loads[1]/(loads[0]+loads[1])
      if(x>=6&&x<12)before??=f
      if(x>=part.start-8&&x<part.start&&keys[1])late??=f
      frontMax=Math.max(frontMax,f);frontMin=Math.min(frontMin,f)
    }
  }
  assert(Number.isFinite(o.m.maxPitch))
  return {route:n,vehicle:v.id,feature:part.kind,mode,result:s.result??'timeout',seconds:s.time,x:s.distance,
    entryKmh,exitKmh:exit,signSec:entry-firstSign,edgeSec:entry-firstEdge,releaseSec:release<0?undefined:release/60,frontShare:before,
    brakingShare:late,frontMin,frontMax,...o.m}
}
for(const [n,modes] of [[7,['full','pulse','lepas','ketuk']],[9,['full','controlled','air']],[11,['full','controlled','recommended']],
 [13,['full','lepas','ketuk','controlled']],[16,['full','rem-awal','braking']],[21,['full','controlled','recommended']],
 [26,['full','tahan-rem','recommended']],[28,['full','tanpa','air','recommended']],[32,['full','braking']],[40,['full','braking','recommended']]]){
  for(const mode of [...modes,'laju22','laju36','laju55'])output(run(n,mode))
}

// Keep the same entry speed for recovery comparisons. Do not enforce a failure quota.
for(const n of [7,13]){
  const gas=results.get(n+'full')
  for(const action of ['lepas','ketuk']){
    const saved=results.get(n+action)
    assert.equal(saved.entryKmh,gas.entryKmh)
    assert(saved.releaseSec>0&&saved.maxPitch<gas.maxPitch)
    assert.equal(saved.result,'success')
  }
}
assert(results.get('16rem-awal').entryKmh<results.get('16full').entryKmh)
assert.equal(results.get('16rem-awal').result,'success')
assert(results.get('21controlled').travelCm<results.get('21full').travelCm)
assert(results.get('9air').landingError<results.get('9full').landingError)
for(const row of results.values()){
  assert(row.signSec>row.edgeSec&&row.edgeSec>0)
  if(row.mode==='recommended')assert.equal(row.result,'success')
}
