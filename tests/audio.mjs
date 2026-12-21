import assert from 'node:assert/strict'
import {targets,profiles,telemetry} from '../src/game/engineSound.ts'
import {delivery} from '../src/game/run.ts'
import cfg from '../public/config.json' with {type:'json'}
for(const v of cfg.vehicles){
  const r=delivery(cfg,4,v),p=profiles[v.id]
  const idle=targets(p,telemetry(r,false,false))
  let highest=0,slope=0,impacts=0
  for(let i=0;i<2400&&!r.state.result;i++){
    const {x,y}=r.rig.body.getLinearVelocity()
    r.tick(true,false)
    const d=telemetry(r,true,false),a=targets(p,d)
    assert.equal(d.rpm,r.state.rpm)
    highest=Math.max(highest,a.hz)
    slope=Math.max(slope,d.grade)
    const after=r.rig.body.getLinearVelocity()
    if(Math.hypot(after.x-x,after.y-y)>1.65)impacts++
    assert(a.hz>=p.idle&&a.hz<=p.top)
  }
  assert(highest>idle.hz*2&&slope>.2)
  const flat={rpm:4500,max:v.rpm,gas:true,grade:0,grounded:true,brake:false}
  const climb=targets(p,{...flat,grade:.36})
  const gas=targets(p,flat)
  assert(climb.cutoff>gas.cutoff&&climb.gain>gas.gain)
  assert(targets(p,{...flat,gas:false}).gain<gas.gain)
  assert(targets(p,{...flat,brake:true}).gain<gas.gain)
  console.log(v.id,'PASS Hz',idle.hz,highest.toFixed(1),'impacts',impacts)
}
