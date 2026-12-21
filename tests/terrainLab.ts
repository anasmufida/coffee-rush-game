import {prepare} from './feelLab'
import {tracks,drivingTrack} from './drivingTracks.ts'
import {dt} from '../src/game/vehicle.ts'
import type {Config} from '../src/config.ts'
import type {Run} from '../src/game/run.ts'
import {slope} from '../src/game/course.ts'

export function setup(c:Config){
  if(new URLSearchParams(location.search).has('feel'))return prepare(c)
  const profile=document.querySelector<HTMLSelectElement>('#profile')!
  const info=document.querySelector('output')!
  const nav=document.querySelector('nav')!
  const gates=c.terrain.gates
  const input=(id:string)=>document.querySelector<HTMLInputElement>('#'+id)!
  function number(id:string){
    const el=input(id)
    return Math.max(+el.min,Math.min(+el.max,Number.isFinite(el.valueAsNumber)?el.valueAsNumber:+el.defaultValue))
  }
  for(const [key,[label]] of Object.entries(tracks))profile.add(new Option(label,key),profile.options.length-1)
  const params=new URLSearchParams(location.search)
  const selected=params.get('track')??(params.has('fuel')?'normal':'wheelie')
  if(params.has('route')){
    input('route').value=params.get('route')!
    input('route').value=String(Math.round(number('route')))
  }
  if(selected==='normal'||Object.keys(tracks).includes(selected))profile.value=selected
  document.getElementById('normal')!.hidden=profile.value!=='normal'
  let pending=false,active='Normal'
  document.querySelector('#qa')!.addEventListener('input',e=>{
    document.getElementById('custom')!.hidden=profile.value!=='custom'
    document.getElementById('normal')!.hidden=profile.value!=='normal'
    if(e.target!==input('refill')){
      pending=true
      info.textContent='Klik kendaraan untuk menerapkan profil baru.'
    }
  })
  return {
    feel:null,circuit:()=>tracks[profile.value]?drivingTrack(profile.value):undefined,markers:undefined,
    noFuelLimit:()=>input('refill').checked,
    index(){
      pending=false
      active=profile.value==='normal'?'Rute '+Math.round(number('route')):profile.selectedOptions[0].text
      c.terrain.gates=gates
      if(tracks[profile.value])return 0
      if(profile.value==='normal')return Math.round(number('route'))-1
      if(profile.value==='custom'){
        c.terrain.gates=[{...gates[0],angle:number('grade'),length:number('length'),
          friction:number('mu'),roughness:number('rough')}]
        return gates[0].route-1
      }
      return gates[+profile.value].route-1
    },
    start(name:string,launch:()=>void){
      const b=document.createElement('button')
      b.textContent=name;b.onclick=()=>{launch();b.blur()};nav.append(b)
    },
    report(r:Run){
      if(pending)return
      if(info.dataset.vehicle!==r.v.id){
        info.dataset.vehicle=r.v.id
        nav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===r.v.name)))
      }
      const {state:s,rig,path,v,terrain,meter:f}=r,x=rig.body.getPosition().x
      const mu=terrain?.friction[Math.max(0,1+Math.floor(2*x))]??1.25
      const [rear,front]=rig.wheels.map(w=>(rig.contact(w.wheel)?'●':'○')+' '+Math.round(100*w.joint.getJointTranslation())+' cm')
      const motor=rig.wheels.reduce((sum,w)=>sum-w.joint.getMotorTorque(2/dt),0)
      const deg=180/Math.PI
      const rows=[
        [active,v.name,s.distance.toFixed(1)+' m','Lereng '+slope(path,x).toFixed(1)+'°',
         Math.round(s.speed)+' km/j',Math.round(s.rpm)+' rpm','BBM '+s.fuel.toFixed(3)+' / '+v.tank+' L'],
        ['Gas '+Math.round(rig.throttle*100)+'%','Rem '+(rig.braking?'ON':'OFF'),
         'Beban '+Math.round(f.load*100)+'%','Motor '+Math.round(motor)+' Nm','Bodi '+(rig.body.getAngle()*deg).toFixed(1)+'°',
         'ω '+Math.round(rig.body.getAngularVelocity()*deg)+'°/s','Udara '+rig.airTime.toFixed(2)+' s'],
        ['Depan '+front,'Belakang '+rear,'μ '+mu,'Selip '+s.slip.toFixed(1)+' m/s',
         'Δvy '+rig.impact.toFixed(1)+' m/s',s.result??(rig.chassis()?'Sasis':'Aktif')],
        ['Terpakai '+f.used.toFixed(3)+' L','Masuk '+f.gained.toFixed(3)+' L','Terbuang '+f.waste.toFixed(3)+' L',
         'Laju '+f.rate.toFixed(3)+' L/s','Diambil '+s.refills,'Terlewat '+f.missed],
        ['Tempuh '+f.meters.toFixed(1)+' m',f.km.toFixed(2)+' km virtual',f.efficiency.toFixed(2)+' km/L',
         'Jangkauan '+(input('refill').checked?'∞':(s.fuel*f.efficiency).toFixed(1)+' km')]
      ]
      info.innerText=rows.map(row=>row.join(' · ')).join('\n')
    }
  }
}
