import {labOptions,playground,playgrounds} from './arcade'
import {course,tune,names} from './feelProfiles'
import {projector} from './feelView'
import type {Config} from '../src/config'
import type {Run} from '../src/game/run'
import './feel.css'

export function prepare(c:Config){
  const header=document.querySelector<HTMLElement>('#qa')!
  document.body.classList.add('testing')
  header.id='picker'
  header.hidden=true
  const original=structuredClone(c)
  const presets=[
    ['1 · Kontrol',0,'BA'],['2a · Tanjakan',1,'AC'],['2b · Turunan',1,'AC'],
    ['3 · Offroad',2,'CA'],['4 · Lompatan',2,'AC'],['5 · Gabungan',3,'DA']
  ] as const
  header.innerHTML=`<div><strong>Coffee Rush <small> / Lab 6.7</small></strong>
    <label>Sesi<select id="session"></select></label>
    <label>Varian<select id="variant"></select></label>
    <label>Lintasan<select id="road"></select></label>
    <label>Mobil<select id="car"></select></label>
    <label><input type="checkbox" id="smooth"> Interpolasi visual (uji)</label>
    <button class="gold" id="go">MULAI ››</button>
    <small>R · Ulang　 M · Pemilih　 ← Rem　 → Gas　 Sentuh Ⅱ untuk menu</small>
    <details id="rate"><summary>Nilai sesi ini</summary><form></form>
    <button id="download">Unduh semua catatan</button>
    <small>Catatan hanya di tab ini sampai dimuat ulang.</small></details></div>`
  const select=(id:string)=>header.querySelector<HTMLSelectElement>('#'+id)!
  const road=select('road'),car=select('car'),session=select('session'),variant=select('variant')
  const smooth=header.querySelector<HTMLInputElement>('#smooth')!
  const launches:(()=>void)[]=[]
  c.vehicles.forEach(v=>car.add(new Option(v.name,v.id)))
  presets.forEach(([name],i)=>session.add(new Option(name,String(i+1))))
  session.add(new Option('Bebas · A–J','free'))
  names.forEach((name,i)=>road.add(new Option(name,String(i+1))))
  playgrounds.forEach((name,i)=>road.add(new Option(name,'P'+(i+1))))
  for(const name of Array.from({length:40},(_,i)=>'R'+(i+1)))road.add(new Option(name,name))
  const q=new URLSearchParams(location.search)
  function choose(el:HTMLSelectElement,value:string|null){
    if([...el.options].some(o=>o.value===value))el.value=value!
  }
  choose(session,q.has('road')||q.has('variant')||q.has('car')?'free':q.get('session'))
  function preset(){
    const i=session.selectedIndex,p=presets[i]
    road.disabled=car.disabled=!!p
    if(p){road.selectedIndex=i;car.selectedIndex=p[1]}
    variant.replaceChildren()
    for(const k of (p?'XY':'ABCDEFGHIJ'))variant.add(new Option(k,k))
  }
  preset()
  session.onchange=preset
  for(const el of [road,car,variant])choose(el,q.get(el.id))
  smooth.checked=q.get('smooth')==='1'
  const candidate=()=>presets[session.selectedIndex]?.[2][variant.selectedIndex]??variant.value
  let index=0
  const projection=projector()
  const notes=feedback(header)
  header.querySelector<HTMLButtonElement>('#go')!.onclick=()=>{
    const cfg=structuredClone(original)
    tune(cfg,candidate())
    index=0
    if(road.value.startsWith('R'))index=Number(road.value.slice(1))-1
    else if(road.value.startsWith('P'))playground(cfg,Number(road.value.slice(1)))
    else course(cfg,+road.value)
    c.levels=cfg.levels
    c.terrain=cfg.terrain
    c.vehicles.forEach((v,i)=>Object.assign(v,cfg.vehicles[i]))
    notes.begin([session.selectedOptions[0].text,road.selectedOptions[0].text,car.value,variant.value,smooth.checked?'interpolasi':'asli'].join(' / '))
    launches[car.selectedIndex]()
  }
  let current=''
  const feel={
    options:()=>labOptions(candidate(),car.value),
    screen(next:string){
      current=next
      projection.reset()
      if(next==='home')header.scrollTop=0
      header.hidden=next!=='home'
      document.getElementById('app')!.inert=!header.hidden
    },
    connect(actions:Record<string,()=>void>){
      actions.continue=actions.garage=actions.recover=actions.home
      actions.restart=actions.retry
      actions.exit=actions.home
      window.addEventListener('keydown',e=>{
        if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!['drive','pause','success','failed'].includes(current))return
        if(e.code==='KeyR')actions.retry()
        if(e.code==='KeyM')actions.home()
      })
    },
    before(r:Run){projection.before(r,smooth.checked)},
    view:projection.view
  }
  return {feel,markers:undefined,circuit:()=>undefined,noFuelLimit:()=>false,
    index:()=>index,
    start(_name:string,launch:()=>void){launches.push(launch)},
    report(_r:Run){}
  }
}

function feedback(header:HTMLElement){
  const form=header.querySelector('form')!
  const scores=['Keseruan','Adrenalin','Gas','Rem','Handling','Variasi medan','Kesulitan','Keadilan saat gagal','Kepuasan','Kelancaran']
  const questions=['Varian mana lebih seru?','Mobil lebih responsif?','Teknik membantu?','Rintangan memacu adrenalin?','Mau ulang setelah gagal?','Apa yang kurang?','Perangkat']
  form.innerHTML=`<small>Mulai satu putaran dahulu. Skala 1–5 dari rendah ke tinggi.</small>`+
    scores.map(k=>`<label>${k}<select name="${k}"><option value="">—</option>${[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')}</select></label>`).join('')+
    questions.map(k=>`<label>${k}<input name="${k}"></label>`).join('')
  const records=new Map<string,HTMLFormElement>()
  const inputs=new Map<string,Set<string>>()
  let active='',hz:number|undefined
  const samples:number[]=[]
  function frame(t:number){
    samples.push(t)
    if(samples.length<32)requestAnimationFrame(frame)
    else hz=Math.round(31000/(t-samples[0]))
  }
  requestAnimationFrame(frame)
  window.addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft','KeyD','KeyA'].includes(e.code))inputs.get(active)?.add('keyboard')})
  window.addEventListener('pointerdown',e=>{if((e.target as Element).closest('.pedal'))inputs.get(active)?.add(e.pointerType)})
  header.querySelector<HTMLButtonElement>('#download')!.onclick=()=>{
    const data=Array.from(records,([session,f])=>({session,input:[...inputs.get(session)!],...Object.fromEntries(new FormData(f))}))
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({browser:navigator.userAgent,platform:navigator.platform,hzEstimate:hz,data},null,2)],{type:'application/json'}))
    a.download='coffee-rush-lab.json'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  header.querySelector('summary')!.textContent='Penilaian tersedia setelah bermain'
  form.hidden=true
  return {begin(key:string){
    active=key
    if(!records.has(key)){
      const copy=form.cloneNode(true) as HTMLFormElement
      copy.hidden=false
      records.set(key,copy)
      inputs.set(key,new Set())
    }
    header.querySelector('form')!.replaceWith(records.get(key)!)
    header.querySelector('summary')!.textContent='Nilai putaran · '+key
    header.querySelector('details')!.open=false
  }}
}
