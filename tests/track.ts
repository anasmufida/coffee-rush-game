import type {Config} from '../src/config.ts'
import type {Run} from '../src/game/run.ts'

// World metres. Angles are linearly interpolated between grade markers.
const grades=[
  [0,0],[40,0],[45,9],[58,9],[63,0],[68,-9],[81,-9],[86,0],
  [92,0],[98,20],[112,20],[119,0],[126,-18],[141,-18],[148,0],
  [155,0],[162,35],[180,35],[188,0],[196,-26],[216,-26],[224,0]
]
export const finish=340
export function circuit(){
  const path=[{x:-40,y:0}]
  let y=0
  for(let x=0;x<=finish+32;x+=.5){
    let h=y
    if(x>=228&&x<276)h+=.48*(1-Math.cos((x-228)*Math.PI/8))
    if(x>=280&&x<300)h+=.075*(1-Math.cos((x-280)*Math.PI/2.5))
    path.push({x,y:h})
    const i=grades.findIndex(([start])=>start>x)
    if(i>0){
      const [a,lo]=grades[i-1],[b,hi]=grades[i]
      y+=.5*Math.tan((lo+(hi-lo)*(x+.25-a)/(b-a))*Math.PI/180)
    }
  }
  return path
}
export function setup(c:Config){
  Object.assign(c.levels[0].stages[0],{meters:finish,km:finish/1000,coins:[],fuelAt:[],environment:'daylight'})
  const zones=['Datar','Naik 9°','Turun','Naik 20°','Turun','Naik 35°','Turun 26°','Gelombang','Bump','Rem']
  const marks=[40,63,92,119,155,188,228,280,300,Infinity]
  const info=document.querySelector('output')!
  return {
    circuit,
    markers:[{x:36,angle:9},{x:88,angle:20},{x:151,angle:35},{x:185,angle:-26}],
    start(v:string,launch:()=>void){
      const nav=document.querySelector('nav')!
      const button=document.createElement('button')
      button.textContent=v
      button.onclick=()=>{launch();button.blur()}
      nav.append(button)
    },
    report(r:Run){
      const x=r.state.distance
      if(info.dataset.vehicle!==r.v.id){
        info.dataset.vehicle=r.v.id
        document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===r.v.name)))
      }
      const travel=r.rig.wheels.map(w=>Math.round(w.joint.getJointTranslation()*100))
      info.textContent=r.v.name+' · '+Math.floor(x)+' m · '+zones[marks.findIndex(m=>x<m)]+' · '+travel.join('/')+' cm · '+(r.rig.grounded()?'Kontak':'Udara')
    }
  }
}
