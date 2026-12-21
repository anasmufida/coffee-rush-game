// Test-only observer. Record the pre-contact pitch and velocity change separately.
import {slope} from '../src/game/course.ts'
export function observe(r){
  const {rig:g,state:s,path}=r,b=g.body
  const m={peakKmh:0,avgKmh:0,airSec:0,brakeSec:0,wheelieSec:0,maxPitch:0,maxOmega:0,
    slipSec:0,groundSec:0,landings:0,landingError:0,impactDv:0,travelCm:0,stall:0,flip:0}
  let sum=0,ticks=0,flight=0,prior=0,lift=0
  function sample(){
    const [rear,front]=g.wheels.map(w=>g.contact(w.wheel))
    const angle=b.getAngle(),pitch=Math.atan2(Math.sin(angle),Math.cos(angle))*180/Math.PI
    const error=pitch-slope(path,b.getPosition().x)
    if(rear||front)m.groundSec+=1/60
    if(g.airTime){m.airSec+=1/60;flight++}
    else{
      if(flight>=9){
        m.landings++
        m.landingError=Math.max(m.landingError,Math.abs(prior))
        m.impactDv=Math.max(m.impactDv,g.impact)
      }
      flight=0
    }
    prior=(error+540)%360-180
    if(rear&&!front&&error>6&&pitch>6&&pitch<85){
      if(++lift>=6)m.wheelieSec+=lift===6?.1:1/60
    }else lift=0
    if(g.braking)m.brakeSec+=1/60
    let slip=false
    for(const {wheel,joint} of g.wheels){
      m.travelCm=Math.max(m.travelCm,100*Math.abs(joint.getJointTranslation()))
      if(!g.contact(wheel))continue
      const a=slope(path,wheel.getPosition().x)*Math.PI/180,u=wheel.getLinearVelocity()
      if(-wheel.getAngularVelocity()*r.v.radius-u.x*Math.cos(a)-u.y*Math.sin(a)>2)slip=true
    }
    if(slip)m.slipSec+=1/60
    m.maxOmega=Math.max(m.maxOmega,Math.abs(b.getAngularVelocity()))
    m.maxPitch=Math.max(m.maxPitch,Math.abs(pitch))
    m.peakKmh=Math.max(m.peakKmh,s.speed)
    sum+=s.speed;m.avgKmh=sum/++ticks
    m.stall=+(s.result==='stall'||s.result==='slip')
    m.flip=+(s.result==='flip')
  }
  return {m,sample}
}
