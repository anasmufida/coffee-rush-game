import {delivery} from '../src/game/run.ts'
import {fixedClock} from '../src/game/vehicle.ts'
import {slope} from '../src/game/course.ts'
import cfg from '../public/config.json' with {type:'json'}
import {pedals} from './pedals.mjs'
import assert from 'node:assert/strict'

function touching(part){
  for(let e=part.getContactList();e;e=e.next)if(e.contact.isTouching()&&e.other.isStatic())return true
  return false
}
export function simulate(i,j,mode,hz=60,unlimited=false,path){
  const v=cfg.vehicles[j],r=delivery(cfg,i,v,path),{rig,state:s}=r,b=rig.body
  let tick=0,air=0,streak=0,lift=0,wheelies=0,liftTicks=0,peak=0,brakes=0,gas=0,landings=0,recovered=0
  let back=0,forward=0,prev=0,pending=0,keys
  const step=fixedClock(()=>{
    if(s.result||tick>=5400)return
    if(tick%9===0)keys=pedals(r,tick,mode)
    gas+=+keys[0];brakes+=+keys[1]
    if(unlimited)s.fuel=v.tank
    r.tick(...keys);tick++
    const a=b.getAngle(),angle=Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI
    const delta=angle-slope(r.path,b.getPosition().x)
    const [rear,front]=rig.wheels.map(w=>touching(w.wheel)),body=touching(b)
    assert(Number.isFinite(s.speed+a+s.distance))
    peak=Math.max(peak,Math.abs(angle))
    if(Math.abs(angle)>=100&&Math.abs(prev)<100){if(angle>0)back++;else forward++}
    prev=angle
    if(rear&&!front&&!body&&delta>6&&angle>6&&angle<85){
      if(++lift===6)wheelies++
      if(lift>=6)liftTicks+=lift===6?6:1
    }else lift=0
    if(!rear&&!front&&!body){air++;streak++}
    else{
      if(streak>=9){landings++;pending=60}
      streak=0
    }
    if(pending>0){
      pending--
      if(rear&&front&&Math.abs(delta)<12&&Math.abs(b.getAngularVelocity())<1){recovered++;pending=0}
    }
  })
  while(!s.result&&tick<5400)step(1000/hz)
  return {route:i+1,vehicle:v.id,mode,result:s.result??'timeout',seconds:tick/60,meters:s.distance,
    wheelies,wheelieSec:liftTicks/60,maxAngle:peak,back,forward,airSec:air/60,landings,recovered,
    brakeSec:brakes/60,gasSec:gas/60,fuel:s.fuel,finalAngle:prev}
}

if(import.meta.main){
  const modes=['full','pulse','controlled','braking','air','aggressive','poor','recommended','balanced']
  let header=true
  for(let i=0;i<40;i++)for(let j=0;j<4;j++){
    if(process.argv[2]&&j!==+process.argv[2])continue
    for(const mode of modes){
      const row=simulate(i,j,mode)
      if(header)console.log(Object.keys(row).join(','))
      header=false
      console.log(Object.values(row).join(','))
      if(mode==='balanced'&&j>=Math.min(3,Math.floor((i+1)/10)))assert.equal(row.result,'success')
    }
  }
}
