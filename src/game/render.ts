import {collectibles,feedback} from './pickupArt'
import {height} from './terrain'
import type {Run} from './run'
import {vehicle} from './sprites'

const px=78,ink='#121212',paper='#fff6de',gold='#ffc34e'
const skies=[['#79cec9','#ffe5ac','#ffbb7e'],['#53acdf','#aedfff','#fff4db'],['#74446d','#ff8952','#ffd373'],['#041130','#072360','#365298']]
const cache=new Map<string,string>()
function tone(z:string,m:number){
  if(!m||!z.startsWith('#'))return z
  if(m===3&&['#ffc34e','#fff6ba','#ffe9ae','#f8e3b0'].includes(z))return '#ffdc89'
  const key=z+m
  if(!cache.has(key)){
    const [r,g,b]=z.slice(1).match(/../g)!.map(x=>parseInt(x,16)),l=(r+g+b)/3
    const rgb=[[],[r*.92,g*1.04,b*1.12+10],[r*.84+l*.4,g*.65+8,b*.65+24],[l*.23,l*.34+3,l*.5+22]][m]
    cache.set(key,'#'+rgb.map(x=>Math.min(255,Math.round(x)).toString(16).padStart(2,'0')).join('')+z.slice(7))
  }
  return cache.get(key)!
}
const noise=(i:number)=>Math.abs(Math.sin(i*773.43+8)*12345)%1
// Low detail drops faint terrace lines and thins the dirt speckles. Set by the frame governor.
let lowDetail=false
export function setDetail(low:boolean){lowDetail=low}
// Sky and sun only change with the environment, resolution and a slow sun drift.
const sky={canvas:null as HTMLCanvasElement|null,key:''}
// World units per canvas pixel. Wide screens fit 592 units of height; narrow ones keep at
// least 1050 units of road in view and gain sky and ground instead, split evenly (dy).
function view(canvas:HTMLCanvasElement){
  const k=Math.min(canvas.height/592,canvas.width/1050)
  return {k,w:canvas.width/k,dy:(canvas.height/k-592)/2}
}
function backdrop(target:HTMLCanvasElement,m:number,sun:number){
  const key=m+':'+target.width+'x'+target.height+':'+sun
  if(sky.key!==key){
    const b=sky.canvas??=document.createElement('canvas')
    b.width=target.width;b.height=target.height
    const c=b.getContext('2d',{alpha:false})!
    const {k,w,dy}=view(b)
    c.scale(k,k);c.translate(0,dy-65)
    const g=c.createLinearGradient(0,0,0,405)
    skies[m].forEach((color,i)=>g.addColorStop([0,.54,1][i],color))
    c.fillStyle=g;c.fillRect(0,-dy-65,w,b.height/k+130)
    for(const [r,color] of [[117,'#fff8c32b'],[89,'#fff8c349'],[64,'#fff6ba']] as const){
      c.beginPath();c.ellipse(w-340,184+sun,r,r,0,0,Math.PI*2);c.fillStyle=tone(color,m);c.fill()
    }
    sky.key=key
  }
  return sky.canvas!
}
export function paint(c:CanvasRenderingContext2D,run:Run,img:HTMLImageElement,markers?:{x:number,angle:number,label?:string}[]){
  const {rig,route,state}=run,finish=route.meters,cameraY=state.camera
  const ground=(x:number)=>height(run.path,x)
  const m=['morning','daylight','sunset','night'].indexOf(route.environment)
  const {k,w:W,dy}=view(c.canvas),H=720,top=0
  let lit=false
  c.drawImage(backdrop(c.canvas,m,Math.round(state.time*.25)),0,0)
  c.save()
  c.scale(k,k)
  c.translate(0,dy-65)
  const {body,wheels}=rig, pos=body.getPosition(), x=pos.x
  // Narrow screens move the van left so the road ahead stays visible.
  const origin=Math.min(418,W*.36)
  const sx=(m:number)=>origin+(m-x)*px
  const sy=(m:number)=>456+top+(cameraY-m)*px
  function fill(color:string){c.fillStyle=lit?color:tone(color,m);c.fill()}
  function stroke(color:string,width:number){c.lineWidth=width;c.strokeStyle=lit?color:tone(color,m);c.stroke()}
  function rect(x:number,y:number,w:number,h:number,r:number | number[],color:string){
    c.beginPath();c.roundRect(x,y,w,h,r);fill(color)
  }
  function oval(x:number,y:number,w:number,h:number,color:string,a=0){
    c.beginPath();blob(x,y,w,h,a);fill(color)
  }
  // Adds a closed ellipse subpath from four cubic curves. ellipse() costs far more on mobile.
  function blob(x:number,y:number,w:number,h:number,a=0){
    const cos=Math.cos(a),sin=Math.sin(a)
    const ux=w*cos,uy=w*sin,vx=-h*sin,vy=h*cos,k=.5523
    c.moveTo(x+ux,y+uy)
    c.bezierCurveTo(x+ux+k*vx,y+uy+k*vy,x+k*ux+vx,y+k*uy+vy,x+vx,y+vy)
    c.bezierCurveTo(x-k*ux+vx,y-k*uy+vy,x-ux+k*vx,y-uy+k*vy,x-ux,y-uy)
    c.bezierCurveTo(x-ux-k*vx,y-uy-k*vy,x-k*ux-vx,y-k*uy-vy,x-vx,y-vy)
    c.bezierCurveTo(x+k*ux-vx,y+k*uy-vy,x+ux-k*vx,y+uy-k*vy,x+ux,y+uy)
    c.closePath()
  }
  function line(points:number[],color:string,width:number){
    c.beginPath();c.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    stroke(color,width)
  }
  function text(s:string,x:number,y:number,size:number,color:string,align:CanvasTextAlign='left',weight=800){
    c.font=weight+' '+size+'px system-ui';c.fillStyle=lit?color:tone(color,m);c.textAlign=align;c.fillText(s,x,y)
  }
  function iconCup(x:number,y:number,k:number,color:string){
    c.save();c.translate(x,y);c.scale(k,k)
    oval(12,-2,6,6,'transparent');stroke(color,3)
    rect(-13,-9,25,18,[0,0,10,10],color)
    rect(-15,11,31,3,2,color)
    for(const i of [-4,3]){
      c.beginPath();c.moveTo(i,-13);c.bezierCurveTo(i+4,-16,i-4,-17,i,-21);stroke(color,2)
    }
    c.restore()
  }
  c.lineCap='round';c.lineJoin='round'
  for(let i=-1;i<6;i++){
    const a=i*346-(x*4+state.time*3)%346,b=118+top+noise(i+Math.floor(x*4/346))*100
    for(const [u,t,r] of [[0,0,39],[37,-10,48],[76,0,25],[27,7,103]])
      oval(a+u,b+t,r,r===103?7:r*.41,'#fff6d9b0')
  }
  c.beginPath()
  for(let i=0;i<5;i++){
    const a=(600)+i*33-x*0.7,b=138+top+noise(i)*50
    c.moveTo(a-7,b-3);c.lineTo(a,b);c.lineTo(a+7,b-4)
  }
  stroke('#386161',2.4)
  // Distant ridges and coffee terraces.
  for(let layer=0;layer<4;layer++){
    const offset=x*[5,10,18,30][layer]
    const ridge=(u:number)=>224+top+layer*56+Math.sin((u+offset)/143+layer*4)*49+
      Math.cos((u+offset)/59+layer*5)*14+Math.sin((u+offset)/27)*4+Math.tanh(cameraY/24)*120
    c.beginPath();c.moveTo(0,H+dy*2)
    for(let i=0;i<=W;i+=8)c.lineTo(i,ridge(i))
    c.lineTo(W,H+dy*2);fill(['#92b9a2','#619e8f','#408777','#2e695d'][layer])
    if(!lowDetail&&(layer===1 || layer===2)){
      c.beginPath()
      for(let j=1;j<=4;j++){
        c.moveTo(0,ridge(0)*(.97-j*.04)+j*23+16)
        for(let i=10;i<=W;i+=10)c.lineTo(i,ridge(i)*(.97-j*.04)+j*23+16)
      }
      stroke('#f6de8636',5)
    }
    if(layer===3){
      c.beginPath()
      for(let i=-1;i<W/16+2;i++){
        const a=i*16-offset%16,r=9+noise(i+Math.floor(offset/16))*20
        blob(a,ridge(a),r,r*1.3)
      }
      fill('#2e695d')
    }
  }
  function palm(a:number,b:number,k:number){
    c.save();c.translate(a,b);c.scale(k,k)
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-30,-133,9,-236);stroke('#364d38',17)
    c.translate(10,-235)
    for(let i=0;i<10;i++){
      c.save();c.scale(i%2?1:-1,1);c.rotate(Math.floor(i/2)*.46-.91)
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(62,-53,124,27)
      c.quadraticCurveTo(90,8,76,9);c.lineTo(61,-4);c.lineTo(65,6);c.quadraticCurveTo(37,-3,0,0)
      fill(['#256657','#337965','#165449','#266553','#164c41'][Math.floor(i/2)])
      c.restore()
    }
    c.restore()
  }
  for(let i=Math.floor(x/9)-1;i<=Math.floor(x/9)+2;i++){
    const a=origin+722+(i*9-x)*57
    palm(a,sy(ground(x+(a-origin)/px))+15,.75+noise(i)*.54)
  }
  // Road signs and vegetation sit behind the physics surface.
  const start=Math.floor(x-origin/px)-2,end=Math.ceil(x+(W-origin)/px)+1
  for(let i=start;i<end;i++){
    const a=sx(i),b=sy(ground(i))
    if(i%4===0){
      rect(a,b-49,11,53,3,'#f8e3b0');rect(a,b-40,11,13,1,'#c86035')
    }
  }
  // Same-colour shapes share one path: three fills instead of ~170.
  for(const [odd,color] of [[0,'#679738'],[1,'#397642']] as const){
    c.beginPath()
    for(let i=start;i<end;i++){
      const a=sx(i)
      for(let j=odd;j<8;j+=2){
        const k=noise(i*8+j)
        blob(a+j*11,sy(ground(i+j/7))-2,10,10+27*k,k-.5)
      }
    }
    fill(color)
  }
  c.beginPath()
  for(let i=start;i<end;i++){
    const a=sx(i)
    for(let j=0;j<8;j++)if(noise(i*8+j)>.82)blob(a+j*11,sy(ground(i+j/7))-24,5,5)
  }
  fill(gold)
  for(const marker of markers??run.terrain?.markers??[]){
    const m=marker.x
    const a=sx(m),b=sy(ground(m))
    if(a<-80||a>W+80)continue
    rect(a-5,b-124,10,128,3,'#624e34')
    if(marker.label){
      rect(a-67,b-150,134,58,10,ink)
      rect(a-63,b-146,126,50,7,gold)
      text(marker.label,a,b-113,24,ink,'center')
    }else{
      c.save();c.translate(a,b-117);c.rotate(Math.PI/4)
      rect(-35,-35,70,70,9,ink);rect(-31,-31,62,62,7,gold);c.restore()
      text(marker.angle+'°',a,b-109,22,ink,'center')
    }
  }
  for(const point of [0,finish]){
    const a=sx(point)+(point?152:-152),b=sy(ground(point))
    if(a< -400||a>W+400)continue
    rect(a-167,b-248,334,248,8,paper)
    rect(a-180,b-255,360,22,4,gold)
    rect(a-134,b-149,268,153,5,'#473229')
    for(let h=0;h<5;h++)rect(a-134,b-146+h*14,268,6,1,'#97734e')
    rect(a-147,b-225,294,58,9,ink)
    text(point?'CW COFFEE':'GUDANG',a,b-185,34,gold,'center')
    iconCup(a,b-42,1.7,gold)
  }
  const surface=(offset:number,color:string)=>{
    c.beginPath();c.moveTo(-10,H+100+dy*2)
    for(let i=start;i<=end;i+=.5)c.lineTo(sx(i),sy(ground(i))+offset)
    c.lineTo(W+10,H+100+dy*2);fill(color)
  }
  surface(0,'#493d35');surface(9,'#927056');surface(30,'#603e30');surface(45,'#82523b')
  const specks=lowDetail?7:13
  for(const [odd,color] of [[0,'#9a6141'],[1,'#704430']] as const){
    c.beginPath()
    for(let i=start;i<end;i++)for(let j=odd;j<specks;j+=2){
      const t=i+noise(i*19+j), y=sy(ground(t))+60+noise(i*23+j)*(362+top)
      blob(sx(t),y,4+noise(j+i)*15,3+noise(j)*5,noise(i+j)-.5)
    }
    fill(color)
  }
  c.beginPath()
  for(let i=start;i<end;i++){
    c.moveTo(sx(i),sy(ground(i))+18);c.lineTo(sx(i+.5),sy(ground(i+.5))+18)
  }
  stroke('#ffe9ae',4)
  // World-space markings stay fixed to the same edge as the tyres.
  for(const part of run.terrain?.parts??[]){
    if(part.end<start||part.start>end||!['mud','rock','gravel'].includes(part.kind))continue
    const wet=part.kind==='mud'
    for(let u=Math.max(start,part.start);u<Math.min(end,part.end);u+=.5){
      const a=sx(u),b=sy(ground(u)),rise=sy(ground(u+.5))-b
      const k=noise(u*32)
      c.save();c.translate(a,b);c.transform(1,rise/39,0,1,0,0)
      c.fillStyle=tone(wet?'#593729':'#635e55',m)
      c.fillRect(0,0,40,31)
      if(wet){
        oval(18,13,14+k*5,6,'#865432')
        line([6,10,16+k*11,10],'#dbac70',3)
        oval(32,24,5,3,'#412a23')
      }else{
        c.beginPath();c.moveTo(1,17);c.lineTo(7,3);c.lineTo(22,1+k*5)
        c.lineTo(32,18);c.lineTo(16,24);c.closePath();fill('#a39a87')
        line([5,12,9,5,19,5],'#ded4b8',3)
      }
      c.restore()
    }
  }
  const angle=Math.atan(ground(x+.5)-ground(x-.5))
  oval(sx(x),sy(ground(x))+5,158,12,'#241c1b69',-angle)
  lit=true
  if(m===3){
    c.save();c.translate(sx(x),sy(pos.y));c.rotate(-body.getAngle())
    const light=c.createLinearGradient(140,0,600,0)
    light.addColorStop(0,'#ffed9fde');light.addColorStop(1,'#ffe89f00')
    c.beginPath();c.moveTo(138,6);c.lineTo(605,-73);c.lineTo(605,73);c.lineTo(138,29)
    c.fillStyle=light;c.fill();c.restore()
  }
  collectibles(c,run,sx,sy,px,W)
  for(const {wheel,joint} of wheels){
    const hub=wheel.getPosition(),a=joint.getAnchorA()
    line([sx(a.x),sy(a.y)-33,sx(hub.x),sy(hub.y)],'#212e2d',14)
  }
  vehicle(c,img,run,px,sx,sy)
  feedback(c,run,px,origin,W,dy)
  c.restore()
}
