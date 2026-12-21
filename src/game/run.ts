import {prepareVehicle,balance,type Options} from './balanceProfile.ts'
import {balanceStep} from './balance.ts'
import {fuelMeter} from './fuel.ts'
import {place,pose,sweep,itemY,type Burst} from './collectibles.ts'
import type {Config,Vehicle} from '../config.ts'
import {createRig,dt} from './vehicle.ts'
import {height} from './terrain.ts'
import {generate,slope} from './course.ts'

export type Outcome='success'|'empty'|'flip'|'stall'|'slip'
export function delivery(c:Config,index:number,base:Vehicle,course?:{x:number,y:number}[],options?:Options){
  const profile=prepareVehicle(base,options),v=profile.v
  const route=c.levels[Math.floor(index/5)].stages[index%5]
  const terrain=course?null:generate(c,index)
  const path=course??terrain!.path
  const rig=createRig(v,path,0,c.gameplay.drag,terrain?.friction,c.gameplay.driving,terrain?.zones,profile.terrain?balance.mudDrag:c.terrain.mudDrag)
  const applyBalance=balanceStep(rig,profile,terrain)
  const stall=c.terrain.stall
  const pickups=place(c,route,path,v),visual=c.collectibles,bursts:Burst[]=[]
  const meter=fuelMeter(c,v,route)
  const state={hillTime:0,slip:0,fuel:Math.min(v.tank,c.fuel.initial*v.startScale),time:0,distance:0,speed:0,rpm:c.fuel.idleRPM,coins:0,camera:0,
    result:null as Outcome|null,settled:false,earned:0,levelBonus:0,score:0,refills:0}
  let stranded=0,inverted=0,anchor=0
  function tick(gas:boolean,brake:boolean){
    if(state.result)return
    const before=pose(rig)
    applyBalance(gas,brake)
    rig.step(gas,brake)
    const pos=rig.body.getPosition(),vel=rig.body.getLinearVelocity()
    state.camera+=.15*(height(path,pos.x+1)-state.camera)
    state.time+=dt
    state.speed=Math.hypot(vel.x,vel.y)*3.6
    const spin=Math.abs(rig.wheels[1].wheel.getAngularVelocity())*v.radius/v.speed
    const target=c.fuel.idleRPM+(v.rpm-c.fuel.idleRPM)*Math.min(1,spin*.82+(gas&&!brake?.16:0))
    state.rpm+=(target-state.rpm)*.12
    state.distance=Math.max(0,Math.min(pos.x,route.meters))
    // A paid tick runs through its contacts and finish before checking empty.
    state.fuel=meter.burn(rig,state.rpm,pos.x-before.x,state.fuel)
    const after=pose(rig)
    while(bursts.length&&state.time-bursts[0].time>visual.effectSeconds)bursts.shift()
    for(const p of pickups){
      if(p.taken||p.x<Math.min(before.x,pos.x)-4)continue
      if(p.x>Math.max(before.x,pos.x)+4)break
      const y=itemY(p,state.time,visual)
      if(!sweep(before,after,rig.vertices,v.radius,p,itemY(p,state.time-dt,visual),y))continue
      p.taken=true
      const gain=p.kind==='fuel'?meter.fill(state.fuel,p.value):p.value
      if(p.kind==='fuel'){state.fuel+=gain;state.refills++}
      else state.coins+=gain
      bursts.push({kind:p.kind,gain,x:p.x,y,time:state.time,camera:state.camera,carX:pos.x})
    }
    meter.missed=pickups.reduce((n,p)=>n+Number(p.kind==='fuel'&&!p.taken&&p.x<pos.x-4),0)
    // Measure sustained effort without uphill progress. Braking or coasting
    // cancels the timer, including a deliberate stop partway up a pass.
    const grade=slope(path,pos.x)
    const forward=vel.x*Math.cos(grade*Math.PI/180)+vel.y*Math.sin(grade*Math.PI/180)
    state.slip=Math.max(0,...rig.wheels.map(w=>-w.wheel.getAngularVelocity()*v.radius-forward))
    if(!gas||brake||!rig.grounded()||grade<stall.stallAngle||pos.x>=anchor+stall.stepGain){
      state.hillTime=0
      anchor=pos.x
    }else state.hillTime+=dt
    const tune=c.gameplay.driving,pitchRate=Math.abs(rig.body.getAngularVelocity())
    const resting=rig.chassis()&&pitchRate<=tune.settleRate
    // A bumper and one wheel can form a stable support even on a slope.
    const upright=Math.cos(rig.body.getAngle()-grade*Math.PI/180)
    stranded=resting&&pitchRate<tune.restSpin&&state.speed/3.6<tune.restSpeed&&
      upright<Math.cos(tune.strandedDegrees*Math.PI/180)?stranded+dt:0
    inverted=resting&&Math.cos(rig.body.getAngle())<Math.cos(c.gameplay.overturnDegrees*Math.PI/180)?inverted+dt:0
    if(inverted>=c.gameplay.overturnSeconds||stranded>=tune.strandedSeconds)state.result='flip'
    else if(pos.x>=route.meters)state.result='success'
    else if(state.fuel<=0)state.result='empty'
    else if(!rig.chassis()&&state.hillTime>=stall.stallSeconds&&forward<=.05)
      state.result=state.slip>=stall.slipSpeed?'slip':'stall'
  }
  return {meter,visual,bursts,state,rig,route,index,v,path,pickups,tick,terrain,recovery:false}
}
export type Run=ReturnType<typeof delivery>
