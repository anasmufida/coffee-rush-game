// Run with Node 24. Optional vehicle index for sharding. Emit one JSON record per case.
import assert from 'node:assert/strict'
import cfg from '../public/config.json' with {type:'json'}
import {delivery} from '../src/game/run.ts'
import {drivingTrack,tracks} from './drivingTracks.ts'
import {simulate} from './driving.mjs'
import {pedals} from './pedals.mjs'

const modes=['full','controlled','pulse','braking','air','aggressive','poor','recommended']
const emit=data=>console.log(JSON.stringify(data))

// First axle to touch, travel and re-contact after a flight of at least 150 ms.
function contactTest(v,id,mode){
  const r=delivery(cfg,0,v,drivingTrack(id)),g=r.rig
  const row={track:id,vehicle:v.id,mode,front:0,rear:0,both:0,chassis:0,compression:0,extension:0,
    peakImpact:0,slipTicks:0,bounces:0,settled:0,settleTicks:0}
  let pair,last=-100,pending=false
  for(let t=0;t<5400&&!r.state.result;t++){
    if(t%9===0)pair=pedals(r,t,mode)
    const prior=g.airTime
    r.state.fuel=v.tank
    r.tick(...pair)
    const [rear,front]=g.wheels.map(w=>g.contact(w.wheel))
    for(const w of g.wheels){
      const travel=w.joint.getJointTranslation()
      row.compression=Math.max(row.compression,travel)
      row.extension=Math.max(row.extension,-travel)
    }
    if((front||rear)&&r.state.slip>=cfg.terrain.stall.slipSpeed)row.slipTicks++
    if(prior>=.15&&!g.airTime){
      row[g.chassis()?'chassis':rear&&front?'both':rear?'rear':'front']++
      row.peakImpact=Math.max(row.peakImpact,g.impact)
      last=t;pending=true
    }
    if(pending&&t-last<30&&g.airTime>0&&prior===0)row.bounces++
    if(pending&&t-last<60&&front&&rear&&Math.abs(g.body.getAngularVelocity())<1){
      row.settled++;row.settleTicks+=t-last;pending=false
    }
  }
  emit({...row,result:r.state.result??'timeout'})
}

function pedalTest(v){
  const r=delivery(cfg,0,v,drivingTrack('flat'))
  const speed=()=>r.state.speed/3.6
  for(let i=0;i<60;i++)r.tick(true,false)
  const launch=speed()
  for(let i=0;i<240&&speed()<10;i++)r.tick(true,false)
  const atRelease=speed()
  for(let i=0;i<30;i++)r.tick(false,false)
  const coast=speed(),x=r.state.distance
  let ticks=0
  while(speed()>.1&&ticks<240){r.tick(false,true);ticks++}
  assert(ticks<240)
  emit({track:'pedals',vehicle:v.id,launch,atRelease,coast,stop:r.state.distance-x,seconds:ticks/60})
}

for(const [j,v] of cfg.vehicles.entries()){
  if(process.argv[2]&&+process.argv[2]!==j)continue
  pedalTest(v)
  for(const id of Object.keys(tracks)){
    for(const mode of modes)emit({track:id,...simulate(0,j,mode,60,true,drivingTrack(id))})
    for(const mode of ['full','air','poor'])contactTest(v,id,mode)
  }
  for(const [i,g] of cfg.terrain.gates.entries()){
    for(const mode of modes)emit({track:'gate'+(i+1),...simulate(g.route-1,j,mode,60,true)})
  }
}
