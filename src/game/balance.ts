import {balance,type prepareVehicle} from './balanceProfile.ts'
import {dt,type createRig} from './vehicle.ts'
import type {generate} from './course.ts'

function smoothstep(value:number){
  const u=Math.min(1,Math.max(0,value))
  return u*u*(3-2*u)
}

export function balanceStep(g:ReturnType<typeof createRig>,profile:ReturnType<typeof prepareVehicle>,road:ReturnType<typeof generate>|null){
  const {v,p,ground,terrain,progressive,band,lever,mix}=profile
  const rocks=progressive?(road?.parts.filter(part=>part.kind==='rock')??[]):[]
  return (gas:boolean,brake:boolean)=>{
    const speed=g.body.getLinearVelocity().x
    const [rear,front]=g.wheels
    // Resist travel only at a loaded hub on soft ground. Drag fades at rest.
    if(terrain&&road?.mud.length)for(const {wheel} of g.wheels){
      const x=wheel.getPosition().x
      if(!g.contact(wheel)||!road.mud.some(m=>x>=m.start&&x<m.end))continue
      const vx=wheel.getLinearVelocity().x
      const resistance=p.mud
      wheel.applyForceToCenter({x:-.5*v.mass*resistance*vx,y:0},true)
    }
    // Convert the last solved axle torque into an exaggerated load-transfer
    // moment. Gate by current command and wheel contact, never by hold time.
    if(ground&&gas&&!brake&&g.throttle&&g.contact(rear.wheel)){
      const drive=Math.max(0,-rear.joint.getMotorTorque(2/dt)/v.radius)
      if(progressive){
        const u=Math.max(0,Math.min(1,(speed*3.6-balance.onset)/band))
        const cubic=smoothstep(u)
        // J hanya mengubah kurva momen gas. Tidak ada memori torsi antar-tick.
        const ramp=mix?cubic+mix*(u**3*(10-15*u+6*u*u)-cubic):cubic
        // Cap reaction spikes on recontact; no torque is stored on release.
        const flat=Math.min(drive*lever,g.body.getInertia()*balance.limit*g.throttle)*ramp
        // Blend toward G's traction moment as the axles encounter rocks.
        const x=g.body.getPosition().x
        let rough=0
        for(const p of rocks){
          const edge=Math.min(x-p.start,p.end-x)
          rough=Math.max(rough,smoothstep((edge+v.wheelbase/2)/balance.rockBlend))
        }
        g.body.applyTorque(flat+(drive*p.rock-flat)*rough,true)
      }else g.body.applyTorque(drive*p.rock,true)
    }
    // Rear-only brake response starts on this tick, before front contact.
    if(progressive&&brake&&g.contact(rear.wheel)&&!g.contact(front.wheel)){
      const nose=Math.max(0,Math.sin(g.body.getAngle()))
      const rise=Math.max(0,g.body.getAngularVelocity())
      g.body.applyTorque(-g.body.getInertia()*Math.min(balance.brakeLimit,nose*balance.angleGain+rise*balance.rateGain),true)
    }
    if(ground&&brake&&g.braking&&g.contact(front.wheel)){
      const stop=Math.max(0,front.joint.getMotorTorque(2/dt)/v.radius)
      // Ease the extra nose-down moment at cruising speed. Preserve full
      // stoppie authority at 14 m/s and the original wheel braking force.
      const fraction=Math.min(1,Math.max(0,speed/balance.brakeSpeed))
      g.body.applyTorque(-stop*p.stop*fraction**4,true)
    }
  }
}
