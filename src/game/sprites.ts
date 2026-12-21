import type {Run} from './run'

// Atlas coordinates in original Garage art. Wheel centres are also the body anchors.
const atlas=[
  [0,437,262,615,347,66],[448,430,271,646,803,63],
  [884,446,211,704,1218,75],[1335,439,196,699,1677,82]
]
export function parked(c:CanvasRenderingContext2D,img:HTMLImageElement,i:number){
  const [y,h]=atlas[i]
  c.drawImage(img,0,y,887,h,0,0,887,h)
}
export function vehicle(c:CanvasRenderingContext2D,img:HTMLImageElement,run:Run,px:number,sx:(x:number)=>number,sy:(y:number)=>number){
  const {v,rig:{body,wheels}}=run
  const [y,h,l,r,cy,radius]=atlas[v.sprite]
  const scale=v.wheelbase*px/(r-l),p=body.getPosition()
  c.save()
  c.translate(sx(p.x),sy(p.y))
  c.rotate(-body.getAngle())
  c.translate(0,.62*px)
  c.scale(scale,scale)
  c.translate(-(l+r)/2,-cy)
  // Fill the upper recess behind each moving wheel. Do not punch holes in the road.
  for(const x of [l,r]){
    c.fillStyle='#151314'
    c.beginPath()
    c.arc(x,cy,radius+3,Math.PI,2*Math.PI)
    c.fill()
  }
  c.beginPath()
  c.rect(0,y,887,h)
  for(const x of [l,r]){
    c.moveTo(x+radius+2,cy)
    c.arc(x,cy,radius+2,0,Math.PI*2)
  }
  c.clip('evenodd')
  c.drawImage(img,0,y,887,h,0,y,887,h)
  c.restore()
  wheels.forEach(({wheel},i)=>{
    const pos=wheel.getPosition(),rad=v.radius*px+1
    c.save()
    c.translate(sx(pos.x),sy(pos.y))
    c.rotate(-wheel.getAngle())
    c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.clip()
    c.fillStyle='#191716';c.fill()
    c.drawImage(img,(i?r:l)-radius,cy-radius,2*radius,2*radius,-rad,-rad,2*rad,2*rad)
    c.fillStyle='#ffd37a';c.fillRect(-1.6,-rad+2,3.2,4)
    c.restore()
  })
}
