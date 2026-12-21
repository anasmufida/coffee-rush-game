import type {Config} from '../src/config.ts'

export const names=['Driving Playground','Extreme Uphill','Extreme Downhill','Mud & Rocky Offroad','Jump & Landing','Extreme Combined Challenge']
const sections=[
 'flat flat rolling gentleUp gentleDown flat rolling',
 'gentleUp flat steepUp flat flat climb flat ridge',
 'flat chute basin flat steepDown flat crest',
 'uneven flat mud flat rock mud rock',
 'launch flat flat ridge flat launch',
 'climb flat chute mud flat rock flat basin flat launch flat ridge'
]
export function course(c:Config,n:number){
  const t=c.terrain,s=t.segments,r=c.levels[0].stages[0]
  t.levels[0]={scale:1,pool:'flat'}
  t.warningLead=9
  Object.assign(s.rolling,{minAngle:-6,maxAngle:7,roughness:0})
  Object.assign(s.gentleUp,{maxAngle:n===2?28:11})
  Object.assign(s.steepUp,{maxAngle:39,length:21,smooth:7})
  Object.assign(s.climb,{maxAngle:46,length:19,smooth:6})
  Object.assign(s.chute,{minAngle:-33,length:28,smooth:9})
  Object.assign(s.steepDown,{minAngle:-29,smooth:8})
  Object.assign(s.crest,{minAngle:-12,maxAngle:13})
  Object.assign(s.basin,{minAngle:-22,maxAngle:23,length:45})
  Object.assign(s.mud,{minAngle:-6,maxAngle:12,friction:.31,length:25})
  Object.assign(s.uneven,s.mud,{friction:t.surface})
  t.mudDrag=.085
  Object.assign(s.rock,{minAngle:-18,maxAngle:18,waves:3,length:30,roughness:5})
  Object.assign(s.launch,{maxAngle:20,minAngle:-8,length:34})
  Object.assign(s.ridge,{maxAngle:n===2?35:n===6?21:26,minAngle:-4,length:32})
  r.section=sections[n-1]
  r.leadIn=n===5?3:9
  r.meters=t.approach+r.leadIn+t.runout+17
  for(const k of r.section.split(' ') as (keyof typeof s)[])r.meters+=s[k].length+(['ridge','launch','chute'].includes(k)?8:0)
  r.environment=['morning','daylight','sunset','daylight','morning','sunset'][n-1]
}
export function tune(c:Config,key:string){
  c.vehicles.forEach((v,i)=>{
    if(['B1','B','D'].includes(key))v.response=[.15,.12,.14,.10][i]
    if(key==='B2')v.response=[.12,.10,.12,.09][i]
    if(key==='Y1')v.centerY+=.01
    if(key==='Y2')v.centerY+=.02
    if(['spring','C','D'].includes(key))v.damping-=.03
    if(['air+','air-','C','D'].includes(key)){
      const gain=key==='air-'?.95:1.05
      v.liftScale*=gain
      v.diveScale*=gain
    }
  })
}
