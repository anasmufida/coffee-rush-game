import assert from 'node:assert/strict'
import {delivery} from '../src/game/run.ts'
import {patterns,sweep,itemY} from '../src/game/collectibles.ts'
import {height} from '../src/game/terrain.ts'
import {defaults} from '../src/defaults.ts'
import {normalize} from '../src/config.ts'
import cfg from '../public/config.json' with {type:'json'}
import {fresh,purchase,settle,recoveryGap} from '../src/player.ts'
import {pedals} from './pedals.mjs'

assert.deepEqual(defaults,cfg)
const c=normalize(cfg,defaults)
const v=c.vehicles[0]
const r=delivery(c,0,v)
const dummy={x:0,y:0,wheels:[],angle:0}
const coin={...r.pickups[0],x:0}
assert(sweep({...dummy,x:-9},{...dummy,x:9},r.rig.vertices,v.radius,coin,0,0))
assert(!sweep({...dummy,x:-9},{...dummy,x:9},r.rig.vertices,v.radius,coin,3,3))
const rotated={...dummy,angle:Math.PI/2}
assert(sweep(rotated,rotated,r.rig.vertices,v.radius,coin,1.8,1.8))
assert(!sweep(dummy,dummy,r.rig.vertices,v.radius,coin,1.8,1.8))
const wheel={...dummy,wheels:[{x:0,y:-1.3}]}
assert(sweep(wheel,wheel,r.rig.vertices,v.radius,coin,-1.9,-1.9))
for(const kind of ['coin','fuel']){
  const job=delivery(c,0,v),p=job.pickups.find(p=>p.kind===kind)
  job.pickups.splice(0,job.pickups.length,p)
  // Cross X while the entire rig is well above the item.
  for(const b of [job.rig.body,...job.rig.wheels.map(w=>w.wheel)]){
    const pos=b.getPosition()
    b.setPosition({x:pos.x+p.x-.1,y:pos.y+5})
    b.setLinearVelocity({x:18,y:0})
  }
  job.tick(false,false)
  assert(job.state.distance>p.x&&!p.taken)
  const still=delivery(c,0,v)
  still.pickups.splice(0,still.pickups.length,{...p,x:0,y:1})
  for(let i=0;i<120;i++)still.tick(false,false)
  assert.equal(kind==='coin'?still.state.coins:still.state.refills,1)
  assert.equal(still.bursts.length,0)
}
const formations=new Set()
for(let i=0;i<40;i++)for(const car of c.vehicles){
  const job=delivery(c,i,car)
  assert.equal(job.pickups.length,84)
  let prev=-Infinity
  for(const p of job.pickups){
    assert(p.x-prev>1)
    prev=p.x
    const size=p.kind==='fuel'?c.collectibles.fuelSize:c.collectibles.coinSize
    for(const dx of [-size/2,0,size/2])assert(p.y-c.collectibles.bob-size/2>height(job.path,p.x+dx))
    assert(Math.abs(itemY(p,.4,c.collectibles)-p.y)<=c.collectibles.bob)
    formations.add(p.pattern)
  }
}
assert(patterns.every(k=>formations.has(k)))
for(const formation of patterns){
  const alt=normalize({collectibles:{formation,density:.6,perGroup:5,spacing:1.3},economy:{regular:3}},defaults)
  const coins=delivery(alt,0,v).pickups.filter(p=>p.kind==='coin')
  assert.equal(coins.length,30)
  assert(coins.every(p=>p.pattern===formation&&p.value===3))
}
assert.deepEqual(normalize({collectibles:{coinRadius:-2,formation:'bad',perGroup:999}},defaults),defaults)
console.log('PASS 160 layouts, seven formations, config, sweep, jumping over X, wheel contact, single pickup')
const player=fresh(c)
for(let i=0;i<40;i++){
  const car=c.vehicles.find(v=>v.id===player.selected)
  const job=delivery(c,i,car)
  let pair
  for(let t=0;t<5400&&!job.state.result;t++){
    if(t%9===0)pair=pedals(job,t,'balanced')
    job.tick(...pair)
  }
  assert.equal(job.state.result,'success')
  assert(settle(player,job,c))
  const next=c.vehicles.find(v=>v.unlock===i+1)
  if(next){
    assert.equal(recoveryGap(player,c),0)
    assert(purchase(player,next))
    console.log(next.id,player.balance)
  }
}
console.log('PASS 40 routes, final balance',player.balance)
