import cfg from '../public/config.json' with {type:'json'}
import {balance,prepareVehicle} from '../src/game/balanceProfile.ts'
import {balanceStep} from '../src/game/balance.ts'
import {fixedClock,createRig} from '../src/game/vehicle.ts'
import {generate} from '../src/game/course.ts'
import {height} from '../src/game/terrain.ts'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

// This experiment deliberately has no Run, fuel, failure detector or reward layer.
const records=[]
function isolate(i,j,variant,hz=60){
  const c=structuredClone(cfg),g=c.terrain.gates[i],v=c.vehicles[j]
  const start=variant==='launch'?60:c.terrain.approach
  if(variant==='short')g.length-=6
  if(variant==='long')g.length+=6
  if(variant==='curve')g.smooth+=2
  if(variant==='slick')g.friction-=.02
  if(variant==='grip')g.friction+=.02
  if(variant==='mass')v.mass*=1.01
  if(variant==='spring')v.hz*=1.03
  c.terrain.approach=start
  const road=generate(c,g.route-1),{path,friction}=road,profile=prepareVehicle(v)
  const rig=createRig(profile.v,path,0,c.gameplay.drag,friction,c.gameplay.driving,[{start,end:start+g.length,passDrag:g.passDrag}],balance.mudDrag),b=rig.body
  const apply=balanceStep(rig,profile,road)
  let peak=0,tick=0,air=0,travel=0,entry=null,rollback=0,clear=false
  if(variant==='boost'){
    b.setLinearVelocity({x:v.speed*1.12,y:0})
    for(const w of rig.wheels){
      w.wheel.setLinearVelocity({x:v.speed*1.12,y:0})
      w.wheel.setAngularVelocity(-v.speed*1.12/v.radius)
    }
  }
  const step=fixedClock(()=>{
    if(clear||tick>=2400)return
    const x=b.getPosition().x
    if(entry===null&&x>=start)entry=b.getLinearVelocity().x
    const brake=variant==='brake'&&tick>=60&&tick<90
    const gas=!(variant==='lift'&&tick>=100&&tick<115)&&!(variant==='pulse'&&tick%120>103)
    apply(gas,brake);rig.step(gas,brake);tick++
    assert(Number.isFinite(b.getPosition().y+b.getAngle()))
    peak=Math.max(peak,b.getPosition().x)
    rollback=Math.max(rollback,peak-b.getPosition().x)
    if(!rig.grounded())air++
    for(const w of rig.wheels){
      travel=Math.max(travel,Math.abs(w.joint.getJointTranslation()))
      const p=w.wheel.getPosition()
      assert(p.y>=height(path,p.x)+v.radius-.055)
    }
    clear=peak>=start+g.length
  })
  while(!clear&&tick<2400)step(1000/hz)
  return {route:g.route,vehicle:v.id,variant,clear,entry,peak:peak-start,rollback,seconds:tick/60,air:air/60,travel}
}
for(let i=0;i<3;i++)for(let j=i;j<=i+1;j++){
  for(const mode of ['full','launch','boost','brake','lift','pulse','short','long','curve','slick','grip','mass','spring']){
    const row=isolate(i,j,mode)
    if(mode==='full')for(const hz of [30,120])assert.deepEqual(isolate(i,j,mode,hz),row)
    if(j===i)assert(!row.clear,JSON.stringify(row))
    else if(mode!=='pulse')assert(row.clear,JSON.stringify(row))
    records.push(row)
    console.log(row.route,row.vehicle,mode,row.clear,Math.round(row.peak),row.seconds.toFixed(2))
  }
}
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(records,null,2))
