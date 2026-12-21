import type {Run} from './run'
import {itemY} from './collectibles'

type Pen=CanvasRenderingContext2D
const tau=Math.PI*2,edge='#41200c'
const art=new Map<string,HTMLCanvasElement>()
function sprite(fuel:boolean,side=false){
  const key=fuel?'fuel':side?'edge':'coin'
  const cached=art.get(key)
  if(cached)return cached
  const tile=document.createElement('canvas')
  tile.width=tile.height=240
  const c=tile.getContext('2d')!
  c.scale(2,2);c.translate(60,60)
  c.lineJoin='round';c.lineCap='round'
  function gradient(...colors:string[]){
    const g=c.createLinearGradient(-13,-36,12,40)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  function draw(color:string|CanvasGradient,line='',width=1){
    c.fillStyle=color;c.fill()
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
  }
  function disk(r:number,color:string|CanvasGradient,line='',w=1){
    c.beginPath();c.arc(0,0,r,0,tau);draw(color,line,w)
  }
  function box(x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient,line='',width=1){
    c.beginPath();c.roundRect(x,y,w,h,r);draw(fill,line,width)
  }
  function path(d:string,fill:string|CanvasGradient,line='',width=1){
    const p=new Path2D(d)
    c.fillStyle=fill;c.fill(p)
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke(p)}
  }
  if(!fuel){
    disk(37,gradient('#fffcd0','#ffde20','#df7600','#ffbd00','#a74900'),edge,4)
    if(!side){
      c.translate(0,-2)
      disk(34,gradient('#fffce0','#fff055','#ff9e00','#fff790'))
      disk(28,gradient('#c56600','#ffb500','#fff46b'),'#ae5100',2.4)
      disk(24,gradient('#fffcc2','#ffe02c','#ffb300','#fc9204'))
      // A raised, open C in the same silhouette as the balance icon.
      for(const [dy,color] of [[3,'#fffa9c'],[0,'#8c3904'],[-2,'#b35300']] as const){
        c.beginPath();c.arc(1,dy,14,.23*Math.PI,1.77*Math.PI)
        c.lineWidth=8;c.strokeStyle=color;c.stroke()
      }
      c.beginPath();c.arc(0,0,31,3.6,4.8);c.lineWidth=4;c.strokeStyle='white';c.stroke()
    }
  }else{
    const line='#34161a'
    c.rotate(-.095)
    path('M-8 -21 L-4 -33 Q-3 -37 3 -37 H22 Q28 -37 28 -30 V-17 H19 V-28 H4 L1 -19Z','#f84226',line,3.6)
    c.save();c.translate(-23,-29);c.rotate(-.56)
    box(-9,-5,19,12,2,'#3e3031',line,3);box(-7,-4,15,3,1,'#b4a499')
    c.restore()
    path('M-31 -11 L-17 -24 H23 Q31 -24 31 -15 V30 Q31 37 24 37 H-24 Q-31 37 -31 29Z',
      gradient('#ffad6d','#ff4226','#e91116','#a50c10'),line,4)
    box(-26,-11,51,42,6,'#b31818','#ff6c4c',2)
    path('M-26 -9 L-14 -20 H19 L-13 -17Z','#ffe6af')
    path('M-22 27 L-11 15 M11 15 L21 27 M-22 -7 L-12 3 M12 3 L21 -7','#0000','#ff4731',3)
    c.translate(0,9)
    disk(17,'#fff5d6','#7a0d11',2)
    path('M0 -13 C-3 -8 -10 -2 -10 4 A10 10 0 0 0 10 4 C10 -2 3 -8 0 -13','#df1812')
    path('M-6 1 Q-7 7 -2 9','#0000','#fff4cf',2.5)
  }
  art.set(key,tile)
  return tile
}
function halo(fuel:boolean){
  const key=fuel?'fuelGlow':'goldGlow'
  const cached=art.get(key)
  if(cached)return cached
  const tile=document.createElement('canvas')
  tile.width=tile.height=128
  const c=tile.getContext('2d')!
  const glow=c.createRadialGradient(64,64,14,64,64,51)
  glow.addColorStop(0,fuel?'#ff5a10aa':'#ffde1380');glow.addColorStop(1,'#ffd82f00')
  c.fillStyle=glow;c.fillRect(0,0,128,128)
  art.set(key,tile)
  return tile
}
function flash(c:Pen,x:number,y:number,r:number,color='white'){
  c.beginPath()
  for(let i=0;i<8;i++){
    const a=i*tau/8,s=i%2?r*.25:r
    c.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s*1.2)
  }
  c.closePath();c.fillStyle=color;c.fill()
}
function icon(c:Pen,fuel:boolean,size:number,phase:number){
  const span=size*1.5
  const width=fuel?span:span*(.12+.88*Math.abs(Math.cos(phase)))
  if(!fuel)c.drawImage(sprite(false,true),-width/2+size*.066,-span/2,width,span)
  c.drawImage(sprite(fuel),-width/2,-span/2,width,span)
}
export function collectibles(c:Pen,r:Run,sx:(x:number)=>number,sy:(y:number)=>number,px:number,width=1280){
  const t=r.visual,time=r.state.time
  for(const p of r.pickups){
    if(p.taken)continue
    const x=sx(p.x)
    if(x< -90)continue
    if(x>width+90)break
    const fuel=p.kind==='fuel',y=sy(itemY(p,time,t))
    const phase=tau*time*t.spinHz+p.x*.31
    const size=px*(fuel?t.fuelSize*(1+.04*Math.sin(time*5)):t.coinSize)
    c.save();c.translate(x,y)
    c.drawImage(halo(fuel),-size,-size,size*2,size*2)
    icon(c,fuel,size,phase)
    if(!fuel){
      c.save()
      c.scale(.12+.88*Math.abs(Math.cos(phase)),1)
      c.beginPath();c.arc(0,0,size*.425,0,tau);c.clip()
      c.rotate(.44);c.fillStyle='#fffddb85'
      c.fillRect((phase/Math.PI%1-.5)*size*1.75,-size,size*.115,size*2)
      c.restore()
    }
    const pulse=Math.max(0,Math.cos(time*3.65+p.x*1.41))**8
    if(pulse>.02)flash(c,size*(fuel?.31:.27),-size*.34,size*.2*pulse*t.sparkle)
    c.restore()
  }
}

// Coins fly to the counter, which sits a fixed distance from the right edge.
export function feedback(c:Pen,r:Run,px:number,origin=418,width=1280,dy=0){
  const t=r.visual
  let showLabel=true
  for(let i=r.bursts.length-1;i>=0;i--){
    const p=r.bursts[i],u=(r.state.time-p.time)/t.effectSeconds,fuel=p.kind==='fuel'
    if(u>=1)continue
    const x=origin+(p.x-p.carX)*px,y=Math.max(162,Math.min(500,456+(p.camera-p.y)*px))
    c.save()
    c.globalAlpha=Math.min(1,(1-u)*3)
    if(u<.52){
      const q=u/.52
      for(let j=0;j<Math.round(t.sparkle*(fuel?10:5));j++){
        const a=j*2.4+p.x,dist=12+q*(fuel?79:52)
        flash(c,x+Math.cos(a)*dist,y+Math.sin(a)*dist-30*q,(1-q)*(fuel?10:7),j%2?'#fffbd6':fuel?'#ff6342':'#ffdb31')
      }
    }
    if(!fuel){
      const f=Math.max(0,(u-.16)/.84)**1.6
      const goal=width-262
      c.save();c.translate(x+(goal-x)*f,y+(122-dy-y)*f-58*Math.sin(Math.PI*f))
      icon(c,false,t.coinSize*px*(1+.23*Math.sin(Math.min(1,u*5)*Math.PI))*(1-.73*f),u*3)
      c.restore()
    }
    if(showLabel){
      showLabel=false
      const text=fuel?'+'+Number(p.gain.toFixed(3))+' L':'+'+p.gain
      const tx=x+(fuel?0:35)-u*115,ty=y-44-u*60
      c.font='900 '+(fuel?38:30)+'px system-ui';c.textAlign='center';c.lineJoin='round'
      c.strokeStyle='#291913';c.lineWidth=7;c.strokeText(text,tx,ty)
      c.fillStyle=fuel?'#fff9e4':'#ffdf39';c.fillText(text,tx,ty)
    }
    c.restore()
  }
}
