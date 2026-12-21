import {pedals} from './pedals.mjs'
import {delivery} from '../src/game/run.ts'
import {height} from '../src/game/terrain.ts'
import {generate} from '../src/game/course.ts'
import {fixedClock} from '../src/game/vehicle.ts'
import c from '../public/config.json' with {type:'json'}
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

function drive(i,j,mode,hz=60){
  const r=delivery(c,i,c.vehicles[j]),s=r.state,b=r.rig.body
  let tick=0,gas=false,brake=false,air=0,max=0,brakes=0,peak=0
  const advance=fixedClock(()=>{
    if(s.result||tick>=5400)return
    if(mode==='recommended'||mode==='balanced'){
      if(tick%9===0)[gas,brake]=pedals(r,tick,mode)
    }else if(tick%12===0){
      const u=s.speed/3.6
      const target=mode==='full'?99:mode==='controlled'?12:11
      gas=u<target
      brake=mode==='braking'&&u>target+1
    }
    r.tick(gas,brake)
    tick++;brakes+=+brake
    assert(Number.isFinite(s.speed+s.rpm+s.distance+b.getAngle()))
    peak=Math.max(peak,s.distance)
    max=Math.max(max,s.speed)
    air+=+!r.rig.grounded()
  })
  while(!s.result&&tick<5400)advance(1000/hz)
  return {route:i+1,seed:r.terrain.seed,vehicle:r.v.id,mode,result:s.result??'timeout',
    meters:peak,seconds:s.time,remaining:s.fuel,coins:s.coins,maxKmh:max,air:air/60,brake:brakes/60}
}
const out=[]
for(let i=0;i<40;i++){
  const a=generate(c,i)
  assert.deepEqual(a,generate(c,i))
  assert(a.path.every(p=>Math.abs(height(a.path,p.x)-p.y)<1e-8))
  for(let j=0;j<4;j++)for(const mode of ['full','controlled','braking','recommended','balanced']){
    const row=drive(i,j,mode)
    out.push(row)
    if(row.result!=='success')console.log(row.route,row.vehicle,mode,row.result,row.meters.toFixed(1),row.remaining.toFixed(2))
    if(a.gate&&mode==='recommended')for(const hz of [30,120])assert.deepEqual(drive(i,j,mode,hz),row)
  }
  if(i%5===4)console.log('through',i+1)
}
if(process.argv[2])writeFileSync(process.argv[2],[Object.keys(out[0]),...out.map(Object.values)].join('\n')+'\n')
for(const row of out){
  const minimum=c.terrain.gates.filter(g=>g.route<=row.route).length
  const rank=c.vehicles.findIndex(v=>v.id===row.vehicle)
  if(row.mode==='balanced'&&rank>=minimum)assert.equal(row.result,'success',JSON.stringify(row))
  if(c.terrain.gates.some(g=>g.route===row.route)&&rank<minimum)assert(row.meters<c.terrain.approach+c.terrain.gates[minimum-1].length,JSON.stringify(row))
}
