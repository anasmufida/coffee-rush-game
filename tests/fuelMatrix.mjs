import {delivery} from '../src/game/run.ts'
import c from '../public/config.json' with {type:'json'}
import {pedals} from './pedals.mjs'
import {height} from '../src/game/terrain.ts'
import assert from 'node:assert/strict'
const modes=['full','controlled','pulse','momentum','coast','braking','aggressive','recommended']
function input(r,k,mode){
  if(mode==='momentum'||mode==='coast'){
    const x=r.state.distance,u=r.state.speed/3.6
    const down=height(r.path,x+9)<height(r.path,x+1)-.8
    if(!r.rig.grounded())return pedals(r,k,'air')
    if(mode==='coast')return [!down||u<5,false]
    return [u<(down?6:11),u>(down?11:14)]
  }
  return pedals(r,k,mode)
}
const unlimited=process.argv[3]==='unlimited'
console.log('route,vehicle,strategy,result,seconds,meters,km,usedL,remainingL,refills,missed,wasteL,kmPerL,coins,gainedL,lowestL,angle,vx,vy')
for(const [j,v] of c.vehicles.entries()){
 if(process.argv[2]&&j!==+process.argv[2])continue
 for(let i=0;i<40;i++)for(const mode of unlimited?['full','recommended']:modes){
  const r=delivery(c,i,v),s=r.state,b=r.rig.body
  let x=0,meters=0,used=0,waste=0,gain=0,lowest=s.fuel,keys
  for(let k=0;k<5400&&!s.result;k++){
    if(k%9===0)keys=input(r,k,mode)
    if(unlimited)s.fuel=v.tank
    const start=s.fuel,n=s.refills
    r.tick(...keys)
    meters+=Math.abs(b.getPosition().x-x);x=b.getPosition().x
    const added=n===s.refills?0:r.bursts.filter(p=>p.time===s.time&&p.kind==='fuel').reduce((n,p)=>n+p.gain,0)
    used+=start+added-s.fuel;gain+=added;waste+=(s.refills-n)*(r.route.refillLiters||c.fuel.pickup)-added
    lowest=Math.min(lowest,s.fuel)
  }
  const km=meters*r.route.km/r.route.meters
  const missed=r.pickups.filter(p=>p.kind==='fuel'&&!p.taken&&p.x<x-4).length
  if(r.meter){
    assert(Math.abs(used-r.meter.used)<1e-7)
    assert(Math.abs(km-r.meter.km)<1e-7)
    assert(Math.abs(waste-r.meter.waste)<1e-7)
    assert(Math.abs(gain-r.meter.gained)<1e-7)
  }
  console.log([i+1,v.id,mode,s.result??'timeout',s.time,meters,km,used,s.fuel,s.refills,missed,waste,km/used,s.coins,gain,lowest,b.getAngle(),b.getLinearVelocity().x,b.getLinearVelocity().y].join(','))
 }
}
