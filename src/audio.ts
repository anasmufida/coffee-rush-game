import type {Player} from './player'
import type {Run} from './game/run'
import type {Screen} from './ui/screens'
import {motor,noiseBuffer,profiles,telemetry} from './game/engineSound'

type Effect='button'|'coin'|'fuel'|'purchase'|'success'|'failed'|'level'|'impact'|'flip'
type Tone=[hz:number,end:number,delay:number,duration:number,volume:number]
const cues:Record<Effect,Tone[]>={
  button:[[660,420,0,.055,.05]],
  coin:[[988,1108,0,.08,.08],[1480,1661,.065,.17,.06]],
  fuel:[[210,440,0,.14,.08],[370,740,.1,.18,.075]],
  purchase:[[523,523,0,.18,.07],[659,659,.08,.2,.07],[784,1047,.16,.3,.075]],
  success:[[392,392,0,.22,.085],[494,494,.12,.2,.08],[587,587,.24,.21,.08],[784,784,.36,.44,.09]],
  level:[[784,784,.7,.2,.08],[988,988,.81,.22,.08],[1175,1175,.92,.2,.08],[1568,1568,1.04,.5,.07]],
  failed:[[330,294,0,.26,.08],[247,220,.18,.28,.08],[165,110,.37,.42,.085]],
  impact:[[145,38,0,.19,.135]],
  flip:[[168,45,0,.25,.14],[124,38,.18,.3,.1],[83,32,.37,.29,.08]]
}

export function audio(p:Player,monitor?:(mix:GainNode)=>void){
  let ctx:AudioContext|undefined,output:GainNode,noise:AudioBuffer
  let voice:ReturnType<typeof motor>|undefined,active:Run|null=null
  let playing=false,background=document.hidden,beat=0,ignite=false,lastImpact=-1
  let musicTimer:number|undefined
  const effects=new Set<AudioScheduledSourceNode>()
  let lastCoin=-1,streak=0
  function cancelSounds(){
    lastCoin=-1;streak=0
    for(const src of effects){src.stop();src.disconnect()}
    effects.clear()
    window.clearInterval(musicTimer);musicTimer=undefined
  }
  function tone([hz,end,delay,length,volume]:Tone,kind:OscillatorType='sine',crash=false){
    if(!ctx||background||effects.size>=32)return
    const c=ctx,t=c.currentTime+delay
    const env=c.createGain()
    const src=crash?c.createBufferSource():c.createOscillator()
    const filter=crash?c.createBiquadFilter():undefined
    if('buffer' in src&&filter){
      src.buffer=noise
      filter.type='bandpass';filter.frequency.value=820
      src.connect(filter).connect(env)
    }else if('type' in src){
      src.type=kind
      src.frequency.setValueAtTime(hz,t)
      src.frequency.exponentialRampToValueAtTime(end,t+length)
      src.connect(env)
    }
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(volume,t+.006)
    env.gain.exponentialRampToValueAtTime(.0001,t+length)
    env.connect(output)
    effects.add(src)
    src.onended=()=>{effects.delete(src);src.disconnect();filter?.disconnect();env.disconnect()}
    src.start(t);src.stop(t+length+.01)
  }
  function fx(name:Effect){
    if(!p.sound||!ctx||background)return
    if(name==='coin'){
      const elapsed=ctx.currentTime-lastCoin
      if(elapsed<.045)return
      streak=elapsed<.24?Math.min(7,streak+1):0
      lastCoin=ctx.currentTime
      const pitch=2**(streak/36)
      for(const [hz,end,delay,length,volume] of cues.coin)
        tone([hz*pitch,end*pitch,delay,length/(1+streak*.13),volume/(1+streak*.16)])
      return
    }
    for(const cue of cues[name]){
      const crash=name==='flip'||name==='impact'
      tone(cue,crash?'triangle':'sine')
      if(crash)tone(cue,'sine',true)
    }
  }
  const tails=new Set<ReturnType<typeof motor>>()
  function sync(){
    if(!ctx||background||!playing||!active)return
    if(p.sound&&!voice){
      const profile=profiles[active.v.id as keyof typeof profiles]??profiles.van
      voice=motor(ctx,output,profile,noise,ignite)
      ignite=false
    }
    if(p.music&&musicTimer===undefined){
      musicTimer=window.setInterval(()=>{
        if(p.music&&playing&&!background){
          const hz=[196,294,392,494,330,294,247,294,165,247,330,392,440,330,294,247][beat++%16]
          tone([hz,hz,0,.56,.021])
        }
      },360)
    }
  }
  // Call directly from user input. Some WebViews require another gesture after interruption.
  function wake(){
    if(document.hidden)return
    background=false
    try{
      if(!ctx){
        const Audio=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext
        if(!Audio)return
        ctx=new Audio()
        output=ctx.createGain()
        output.gain.value=.83
        output.connect(ctx.destination)
        noise=noiseBuffer(ctx)
        monitor?.(output)
      }
      if(ctx.state!=='running')void ctx.resume().catch(()=>{})
      sync()
    }catch{ /* A disabled audio device must not block a delivery. */ }
  }
  function screen(next:Screen,run:Run|null){
    const changed=active!==run
    playing=next==='drive'
    if(changed){lastImpact=-1;ignite=true}
    active=run
    if(changed||!playing||!p.sound){
      if(voice){
        const tail=voice
        tails.add(tail)
        tail.stop(next==='success'||next==='failed',undefined,()=>tails.delete(tail))
      }
      voice=undefined
      cancelSounds()
    }
    sync()
  }
  function update(gas:boolean,brake:boolean){
    if(!voice||!playing||!active)return
    voice.update(telemetry(active,gas,brake))
  }
  function impact(delta:number,time:number){
    if(playing&&delta>1.65&&time-lastImpact>.32){
      lastImpact=time
      fx('impact')
    }
  }
  function hide(){
    background=true
    voice?.silence();voice?.stop();voice=undefined
    for(const tail of tails)tail.silence()
    tails.clear()
    cancelSounds()
    if(ctx&&ctx.state!=='closed')void ctx.suspend().catch(()=>{})
  }
  function dispose(){
    hide()
    if(ctx)void ctx.close().catch(()=>{})
    ctx=undefined
    active=null
  }
  return {wake,screen,update,impact,fx,hide,dispose}
}
