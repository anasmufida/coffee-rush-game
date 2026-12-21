import type {Config,Vehicle} from './config.ts'
import type {Run} from './game/run.ts'

export function fresh(c:Config){
  return {version:1,balance:c.economy.initial,level:1,stage:1,completed:[] as number[],
    owned:[c.vehicles[0].id],selected:c.vehicles[0].id,attempts:0,successes:0,failures:0,
    lastScore:0,bestScore:0,bestTime:0,furthestMeters:0,totalEarned:0,lastPlayed:0,music:true,sound:true}
}
export type Player=ReturnType<typeof fresh>
export function syncProgress(p:Player){
  const i=Math.min(39,p.completed.length)
  p.level=Math.floor(i/5)+1
  p.stage=i%5+1
}
// Decode known v1 fields only. The repository decides whether writing is safe.
export function decode(c:Config,data:string|null){
  const player=fresh(c)
  if(data===null)return {player,status:'new'} as const
  let s
  try{s=JSON.parse(data)}catch{return {player,status:'invalid'} as const}
  if(s?.version!==1)return {player,status:'unsupported'} as const
  for(const k of ['balance','attempts','successes','failures','totalEarned'] as const)
    if(Number.isSafeInteger(s[k])&&s[k]>=0)player[k]=s[k]
  for(const k of ['bestTime','furthestMeters'] as const)
    if(Number.isFinite(s[k])&&s[k]>=0&&s[k]<1e12)player[k]=s[k]
  for(const k of ['lastScore','bestScore'] as const)
    if(Number.isInteger(s[k])&&s[k]>=0&&s[k]<=c.scoreMax)player[k]=s[k]
  player.bestScore=Math.max(player.bestScore,player.lastScore)
  if(Number.isSafeInteger(s.lastPlayed)&&s.lastPlayed>=0&&s.lastPlayed<=8640000000000000)
    player.lastPlayed=s.lastPlayed
  for(const k of ['music','sound'] as const)if(typeof s[k]==='boolean')player[k]=s[k]
  if(Array.isArray(s.owned))player.owned=c.vehicles.filter((v,i)=>!i||s.owned.includes(v.id)).map(v=>v.id)
  if(player.owned.includes(s.selected))player.selected=s.selected
  if(Array.isArray(s.completed)){
    while(player.completed.length<40&&s.completed[player.completed.length]===player.completed.length)
      player.completed.push(player.completed.length)
  }
  syncProgress(player)
  // lastScore was absent before Phase 7. Do not infer it from the high score.
  const changed=Object.keys(player).some(k=>
    !(k==='lastScore'&&!(k in s))&&JSON.stringify(s[k])!==JSON.stringify(player[k as keyof Player]))
    ||Object.keys(s).some(k=>!Object.prototype.hasOwnProperty.call(player,k))
  return {player,status:changed?'repaired':'valid'} as const
}
export function restore(c:Config,data:string|null){return decode(c,data).player}
export function unlocked(p:Player,v:Vehicle){return v.available&&p.completed.length>=v.unlock}
export function purchase(p:Player,v:Vehicle){
  if(!unlocked(p,v)||p.owned.includes(v.id)||p.balance<v.price)return false
  p.balance-=v.price
  p.owned.push(v.id)
  p.selected=v.id
  return true
}
export function pendingUpgrade(p:Player,c:Config){
  const n=p.completed.length
  if(!c.terrain.gates.some(g=>g.route===n+1))return
  const target=c.vehicles.find(v=>v.unlock===n&&v.available)
  if(!target||c.vehicles.some(v=>v.unlock>=n&&p.owned.includes(v.id)))return
  return target
}
export function recoveryGap(p:Player,c:Config){
  const target=pendingUpgrade(p,c)
  return target?Math.max(0,target.price-p.balance):0
}
export function settle(p:Player,r:Run,c:Config){
  const s=r.state,e=c.economy
  if(s.settled||!s.result||r.index>p.completed.length)return false
  if(r.recovery&&(r.index!==0||!p.completed.length))return false
  s.settled=true
  const first=p.completed.length===r.index
  if(s.result==='success'){
    const delivery=s.coins+e.delivery
    if(first){
      const level=c.levels[p.level-1]
      if(p.stage===level.stages.length)s.levelBonus=level.clearBonus
      s.earned=delivery+e.first+s.levelBonus
    }else{
      s.earned=Math.floor(delivery*e.replay)
      // A successful recovery job can only fund the outstanding upgrade.
      if(r.recovery){
        const target=pendingUpgrade(p,c)
        const aid=target?Math.ceil(target.price*e.recoveryShare):0
        s.earned=Math.min(recoveryGap(p,c),s.earned+aid)
      }
    }
    s.score=Math.min(c.scoreMax,Math.round((r.index+1)*100+s.coins*10+1000*s.fuel/r.v.tank+30000/Math.max(1,s.time)))
    if(first){p.completed.push(r.index);syncProgress(p)}
    p.successes++
    p.bestTime=p.bestTime?Math.min(p.bestTime,s.time):s.time
    p.bestScore=Math.max(p.bestScore,s.score)
  }else{p.failures++;s.earned=e.failed}
  p.lastScore=s.result==='success'?s.score:0
  p.balance+=s.earned
  p.totalEarned+=s.earned
  p.furthestMeters=Math.max(p.furthestMeters,s.distance)
  return true
}
