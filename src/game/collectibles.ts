import type {Config,Route,Vehicle} from '../config.ts'
import type {createRig} from './vehicle.ts'
import {height} from './terrain.ts'
import {slope} from './course.ts'

export const patterns=['horizontal','uphill','downhill','terrain','jump','crest','valley']
export const collectibleDefaults={
  perGroup:8,spacing:1.16,density:1,formation:'auto',coinSize:.81,coinRadius:.42,
  coinHeight:1.12,fuelSize:1.24,fuelRadius:.67,fuelHeight:1.32,
  spinHz:.82,floatHz:.78,bob:.063,sparkle:1,effectSeconds:.58,arcHeight:.65
}
type Path={x:number,y:number}[]
type Rig=ReturnType<typeof createRig>
export type Item={x:number,y:number,kind:'coin'|'fuel',value:number,radius:number,pattern:string,taken:boolean}
export type Burst={time:number,x:number,y:number,kind:Item['kind'],gain:number,camera:number,carX:number}

export function place(c:Config,route:Route,path:Path,v:Vehicle){
  const t=c.collectibles,items:Item[]=[],end=route.meters
  const ground=(x:number)=>height(path,x)
  const safeY=(x:number,size:number,h:number)=>Math.max(ground(x)+h,
    Math.max(ground(x-size/2),ground(x+size/2),ground(x))+size/2+t.bob+.08)
  for(const at of route.fuelAt){
    const x=at*end
    if(items.some(p=>Math.abs(x-p.x)<t.fuelSize+.2))continue
    items.push({x,y:safeY(x,t.fuelSize,t.fuelHeight),radius:t.fuelRadius,kind:'fuel',value:route.refillLiters||c.fuel.pickup,pattern:'fuel',taken:false})
  }
  const n=t.perGroup,step=Math.max(t.spacing,t.coinSize+.14),half=(n-1)*step/2
  const groups=Math.round(route.coins.length*t.density)
  for(let j=0;j<groups;j++){
    const target=(groups===route.coins.length?route.coins[j]:(j+.5)/groups)*end
    let mid=NaN
    for(let k=0;k<end*4;k++){
      const x=target+(k%2?1:-1)*Math.ceil(k/2)*.5
      if(x-half<6||x+half>end-4)continue
      if(items.every(p=>Math.abs(x-p.x)>half+(p.kind==='fuel'?t.fuelSize+1.6:step+1.6))){mid=x;break}
    }
    if(!Number.isFinite(mid))continue
    const lo=mid-half,hi=mid+half,a=slope(path,lo),b=slope(path,hi)
    const grade=(ground(hi)-ground(lo))/(2*half)
    const form=t.formation!=='auto'?t.formation:
      a>4&&b< -4?'crest':a< -4&&b>4?'valley':
      a-b>13||j%5===2?'jump':grade>.08?'uphill':grade<-.08?'downhill':
      Math.abs(a)+Math.abs(b)<8?'horizontal':'terrain'
    for(let i=0;i<n;i++){
      const u=i/(n-1),x=lo+i*step,base=ground(x),arch=4*u*(1-u)
      let dy=0
      if(form==='jump')dy=t.arcHeight*arch
      if(form==='crest')dy=t.arcHeight*.52*arch
      if(form==='valley')dy=t.arcHeight*.5*(1-arch)
      if(['horizontal','uphill','downhill'].includes(form)){
        const rise=form==='horizontal'?0:(form==='uphill'?1:-1)*Math.max(.08,Math.abs(grade))
        dy=Math.max(-.16,Math.min(.38,ground(mid)+rise*(x-mid)-base))
      }
      items.push({x,y:safeY(x,t.coinSize,t.coinHeight+v.radius-.32+dy),radius:t.coinRadius,
        kind:'coin',value:c.economy.regular,pattern:form,taken:false})
    }
  }
  return items.sort((a,b)=>a.x-b.x)
}
export function itemY(p:Item,time:number,t:typeof collectibleDefaults){
  return p.y+t.bob*Math.sin(time*2*Math.PI*t.floatHz+p.x*.66)
}

// Local convex chassis polygon expanded by the pickup radius, including rounded corners.
export function overlaps(x:number,y:number,r:number,vertices:Path){
  let inside=true
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length]
    const dx=b.x-a.x,dy=b.y-a.y,ax=x-a.x,ay=y-a.y
    if(dx*ay-dy*ax<0)inside=false
    const u=Math.max(0,Math.min(1,(ax*dx+ay*dy)/(dx*dx+dy*dy)))
    if((ax-u*dx)**2+(ay-u*dy)**2<=r*r)return true
  }
  return inside
}
export function pose(g:Rig){
  const point=(b:Rig['body'])=>({x:b.getPosition().x,y:b.getPosition().y})
  return {...point(g.body),angle:g.body.getAngle(),wheels:g.wheels.map(w=>point(w.wheel))}
}
type Pose=ReturnType<typeof pose>
export function sweep(a:Pose,b:Pose,vertices:Path,wheelRadius:number,p:Item,y0:number,y1:number){
  const travel=Math.hypot(b.x-a.x,b.y-a.y)+2.5*Math.abs(b.angle-a.angle)+Math.abs(y1-y0)
  const steps=Math.max(1,Math.ceil(travel/(p.radius*.4)))
  for(let k=0;k<=steps;k++){
    const u=k/steps,lerp=(x:number,y:number)=>x+u*(y-x)
    const py=lerp(y0,y1),dx=p.x-lerp(a.x,b.x),dy=py-lerp(a.y,b.y)
    const angle=lerp(a.angle,b.angle),cs=Math.cos(angle),sn=Math.sin(angle)
    if(overlaps(dx*cs+dy*sn,dy*cs-dx*sn,p.radius,vertices))return true
    for(let i=0;i<a.wheels.length;i++){
      const l=a.wheels[i],h=b.wheels[i]
      if((p.x-lerp(l.x,h.x))**2+(py-lerp(l.y,h.y))**2<=(p.radius+wheelRadius)**2)return true
    }
  }
  return false
}
