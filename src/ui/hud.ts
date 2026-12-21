import type {Run} from '../game/run'
export const num=(v:number)=>v.toLocaleString('id-ID')
export const lv=(index:number)=>String(Math.floor(index/5)+1).padStart(2,'0')
export const coin='<b class="coin">C</b>'
export function hud(r:Run){
  const ticks=Array.from({length:33},(_,i)=>{
    const angle=-108+i*6.75
    return `<path transform="rotate(${angle} 48 48)" stroke="${i>=24?'#ff5940':i%4?'#c6bdaf':'#fffbf5'}" stroke-width="${i%4?1.5:2.5}" d="M48 6v${i%4?4:8}"/>`
  }).join('')
  const digits=Array.from({length:5},(_,i)=>{
    const a=(i*54-108)*Math.PI/180
    return `<text x="${48+27*Math.sin(a)}" y="${51-27*Math.cos(a)}" fill="${i>=3?'#ff8060':'white'}">${+(r.v.rpm*i/4000).toFixed(1)}</text>`
  }).join('')
  return `<div class="route"><b>LV ${lv(r.index)}</b><span class="chip"><progress id="distance" max="${r.route.meters}"></progress><strong id="left"></strong></span></div>
    <div class="chip collected">${coin}<strong id="coins"></strong></div><button data-act="pause" class="square pause" aria-label="Jeda">Ⅱ</button>
    <button class="pedal" id="brake"><i></i>REM</button><button class="pedal" id="gas"><i></i>GAS</button>
    <section class="cluster">
    <svg width="96" height="96" viewBox="0 0 96 96">
    <circle cx="48" cy="48" r="47" stroke="#756957" stroke-width="2" fill="#121212"/>
    <g text-anchor="middle" font-size="9" font-weight="900" stroke-linecap="round">${ticks}${digits}
    <path id="needle" stroke="#D9A21C" stroke-width="3" d="M48 48V27"/><circle cx="48" cy="48" r="4" stroke="#D9A21C" stroke-width="3"/>
    <text id="rpm" fill="white" x="48" y="70" font-size="17"></text><text x="48" y="83" fill="#EFEAD8">×1000 RPM</text></g></svg>
    <div class="readout"><div><strong id="speed"></strong> km/h</div>
    <div id="fuel"><svg width="18" height="17" viewBox="0 0 18 17"><path d="M1 16h12M3 16V2h8v14m0-8H3m8 2h2v3h3V5l-3-3" fill="none" stroke="currentColor" stroke-width="2"/></svg> <b id="pct"></b></div>
    <div class="scale">E <i id="tank"></i> F</div></div></section>`
}
export function instruments(root:HTMLElement,r:Run){
  const el=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
  const {route,state:s,v}=r
  const refs=['left','coins','rpm','speed','pct'].map(el)
  const dist=el('distance') as HTMLProgressElement,needle=el('needle'),tank=el('tank'),fuel=el('fuel')
  const seen=new Map<string,unknown>()
  let textAt=-1
  const set=(key:string,value:unknown,write:()=>unknown)=>{if(seen.get(key)!==value){seen.set(key,value);write()}}
  return ()=>{
    const duration=r.visual.effectSeconds
    let pulse=0,lit=0
    for(const event of r.bursts){
      const u=(s.time-event.time)/duration
      if(event.kind==='fuel'){
        lit=Math.max(lit,1-u)
      }else pulse=Math.max(pulse,Math.sin(Math.PI*Math.min(1,u*2.8)))
    }
    // Only touch the DOM when a value changes: each write restyles the overlay.
    const pct=Math.ceil(100*s.fuel/v.tank)
    const full=Math.round(1000*s.fuel/v.tank)/10
    const values=[(route.km*(1-s.distance/route.meters)).toFixed(1)+' km',String(s.coins),(s.rpm/1000).toFixed(1),String(Math.round(s.speed)),pct+'%']
    // Readouts at ~10 Hz: text changes repaint their layer and are unreadable faster anyway.
    if(Math.abs(s.time-textAt)>=.1||s.result){
      textAt=s.time
      refs.forEach((n,i)=>{if(n.textContent!==values[i])n.textContent=values[i]})
    }
    set('coin',pulse.toFixed(2),()=>refs[1].style.transform=pulse?'scale('+(1+.23*pulse)+')':'')
    set('lit',lit.toFixed(2),()=>{
      fuel.style.transform=lit?'scale('+(1+.11*lit)+')':''
      tank.style.filter=lit?'brightness('+(1+lit)+')':''
    })
    set('dist',Math.round(s.distance*2),()=>dist.value=s.distance)
    set('needle',Math.round(s.rpm/v.rpm*432),()=>needle.setAttribute('transform','rotate('+(-108+216*s.rpm/v.rpm).toFixed(1)+' 48 48)'))
    set('full',full,()=>tank.style.setProperty('--full',full+'%'))
    set('low',pct<20,()=>tank.style.color=fuel.style.color=pct<20?'#ff674d':'var(--gold)')
  }
}
