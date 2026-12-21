import assert from 'node:assert/strict'
import {fresh,restore,settle,purchase,pendingUpgrade,recoveryGap} from '../src/player.ts'
import {normalize} from '../src/config.ts'
import {defaults as c} from '../src/defaults.ts'

// Isolate settlement from physics. The route suite covers real contacts and results.
const payout=(p,index,coins,result='success',recovery=false)=>{
  const state={result,coins,time:30,distance:230,fuel:1,levelBonus:0}
  const job={index,state,recovery,v:c.vehicles.find(v=>v.id===p.selected)}
  assert(settle(p,job,c))
  const copy=structuredClone(p)
  assert(!settle(p,job,c))
  assert.deepEqual(p,copy)
  return state
}
assert.deepEqual(normalize({economy:{recoveryShare:0},levels:[{clearBonus:-1}]},c),c)
for(const rate of [0,25,50,60,70,80,90,100]){
  let p=fresh(c)
  const coins=80*rate/100
  for(let i=0;i<40;i++){
    const balance=p.balance
    assert.equal(payout(p,i,coins,'empty').earned,0)
    assert.equal(p.completed.length,i)
    assert.equal(p.balance,balance)
    const reward=payout(p,i,coins)
    assert.equal(reward.earned,coins+85+((i+1)%5?0:c.levels[Math.floor(i/5)].clearBonus))
    p=restore(c,JSON.stringify(p))
    const target=pendingUpgrade(p,c)
    if(!target&&i!==39)continue
    const before=p.balance
    let jobs=0
    while(recoveryGap(p,c)){
      assert(!purchase(p,target))
      const gap=recoveryGap(p,c)
      const aid=payout(p,0,coins,'success',true)
      assert.equal(aid.levelBonus,0)
      assert(0<aid.earned&&aid.earned<=gap)
      assert.equal(p.completed.length,i+1)
      p=restore(c,JSON.stringify(p))
      assert(++jobs<=5)
    }
    if(rate>=70)assert.equal(jobs,0)
    if(target){
      assert.equal(payout(p,0,coins,'success',true).earned,0)
      assert(purchase(p,target))
      assert(!purchase(p,target))
    }
    console.log([rate,i+1,before,jobs,p.balance+(target?.price??0),p.balance].join(','))
  }
  assert.equal(p.completed.length,40)
  assert.equal(p.owned.length,4)
  for(const i of [0,4,39])assert.equal(payout(p,i,coins).earned,Math.floor((coins+15)/4))
  assert.equal(p.completed.length,40)
}
