import assert from 'node:assert/strict'
import {createRig,fixedClock} from '../src/game/vehicle.ts'
import {delivery} from '../src/game/run.ts'
import {height} from '../src/game/terrain.ts'
import {normalize} from '../src/config.ts'
import {defaults} from '../src/defaults.ts'
import cfg from '../public/config.json' with {type:'json'}
import {finish,circuit} from './track.ts'
assert.deepEqual(normalize(cfg,defaults),cfg)
const legacy=structuredClone(cfg)
for(const v of legacy.vehicles){
  for(const key of ['response','grip','braking','centerX','centerY'])delete v[key]
}
assert.deepEqual(normalize(legacy,defaults),cfg)
const invalid={response:0,grip:-1,braking:Infinity,centerX:5,centerY:5}
assert.deepEqual(normalize({vehicles:[invalid]},defaults).vehicles[0],defaults.vehicles[0])
const path=circuit(),flat=[{x:-40,y:0},{x:500,y:0}]
function trial(v,hz){
  const r=createRig(v,path),b=r.body
  let air=0,tilt=0,travel=0,peak=0,t=0,start,climb,down,rolling=0,omega=0
  const frame=fixedClock(()=>{
    if(b.getPosition().x>=finish)return
    const speedX=b.getLinearVelocity().x
    r.step(speedX<10,speedX>11&&r.grounded());t++
    const {x,y}=b.getPosition()
    assert(Number.isFinite(x+y+b.getAngle()))
    const a=Math.abs(b.getAngle()*180/Math.PI)
    tilt=Math.max(tilt,a)
    const speed=Math.hypot(b.getLinearVelocity().x,b.getLinearVelocity().y)*3.6
    peak=Math.max(peak,speed)
    if(x>=155&&start===undefined)start=t
    if(x>=188&&climb===undefined)climb=(t-start)/60
    if(x>=224&&down===undefined)down=speed
    if(x>=228&&x<300){
      rolling=Math.max(rolling,a)
      omega=Math.max(omega,Math.abs(b.getAngularVelocity()))
      for(const w of r.wheels)travel=Math.max(travel,Math.abs(w.joint.getJointTranslation()))
    }
    if(!r.grounded())air++
    for(const w of r.wheels){
      const p=w.wheel.getPosition()
      assert(p.y>=height(path,p.x)+v.radius-.04)
    }
  })
  for(let i=0;i<60*hz&&b.getPosition().x<finish;i++)frame(1000/hz)
  assert(b.getPosition().x>=finish&&tilt<90&&travel<.32)
  return {trackS:t/60,peakKmh:peak,climbS:climb,downKmh:down,airS:air/60,maxPitch:tilt,wavePitch:rolling,waveOmega:omega,travelCm:travel*100}
}
function climb(v,a){
  let y=0
  const p=[{x:-40,y:0}]
  for(let x=0;x<=70;x+=.5){
    p.push({x,y});y+=.5*Math.tan(a*Math.min(1,Math.max(0,(x-3)/5))*Math.PI/180)
  }
  const r=createRig(v,p)
  for(let i=1;i<=1200;i++){
    r.step(true,false)
    if(r.body.getPosition().x>=45)return i/60
  }
  return null
}
function straight(v){
  const r=createRig(v,flat),b=r.body
  let a1,to36,brake,stop,max=0
  for(let t=1;t<=600;t++){
    r.step(true,false)
    const u=b.getLinearVelocity().x
    if(t===60)a1=u
    max=Math.max(max,u*3.6)
    if(u>=10&&!to36){
      to36=t/60
      const rig=createRig(v,flat)
      for(let k=0;k<t;k++)rig.step(true,false)
      const x=rig.body.getPosition().x
      for(let k=1;k<240;k++){
        rig.step(false,true)
        if(Math.abs(rig.body.getLinearVelocity().x)<.1){
          stop=k/60;brake=rig.body.getPosition().x-x;break
        }
      }
    }
  }
  assert(brake>0&&brake<10&&a1>0)
  return {a1,to36,max,brake,stop}
}
function inversion(v){
  const r=delivery(cfg,0,v)
  r.rig.body.setTransform({x:0,y:1.15},Math.PI)
  r.rig.wheels.forEach(({wheel},i)=>wheel.setTransform({x:(i?-.5:.5)*v.wheelbase,y:1.77},Math.PI))
  for(let i=0;i<150&&!r.state.result;i++){
    r.tick(false,false)
  }
  assert.equal(r.state.result,'flip')
  return r.state.time
}
const result=[]
for(const v of cfg.vehicles){
  const track=trial(v,60)
  for(const hz of [30,120])assert.deepEqual(trial(v,hz),track)
  let slope=0,at35
  for(let a=20;a<=55;a++){
    const seconds=climb(v,a)
    if(seconds)slope=a
    if(a===35)at35=seconds
  }
  result.push({id:v.id,...straight(v),...track,slope,at35,flipS:inversion(v)})
}
// Guard against restoring the old uniform launch or losing the steep climb.
for(const [i,row] of result.entries()){
  assert(row.at35>0&&row.slope>=35&&row.flipS>=cfg.gameplay.overturnSeconds-1e-6)
  if(i)assert(row.a1>result[i-1].a1+.35&&row.to36<result[i-1].to36)
}
console.log(JSON.stringify(result,(_,x)=>typeof x==='number'?+x.toFixed(4):x,2))
