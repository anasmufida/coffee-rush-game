import assert from 'node:assert/strict'
import {defaults as c} from '../src/defaults.ts'
import {fresh,restore,decode,settle,purchase,syncProgress} from '../src/player.ts'
import {openSave,localSave} from '../src/persistence.ts'

const key='cw.coffee-rush.v1', values=new Map(),warnings=[]
let writes=0,quota=false,denied=false
globalThis.localStorage={
  getItem(k){if(denied)throw new Error('denied');return values.get(k)??null},
  setItem(k,v){if(quota)throw new Error('quota');values.set(k,v);writes++}
}
const load=()=>openSave(c,localSave(),m=>warnings.push(m))
const read=()=>JSON.parse(values.get(key))
const p=fresh(c)
let session=load()
assert.deepEqual(read(),session.player)
assert.equal(writes,1)
assert(session.player.lastPlayed>1e12)
const old={...p,completed:[0,1,2,3,4],level:2,lastPlayed:Date.now(),bestScore:4500,balance:1200}
delete old.lastScore
values.set(key,JSON.stringify(old))
session=load()
assert.equal(writes,1)
assert.deepEqual(session.player,{...old,lastScore:0})
assert(session.checkpoint())
assert.equal(values.size,1)
console.log('PASS new account, old v1 lazy upgrade, modern timestamp')
for(const raw of ['{','null','false','[]','{}','{"version":0}','{"version":2}']){
  values.set(key,raw)
  assert(!load().checkpoint())
  assert.equal(values.get(key),raw)
}
for(const invalid of [-1,2.5,'1',null,1e20]){
  const data=JSON.stringify({...p,lastScore:invalid,bestScore:invalid,balance:invalid,lastPlayed:invalid})
  assert.deepEqual(restore(c,data),p)
}
const broken=JSON.stringify({...old,level:80,stage:-5,completed:[0,1,4,3,41],owned:['ghost','van'],selected:'pickup',music:1,sound:false,bestScore:c.scoreMax+1})
values.set(key,broken)
session=load()
assert.deepEqual(session.player,{...p,completed:[0,1],stage:3,lastPlayed:old.lastPlayed,balance:1200,sound:false})
assert.equal(values.get(key),broken)
quota=true
assert(!session.checkpoint())
assert.equal(values.get(key),broken)
quota=false
assert(session.checkpoint())
assert.equal(values.get(key+'.recovery'),broken)
assert.equal(decode(c,values.get(key)).status,'valid')
values.set(key,'{"version":1}')
assert(!load().checkpoint())
assert.equal(values.get(key),'{"version":1}')
assert.equal(values.get(key+'.recovery'),broken)
console.log('PASS malformed JSON, unknown schema, per-field recovery, protected backup')
values.clear()
session=load()
const saved=values.get(key)
denied=true
const offline=load()
denied=false
assert(!offline.checkpoint())
quota=true
session.player.music=false
assert(!session.checkpoint())
assert.equal(values.get(key),saved)
quota=false
assert(session.checkpoint())
assert(!load().player.music)
assert.equal(warnings.at(-1),'')
console.log('PASS denied read, quota, next checkpoint retries')
const a=load(),b=load()
a.player.completed=Array.from({length:9},(_,i)=>i)
syncProgress(a.player)
a.player.balance=850
assert(a.checkpoint())
const count=writes
assert(purchase(a.player,c.vehicles[1]))
assert(!purchase(a.player,c.vehicles[1]))
assert(a.checkpoint())
assert.equal(writes,count+1)
assert(!b.checkpoint())
assert(!b.checkpoint())
session=load()
assert.deepEqual(session.player.owned,['van','pickup'])
assert.equal(session.player.selected,'pickup')
assert.equal(session.player.balance,0)
console.log('PASS stale writer blocked, one-write purchase and duplicate confirmation')
function run(index,result='success'){
  const state={result,coins:80,time:30,fuel:1,distance:230,levelBonus:0}
  const r={index,state,v:c.vehicles[1]}
  assert(settle(session.player,r,c))
  assert(!settle(session.player,r,c))
  assert(session.checkpoint())
  session=load()
  return state
}
for(let i=9;i<40;i++){
  const s=run(i)
  assert.equal(session.player.lastScore,s.score)
  assert.equal(session.player.completed.length,i+1)
}
const high=session.player.bestScore
assert.equal(run(0).earned,23)
assert.equal(session.player.bestScore,high)
assert.equal(session.player.completed.length,40)
assert.equal(run(0,'empty').earned,0)
assert.equal(session.player.lastScore,0)
assert.equal(session.player.bestScore,high)
assert.equal(session.player.stage,5)
assert.equal(session.player.level,8)
console.log('PASS settlement, score, level, 100%, replay, failed delivery')
