/// <reference types="vite/client" />
import {defaults} from './defaults'
import {loadConfig} from './config'
import {delivery,type Run} from './game/run'
import {fixedClock} from './game/vehicle'
import {paint,setDetail} from './game/render'
import {parked} from './game/sprites'
import {fresh,purchase,pendingUpgrade,recoveryGap,settle,unlocked} from './player'
import {localSave,openSave} from './persistence'
import {controls} from './ui/input'
import {screen,type Screen} from './ui/screens'
import {instruments} from './ui/hud'
import {audio} from './audio'
import './ui/style.css'

const ui=document.querySelector<HTMLElement>('#ui')!
const warn=document.querySelector<HTMLElement>('#warning')!
// The layout is designed at 844 × 390. The app box grows along whichever axis the screen
// has to spare, so it always fills the viewport; controls anchor to its edges.
let appW=844,appH=390,onResize=()=>{}
function resize(){
  const w=innerWidth,h=innerHeight,scale=Math.min(w/844,h/390)
  appW=w/scale;appH=h/scale
  // Menu art keeps its 844 × 390 size so nothing in it is cropped: centred on wide screens
  // (mirrored copies fill the sides, see style.css), on the bottom edge of taller ones.
  const style=document.body.style
  style.setProperty('--scale',String(scale))
  style.setProperty('--app-w',appW+'px')
  style.setProperty('--app-h',appH+'px')
  style.setProperty('--art-x',(appW-844)/2+'px')
  style.setProperty('--art-y',appH-390+'px')
  onResize()
}
resize();window.addEventListener('resize',resize)

// Optional host adapter. Only the development entry point supplies one.
export type SessionAdapter={
  circuit():Run['path']|undefined
  markers?:Parameters<typeof paint>[3]
  start(name:string,launch:()=>void):void
  report(run:Run):void
  index?:()=>number
  noFuelLimit?:()=>boolean
  feel?:{
    options():Parameters<typeof delivery>[4]
    before(run:Run):void
    view(run:Run,ms:number):Run
    screen(next:string):void
    connect(actions:Record<string,()=>void>):void
  }|null
}
type Setup=(config:typeof defaults)=>SessionAdapter
async function start(setup?:Setup){
  const c=await loadConfig()
  const track=import.meta.env.DEV?setup?.(c):undefined
  const lab=track?.index?track:null
  const feel=lab?.feel
  if(feel)resize()
  const qa=import.meta.env.DEV&&window.name==='rush-qa'
  const session=track?null:openSave(c,localSave(qa?'cw.rush.qa':undefined),message=>{warn.textContent=message})
  if(qa&&location.search==='?empty')c.fuel.initial=.006
  const p=session?.player??fresh(c)
  if(track){p.owned=c.vehicles.map(v=>v.id);if(!feel)p.music=false}
  const sound=audio(p)
  const save=()=>{
    if(!session)return
    if(run)p.furthestMeters=Math.max(p.furthestMeters,run.state.distance)
    session.checkpoint()
  }
  const root=document.documentElement.style
  root.setProperty('--ink',c.theme.primary)
  root.setProperty('--gold',c.theme.secondary)
  for(const key of ['home','garage'] as const){
    const asset=new URL('./assets/'+c.assets[key],document.baseURI)
    root.setProperty('--'+key,'url("'+asset.href+'")')
  }
  document.title=c.title+(lab?' · Fuel Test Lab':' · CW Club')
  const cars=new Image()
  let current:Screen='splash',garage=0,run:Run|null=null,fromPause=false
  let updateHud=()=>{}
  const input=controls(ui,()=>current==='drive',()=>show('pause'))
  function drawCars(){
    if(!cars.naturalWidth)return
    ui.querySelectorAll<HTMLCanvasElement>('[data-car]').forEach(el=>parked(el.getContext('2d')!,cars,Number(el.dataset.car)))
  }
  function show(next:Screen){
    input.release()
    current=next
    if(import.meta.env.DEV&&feel)feel.screen(next)
    if(run&&next==='pause')save()
    if(next==='home'||next==='garage')run=null
    sound.screen(next,run)
    ui.dataset.screen=next
    ui.innerHTML=screen(next,c,p,garage,run,fromPause)
    drawCars()
    if(run&&['drive','pause','restart','exit','settings'].includes(next)){
      updateHud=instruments(ui,run)
      updateHud()
    }
  }
  function play(index:number,recovery=false){
    const vehicle=c.vehicles.find(v=>v.id===p.selected)!
    const routeIndex=track?.index?.()??(track?0:index)
    run=delivery(c,routeIndex,vehicle,track?.circuit(),import.meta.env.DEV?feel?.options():undefined)
    run.recovery=recovery
    if(track&&!lab)run.pickups.length=0
    if(qa&&location.search==='?flip'){
      run.rig.body.setTransform({x:0,y:1.15},Math.PI)
      // Rotate the entire rig together to keep the suspension anchors coincident.
      run.rig.wheels.forEach(({wheel},i)=>{
        wheel.setTransform({x:(i?-.5:.5)*vehicle.wheelbase,y:1.77},Math.PI)
      })
    }
    if(!track){p.attempts++;save()}
    show('drive')
  }
  const actions:Record<string,()=>void>={
    home:()=>show('home'),play:()=>play(p.completed.length%40),
    garage:()=>{garage=c.vehicles.indexOf(pendingUpgrade(p,c)??c.vehicles.find(v=>v.id===p.selected)!);show('garage')},
    prev:()=>{garage=(garage+3)%4;show('garage')},next:()=>{garage=(garage+1)%4;show('garage')},
    choose:()=>{
      const v=c.vehicles[garage]
      if(p.owned.includes(v.id)){p.selected=v.id;save();show('garage')}
      else if(unlocked(p,v))show(p.balance<v.price?'short':'buy')
    },
    confirm:()=>{if(current==='buy'&&purchase(p,c.vehicles[garage])){save();show('bought')}},
    cancel:()=>show('garage'),
    back:()=>show(current==='settings'&&fromPause?'pause':'home'),
    settings:()=>{fromPause=current==='pause';show('settings')},
    music:()=>{p.music=!p.music;save();show('settings')},
    sound:()=>{p.sound=!p.sound;save();show('settings')},
    pause:()=>show('pause'),resume:()=>show('drive'),restart:()=>show('restart'),exit:()=>show('exit'),
    retry:()=>play(run!.index,run!.recovery),continue:()=>play(run!.index+1),
    recover:()=>{if(!track&&recoveryGap(p,c)>0)play(0,true)}
  }
  if(import.meta.env.DEV&&feel)feel.connect(actions)
  ui.addEventListener('click',event=>{
    const el=(event.target as Element).closest<HTMLButtonElement>('button[data-act]')
    if(!el||el.disabled||el.closest('[inert]'))return
    sound.wake()
    actions[el.dataset.act!]?.()
    sound.fx(current==='bought'?'purchase':'button')
  })
  const suspend=()=>{
    input.release()
    if(current==='drive')show('pause')
    sound.hide()
  }
  window.addEventListener('blur',suspend)
  window.addEventListener('pagehide',e=>{suspend();if(!e.persisted)sound.dispose()})
  if(import.meta.hot)import.meta.hot.dispose(sound.dispose)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  window.addEventListener('keydown',e=>{if(!e.repeat)sound.wake()})
  window.addEventListener('pointerdown',sound.wake)
  show('splash')
  const began=performance.now()
  // One canvas and one rAF loop; no engine copies it onto a second canvas each frame.
  const world=document.createElement('canvas')
  document.querySelector('#world')!.append(world)
  const pen=world.getContext('2d',{alpha:false})!
  // Frame governor: lower the backing resolution, then detail, while frames stay slow.
  // The first seconds of play are skipped (JIT and image warm-up); one step back up is allowed.
  const levels=[1,.8,.64]
  let level=0,slow=0,sampled=0,warm=150,raised=false
  function resolution(){
    const h=Math.round(592*levels[level])
    world.height=h;world.width=Math.round(h*appW/appH)
    setDetail(level>0)
  }
  resolution()
  onResize=()=>{
    resolution()
    if(run&&current!=='drive')paint(pen,run,cars,track?.markers??run.terrain?.markers)
  }
  function govern(ms:number){
    if(ms>250)return
    if(warm>0){warm--;return}
    sampled++;if(ms>20)slow++
    if(sampled<120)return
    if(slow>sampled*.25&&level<levels.length-1){level++;resolution();warm=60}
    else if(slow<sampled*.02&&level>0&&!raised){level--;raised=true;resolution();warm=60}
    slow=sampled=0
  }
  const advance=fixedClock(()=>{
    if(!run||current!=='drive')return
    const s=run.state,coins=s.coins,fill=s.refills
    const vel=run.rig.body.getLinearVelocity()
    const vx=vel.x,vy=vel.y
    const unlimited=lab?.noFuelLimit?.()
    if(unlimited)s.fuel=run.v.tank
    if(import.meta.env.DEV&&feel)feel.before(run)
    run.tick(input.down('gas'),input.down('brake'))
    if(unlimited)s.fuel=run.v.tank
    const after=run.rig.body.getLinearVelocity()
    sound.impact(Math.hypot(after.x-vx,after.y-vy),s.time)
    if(coins!==s.coins)sound.fx('coin')
    if(fill!==s.refills)sound.fx('fuel')
    const previousLevel=p.level
    if(s.result&&(track||settle(p,run,c))){
      lab?.report(run)
      save()
      const outcome=s.result==='success'?'success':'failed'
      show(outcome)
      sound.fx(outcome)
      if(s.result==='flip')sound.fx('flip')
      if(p.level>previousLevel)sound.fx('level')
    }
  })
  let last=0
  function frame(now:number){
    requestAnimationFrame(frame)
    const ms=last?now-last:1000/60
    last=now
    if(current!=='drive'||!run)return
    govern(ms)
    advance(ms)
    sound.update(input.down('gas'),input.down('brake'))
    paint(pen,import.meta.env.DEV&&feel?feel.view(run,ms):run,cars,track?.markers??run.terrain?.markers)
    track?.report(run)
    updateHud()
  }
  requestAnimationFrame(frame)
  let loaded=0
  await Promise.all([Promise.resolve(),...Object.entries(c.assets).map(async([name,path])=>{
    const img=name==='fleet'?cars:new Image()
    img.src='./assets/'+path
    try{await img.decode()}catch{
      const key=name as keyof typeof c.assets
      c.assets[key]=defaults.assets[key]
      img.src='./assets/'+c.assets[key]
      await img.decode()
      if(key==='home'||key==='garage')root.setProperty('--'+key,'url("'+img.src+'")')
    }
    if(img===cars)drawCars()
  })].map(async task=>{
    await task
    const pct=++loaded*20
    ui.querySelector('progress')!.value=pct
    ui.querySelector('.loader span')!.textContent=pct+'%'
  }))
  setTimeout(()=>{
    show('home')
    if(track)for(const v of c.vehicles)track.start(v.name,()=>{
      sound.wake()
      p.selected=v.id
      play(0)
    })
  },Math.max(0,1400-performance.now()+began))
}
export function boot(setup?:Setup){
  return start(setup).catch(e=>{console.error(e);warn.textContent='Gagal memuat game. Periksa aset dan muat ulang.'})
}
