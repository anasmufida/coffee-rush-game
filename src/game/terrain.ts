// Metres, positive Y up. Constant grades joined by linear changes in slope.
export const finish = 230
export const grades = [10,20,29] as const
export const signs = [7, 65, 130]
const segments = [
  [0,0],[9,0],[12,10],[25,10],[32,0],[38,-10],[50,-10],[57,0],
  [67,0],[73,20],[84,20],[91,0],[99,-18],[109,-18],[117,0],
  [132,0],[139,29],[150,29],[157,0],[164,-24],[178,-24],[185,0],
  [192,0],[196,16],[201,16],[205,-12],[213,-12],[219,0],[260,0]
]
export function road() {
  const points = [{x:-40,y:0}]
  let y=0
  for(let i=1;i<segments.length;i++){
    const [start,a]=segments[i-1], [end,b]=segments[i]
    for(let x=start;x<end;x+=0.5){
      points.push({x,y})
      y+=0.5*Math.tan((a+(b-a)*(x-start+0.25)/(end-start))*Math.PI/180)
    }
  }
  points.push({x:260,y})
  return points
}

export function height(path: {x:number,y:number}[], x:number) {
  if(x<0) return 0
  const i=Math.min(path.length-2,Math.floor(x*2)+1)
  return path[i].y+(path[i+1].y-path[i].y)*Math.min(1,2*(x-path[i].x))
}

// Stretch the POC's elevation profile without changing its half-metre contact mesh.
export function routePath(meters:number,slope:number,difficulty:number){
  const reference=road(), path=[{x:-40,y:0}]
  let y=0
  for(let x=0;x<=meters+32;x+=.5){
    path.push({x,y})
    const u=x*finish/meters
    const grade=(height(reference,u+.5)-height(reference,u))*2
    y+=.5*(grade*slope/29+(x>9&&x<meters-10?.015*difficulty*Math.sin(x*.32):0))
  }
  return path
}
