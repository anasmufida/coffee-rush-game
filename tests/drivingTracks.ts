// QA only. [horizontal metres, grade in degrees] with linear transitions.
export const tracks:Record<string,[string,number[][]]>={
  flat:['Akselerasi datar',[[0,0]]],
  wheelie:['Wheelie',[[0,0],[12,0],[21,52],[27,52],[30,0]]],
  uphill:['Tanjakan ekstrem',[[0,0],[18,0],[25,52],[26,52],[29,-22],[45,-22],[49,0]]],
  downhill:['Rem turunan',[[0,0],[30,0],[33,-32],[53,-32],[58,0]]],
  jump:['Puncak & lompatan',[[0,0],[24,0],[32,21],[37,21],[43,-21],[56,-21],[65,0]]],
  air:['Rotasi udara',[[0,0],[20,0],[28,24],[32,24],[37,-18],[54,-18],[60,0]]],
  landing:['Pemulihan landing',[[0,0],[20,0],[26,17],[31,17],[35,-24],[40,-24],[45,0],[48,10],[54,0]]],
  rough:['Uji suspensi',[[0,0]]]
}
export function drivingTrack(id:string,points=tracks[id][1]){
  const path=[{x:-40,y:0}]
  let y=0
  for(let x=0;x<=262;x+=.5){
    const wave=id==='rough'&&x>=18&&x<162?.16*(1-Math.cos((x-18)*Math.PI/3))+.05*(1-Math.cos((x-18)*Math.PI)):0
    path.push({x,y:y+wave})
    const i=points.findIndex(([start])=>start>x)
    if(i>0){
      const [a,lo]=points[i-1],[b,hi]=points[i]
      y+=.5*Math.tan((lo+(hi-lo)*(x+.25-a)/(b-a))*Math.PI/180)
    }
  }
  return path
}
