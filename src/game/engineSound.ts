import {height} from './terrain.ts'
import type {Run} from './run.ts'

// Creative tunings. Frequencies describe exhaust pulses, not crankshaft revolutions.
export const profiles={
  van:   {idle:46,top:226,body:420,brightness:1050,rough:.08,volume:.17,rise:.055,fall:.11,partials:[1,.53,.28,.12,.09,.05,.04,.02]},
  pickup:{idle:34,top:167,body:550,brightness:1650,rough:.68,volume:.22,rise:.075,fall:.14,partials:[.74,1,.41,.83,.25,.51,.17,.27,.32,.17,.23,.16]},
  hilux: {idle:29,top:140,body:310,brightness:900,rough:.36,volume:.25,rise:.09,fall:.16,partials:[1,.9,.82,.37,.28,.17,.15,.13,.12,.07]},
  raptor:{idle:54,top:295,body:690,brightness:2350,rough:.43,volume:.21,rise:.04,fall:.085,partials:[1,.38,.84,.24,.54,.2,.32,.15,.23,.12,.12,.08]}
}
export type Profile=typeof profiles.van
export type DriveSound={rpm:number,max:number,gas:boolean,brake:boolean,grade:number,grounded:boolean}
const unit=(n:number)=>Math.max(0,Math.min(n,1))
export function telemetry(run:Run,gas:boolean,brake:boolean):DriveSound{
  const x=run.rig.body.getPosition().x
  return {rpm:run.state.rpm,max:run.v.rpm,gas,brake,grounded:run.rig.grounded(),
    grade:height(run.path,x+.5)-height(run.path,x-.5)}
}
export function targets(p:Profile,d:DriveSound){
  const rev=unit((d.rpm-850)/(d.max-850))
  const throttle=d.gas&&!d.brake?1:0
  const load=throttle*(d.grounded?unit(.45+d.grade*1.6):.12)
  return {
    hz:p.idle+(p.top-p.idle)*rev,
    cutoff:p.body+p.brightness*(.33*rev+.22*throttle+.55*load),
    gain:p.volume*(.29+.28*rev+.18*throttle+.42*load)*(d.brake?.66:1),
    air:(.008+p.rough*.026)*(.22+.5*rev+.5*load+.3*throttle),
    pulse:.12+p.rough*.37+.16*load,
    jitter:p.rough*(14-7*rev)+1.8
  }
}
export function noiseBuffer(c:BaseAudioContext){
  const buffer=c.createBuffer(1,c.sampleRate*2,c.sampleRate)
  const samples=buffer.getChannelData(0)
  let seed=113
  for(let i=0;i<samples.length;i++){
    seed=Math.imul(1664525,seed)+1013904223|0
    samples[i]=seed/2147483648
  }
  return buffer
}

// One continuous voice. The firing waveform, half-order rumble and filtered
// intake share a clock. No audio nodes are allocated by the frame update.
export function motor(c:BaseAudioContext,bus:AudioNode,p:Profile,noise:AudioBuffer,start=true){
  const nodes:AudioNode[]=[]
  const keep=<T extends AudioNode>(node:T)=>{nodes.push(node);return node}
  const osc=()=>keep(c.createOscillator())
  const gain=(v:number)=>{const g=keep(c.createGain());g.gain.value=v;return g}
  const now=c.currentTime,fire=osc(),rumble=osc(),flutter=osc(),jitter=gain(0)
  const filter=keep(c.createBiquadFilter()),breath=keep(c.createBiquadFilter())
  const hiss=keep(c.createBufferSource()),air=gain(0),bass=gain(0),level=gain(0),gate=gain(0)
  const imag=Float32Array.from([0,...p.partials])
  fire.setPeriodicWave(c.createPeriodicWave(new Float32Array(imag.length),imag))
  rumble.type='triangle'
  flutter.frequency.value=7+p.rough*9
  flutter.connect(jitter)
  jitter.connect(fire.detune);jitter.connect(rumble.detune)
  filter.type='lowpass';filter.Q.value=.55
  fire.connect(filter)
  rumble.connect(bass).connect(filter)
  filter.connect(level).connect(gate)
  hiss.buffer=noise;hiss.loop=true
  breath.type='bandpass';breath.Q.value=1.1
  hiss.connect(breath).connect(air).connect(gate)
  // Small, irregular differences in firing pressure and speed across cycles.
  const drift=keep(c.createBiquadFilter()),scatter=gain(135+p.rough*620)
  drift.type='lowpass';drift.frequency.value=36
  hiss.connect(drift).connect(scatter)
  scatter.connect(fire.detune);scatter.connect(rumble.detune)
  const exhaust=keep(c.createBiquadFilter()),texture=gain(.45+p.rough*.6)
  exhaust.type='bandpass';exhaust.frequency.value=p.body;exhaust.Q.value=.85
  hiss.connect(exhaust).connect(texture).connect(filter)
  fire.connect(gain(.48)).connect(texture.gain)
  gate.connect(bus)
  // A short starter turn, ignition flare and settle. Resuming skips ignition.
  const ready=now+(start?.28:0)
  for(const [param,mult] of [[fire.frequency,1],[rumble.frequency,.5]] as const){
    param.setValueAtTime(p.idle*mult*(start?.52:1),now)
    if(start){
      param.linearRampToValueAtTime(p.idle*mult*.72,now+.09)
      param.linearRampToValueAtTime(p.idle*mult*1.75,now+.18)
      param.linearRampToValueAtTime(p.idle*mult,ready)
    }
  }
  gate.gain.setValueAtTime(0,now)
  gate.gain.linearRampToValueAtTime(1,now+.035)
  if(start){
    level.gain.setValueAtTime(.08,now)
    level.gain.linearRampToValueAtTime(p.volume*.93,now+.17)
    air.gain.setValueAtTime(.06,now)
    air.gain.linearRampToValueAtTime(.01,ready)
  }
  filter.frequency.value=p.body*1.35
  breath.frequency.value=920
  const sources=[fire,rumble,flutter,hiss]
  for(const src of sources)src.start(now)
  let last=-1,stopped=false
  function update(d:DriveSound,t=c.currentTime){
    if(stopped||t<ready)return
    const a=targets(p,d)
    const tau=d.brake?.038:a.hz>=last?p.rise:p.fall
    last=a.hz
    fire.frequency.setTargetAtTime(a.hz,t,tau)
    rumble.frequency.setTargetAtTime(a.hz*.5,t,tau)
    filter.frequency.setTargetAtTime(a.cutoff,t,.072)
    breath.frequency.setTargetAtTime(a.cutoff*.8+230,t,.09)
    bass.gain.setTargetAtTime(a.pulse,t,.085)
    level.gain.setTargetAtTime(a.gain,t,d.brake?.04:p.rise*1.5)
    air.gain.setTargetAtTime(a.air,t,.09)
    jitter.gain.setTargetAtTime(a.jitter,t,.08)
  }
  function stop(shutdown=false,t=c.currentTime,done?:()=>void){
    if(stopped)return
    stopped=true
    const duration=shutdown?.32:.036
    if(shutdown){
      for(const param of [fire.frequency,rumble.frequency]){
        param.cancelScheduledValues(t)
        param.setTargetAtTime(15,t,.115)
      }
    }
    gate.gain.cancelScheduledValues(t)
    gate.gain.setTargetAtTime(0,t,duration/5)
    fire.onended=()=>{for(const n of nodes)n.disconnect();done?.()}
    for(const src of sources)src.stop(t+duration)
  }
  return {update,stop,silence:()=>gate.disconnect()}
}
