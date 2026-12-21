import type {Config} from '../src/config.ts'
import type {Options} from '../src/game/balanceProfile.ts'

export const playgrounds=['Flat Wheelie','High-Speed Braking','Extreme Uphill','Mud Challenge',
  'Rocky Balance','Airborne Challenge','Combined Arcade']
export function playground(c:Config,id:number){
  const t=c.terrain,r=c.levels[0].stages[0]
  t.levels[0]={scale:1,pool:'flat'}
  r.meters=id===1?145:255
  r.section='flat'
  r.leadIn=20
  if(id<=2)return
  // Same ground for every profile. Only tyre and suspension response vary.
  const s=t.segments
  t.warningLead=9
  Object.assign(s.climb,{length:22,maxAngle:41,smooth:6})
  Object.assign(s.gentleUp,{length:21,maxAngle:13,smooth:3})
  Object.assign(s.ridge,{length:33,maxAngle:23,minAngle:1,smooth:7})
  Object.assign(s.chute,{minAngle:-32,length:38,smooth:16})
  Object.assign(s.basin,{minAngle:-19,maxAngle:20,length:43})
  Object.assign(s.mud,{friction:.32,length:26,minAngle:-4,maxAngle:5,elevation:0,roughness:.9})
  Object.assign(s.rock,{length:29,minAngle:-21,maxAngle:22,waves:3,roughness:6,smooth:2.5})
  Object.assign(s.launch,{length:33,maxAngle:20,minAngle:-4})
  r.section=[
    'climb gentleUp flat ridge flat chute',
    'mud flat flat flat mud',
    'rock flat flat rock',
    'launch flat ridge flat launch',
    'climb gentleUp flat flat chute flat mud flat flat rock flat basin flat launch'
  ][id-3]
  r.leadIn=[19,25,21,12,24][id-3]
  r.meters=t.approach+r.leadIn+t.runout+15
  for(const k of r.section.split(' ') as (keyof typeof s)[])
    r.meters+=s[k].length+(['ridge','launch','chute'].includes(k)?8:0)
  r.environment=['daylight','morning','sunset','daylight','sunset'][id-3]
}

export function labOptions(key:string,id:string):Options|undefined{
  if(key==='J')return undefined
  const progressive=key==='H'||key==='I'
  const options:Options={progressive,ground:progressive||key==='E'||key==='G',
    terrain:progressive||key==='F'||key==='G'}
  if(key==='F')options.terrainDamping=.72
  if(progressive){
    options.mix=0
    if(id==='hilux')options.band=key==='H'?11:13
    if(id==='raptor'){options.band=14;if(key==='H')options.lever=14}
  }
  return options
}
