import type {Run} from '../src/game/run.ts'
import {dt} from '../src/game/vehicle.ts'

type Part=Run['rig']['body']
function pose(b:Part){
  return {point:{...b.getPosition()},angle:b.getAngle()}
}
function snapshot(r:Run){
  return {run:r,time:r.state.time,camera:r.state.camera,body:pose(r.rig.body),
    wheels:r.rig.wheels.map(w=>({hub:pose(w.wheel),anchor:{...w.joint.getAnchorA()}})),
    pickups:r.pickups.map(p=>({...p})),bursts:r.bursts.slice()}
}

// Mirror the frame remainder across restarts just as the scene's fixedClock does.
// Only paint receives the projection. No transforms are written back to Planck.
export function projector(){
  let pending=0,last:ReturnType<typeof snapshot>|undefined
  return {
    reset(){last=undefined},
    before(r:Run,enabled:boolean){if(enabled)last=snapshot(r)},
    view(r:Run,ms:number){
      pending+=Math.min(ms/1000,dt*4)
      while(pending>=dt-1e-10)pending-=dt
      const prev=last
      if(!prev||prev.run!==r||r.state.result)return r
      const mix=(a:number,b:number)=>a+(b-a)*Math.max(0,pending/dt)
      type Point={x:number,y:number}
      const point=(a:Point,b:Point)=>({x:mix(a.x,b.x),y:mix(a.y,b.y)})
      const part=(a:ReturnType<typeof pose>,b:Part)=>({
        getPosition:()=>point(a.point,b.getPosition()),getAngle:()=>mix(a.angle,b.getAngle())
      })
      const wheels=r.rig.wheels.map(({wheel,joint},i)=>({
        wheel:part(prev.wheels[i].hub,wheel),
        joint:{getAnchorA:()=>point(prev.wheels[i].anchor,joint.getAnchorA())}
      }))
      // Keep pickup visibility and burst birth on the same side of a contact.
      return {...r,state:{...r.state,time:mix(prev.time,r.state.time),camera:mix(prev.camera,r.state.camera)},
        pickups:prev.pickups,bursts:prev.bursts,rig:{body:part(prev.body,r.rig.body),wheels}} as Run
    }
  }
}
