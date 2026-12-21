import {ascents} from './grades.ts'
import type {Config} from '../config.ts'
import {height} from './terrain.ts'

type Terrain=Config['terrain']
export type Gate=Terrain['gates'][number]
const rad=Math.PI/180
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x))
export function generate(c:Config,index:number){
  const t=c.terrain,level=Math.floor(index/5),route=c.levels[level].stages[index%5]
  const profile=t.levels[level],gate=t.gates.find(g=>g.route===index+1)
  const seed=(t.seed+index*t.seedStep)>>>0
  let n=seed
  const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
  const pool=profile.pool.split(' ') as (keyof Terrain['segments'])[]
  const scale=profile.scale+(route.difficulty-1)*t.stageStep
  const path=[{x:-40,y:0}],markers:{x:number,angle:number,label?:string}[]=[]
  const parts:{kind:string,start:number,end:number}[]=[]
  const friction=[t.surface]
  let y=0,x=0
  function add(kind:string,length:number,degrees:(u:number)=>number,mu=t.surface){
    const start=x
    let extreme=0
    for(;x<start+length;x+=.5){
      path.push({x,y})
      friction.push(mu)
      const angle=degrees(x-start+.25)
      if(Math.abs(angle)>Math.abs(extreme))extreme=angle
      y+=.5*Math.tan(angle*rad)
    }
    const label=kind==='mud'?'BECEK':kind==='gravel'?'KERIKIL':kind==='rock'?'BATU':kind==='launch'?'LOMPAT':undefined
    const lead=label||kind==='climb'||kind==='ridge'||kind==='chute'||kind==='steepDown'||kind==='basin'?9:t.warningLead
    if(label||Math.abs(extreme)>=t.warningAngle)markers.push({x:start-lead,angle:Math.round(extreme),label})
    parts.push({kind,start,end:x})
  }
  add('flat',t.approach,()=>0)
  if(gate){
    const g=gate
    add('pass',g.length,u=>Math.min(1,u/g.smooth,(g.length-u)/g.smooth)*
      (g.angle+g.roughness*Math.sin(g.frequency*u)),g.friction)
  }
  const end=route.meters-t.runout
  // Keep a readable approach and an unobstructed run-out after each feature.
  const section=route.section&&!gate?route.section.split(' ') as typeof pool:[]
  if(section.length)add('flat',route.leadIn,()=>0)
  for(const kind of section){
    const s=t.segments[kind],L=s.length
    if(end-x<L+12)break
    const strength=Math.min(1,scale+.1)
    add(kind,L,u=>{
      if(kind==='climb')return strength*s.maxAngle*Math.min(1,u/s.smooth,(L-u)/3)
      if(kind==='launch'||kind==='ridge'){
        const lip=kind==='ridge'?L*.34:L*.33
        const turn=kind==='ridge'?3.5:5
        const landing=kind==='ridge'&&level>=6?10:s.minAngle
        if(u<lip)return s.maxAngle*strength*Math.min(1,u/s.smooth)
        if(u<lip+turn)return strength*(s.maxAngle+(landing-s.maxAngle)*(u-lip)/turn)
        return strength*landing*Math.min(1,(L-u)/s.smooth)
      }
      const w=s.direction*Math.sin(2*Math.PI*s.waves*u/L)+s.elevation
      const smooth=kind==='chute'&&level>=3?9:s.smooth
      const ripple=s.roughness*(Math.sin(t.noiseRate*u)+.5*Math.sin(t.noiseRate*t.noiseRatio*u))
      return strength*clamp(w*(w>=0?s.maxAngle:-s.minAngle)+ripple,s.minAngle,s.maxAngle)*Math.min(1,u/smooth,(L-u)/smooth)
    },s.friction)
    if(kind==='launch'||kind==='ridge'||kind==='chute')add('flat',8,()=>0)
  }
  if(section.length)add('flat',5,()=>0)
  const climb=gate?undefined:ascents[index+1]
  let ascent:{start:number,end:number,passDrag:number}|undefined
  let feature=0
  let bag:typeof pool=[]
  while(end-x>=6){
    if(climb&&!ascent&&feature===climb.after&&end-x>=climb.length+8){
      const {length,angle,friction,drag,ripple}=climb
      const start=x
      add(drag?'gravel':'mud',length,u=>
        Math.min(1,u/6,(length-u)/6)*(angle+ripple*Math.sin(1.4*u)),friction)
      ascent={start,end:x,passDrag:drag}
      add('flat',8,()=>0)
      continue
    }
    feature++
    if(!bag.length)bag=pool.slice()
    const [kind]=bag.splice(Math.floor(random()*bag.length),1)
    const s=t.segments[kind]
    const length=Math.min(end-x,Math.round(s.length*(1+t.lengthVariation*(2*random()-1))*2)/2)
    const phase=2*Math.PI*random()
    const amplitude=route.tailScale*Math.min(1,scale)*Math.min(1,length/s.length)
    add(kind,length,u=>{
      const w=Math.sin(2*Math.PI*s.waves*u/length)
      const wave=s.direction*Math.sign(w)*Math.abs(w)**s.curvature
      const angle=(wave+s.elevation)*(wave+s.elevation>=0?s.maxAngle:-s.minAngle)
      const noise=s.roughness*(Math.sin(t.noiseRate*u+phase)+.5*Math.sin(t.noiseRate*t.noiseRatio*u+phase))
      const taper=Math.min(1,u/s.smooth,(length-u)/s.smooth)
      return clamp(angle+noise,s.minAngle,s.maxAngle)*amplitude*taper
    },s.friction)
  }
  add('flat',route.meters+32.5-x,()=>0)
  const mud=parts.filter(p=>p.kind==='mud')
  // Mud already has hub drag and rolling resistance. Never stack the two surfaces.
  const pass=parts.find(p=>p.kind==='pass')
  const resistance=pass&&gate?.passDrag ? {...pass,passDrag:gate.passDrag} : ascent
  const zones=resistance?.passDrag ? [...mud,resistance] : mud
  return {path,markers,parts,seed,gate,friction,mud,ascent,zones}
}
export function slope(path:ReturnType<typeof generate>['path'],x:number){
  return Math.atan(height(path,x+.5)-height(path,x-.5))/rad
}
