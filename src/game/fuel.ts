import type {Config,Route,Vehicle} from '../config.ts'
import type {createRig} from './vehicle.ts'
import {dt} from './vehicle.ts'

export function fuelMeter(c:Config,v:Vehicle,route:Route){
  const f=c.fuel
  const meter={meters:0,km:0,used:0,gained:0,waste:0,rate:0,load:0,missed:0,
    get efficiency(){return meter.used>0&&meter.km>.01?meter.km/meter.used:v.efficiency},
    burn(rig:ReturnType<typeof createRig>,rpm:number,dx:number,available:number){
      // Last Planck half-step impulse divided by seconds. Exclude braking torque.
      const torque=rig.wheels.reduce((sum,w)=>sum+Math.max(0,-w.joint.getMotorTorque(2/dt)),0)
      const gas=rig.throttle
      const load=gas>0?Math.min(1,torque/v.torque):0
      const rev=Math.max(0,Math.min(1,(rpm-f.idleRPM)/(v.rpm-f.idleRPM)))
      const km=Math.abs(dx)*route.km/route.meters
      const factor=f.rolling+v.throttleCost*gas+v.rpmCost*rev+v.loadCost*load
      // A separate time term keeps a stationary slipping engine consuming fuel.
      const flow=f.idle*v.idleScale+v.driveRate*gas*(1+rev)/2
      const liters=km/v.efficiency*factor+dt*flow
      const spent=Math.min(available,liters)
      meter.meters+=Math.abs(dx);meter.km+=km;meter.used+=spent
      meter.rate=liters/dt;meter.load=load
      return available-spent
    },
    fill(available:number,liters:number){
      const gain=Math.min(liters,Math.max(0,v.tank-available))
      meter.gained+=gain;meter.waste+=liters-gain
      return gain
    }
  }
  return meter
}
