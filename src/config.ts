import {patterns} from './game/collectibles.ts'
import {defaults} from './defaults.ts'
export type Config=typeof defaults
export type Vehicle=Config['vehicles'][number]
export type Route=Config['levels'][number]['stages'][number]


// Only known keys, same fixed roster and progression shape. Recovery per field.
export function normalize(raw:any,base:Config):Config {
  function safe(v:any,d:any,k=''):any{
    if(Array.isArray(d)){
      if(k==='coins'||k==='fuelAt')return Array.isArray(v)&&v.length<100&&v.every(n=>Number.isFinite(n)&&n>0&&n<1)?[...new Set(v)]:d
      return d.map((x,i)=>safe(v?.[i],x))
    }
    if(typeof d==='object')return Object.fromEntries(Object.keys(d).map(key=>{
      const field=k==='mud'&&key==='friction'?'mudGrip':k==='economy'&&key==='special'?'specialCoins':key
      return [key,safe(v?.[key],d[key],field)]
    }))
    if(typeof d==='string'){
      if(k==='section')return typeof v==='string'&&(!v||v.length<65&&v.split(' ').length<=5&&
        v.split(' ').every(t=>Object.keys(base.terrain.segments).includes(t)))?v:d
      if(k==='formation')return v==='auto'||patterns.includes(v)?v:d
      if(k==='pool')return typeof v==='string'&&v.length<160&&v.split(' ').every(t=>Object.keys(base.terrain.segments).includes(t))?v:d
      if(typeof v!=='string'||!v.trim()||v.length>48||/[<>&"']/.test(v))return d
      if(k==='id'||k==='environment'&&!['morning','daylight','sunset','night'].includes(v))return d
      if(k==='primary'||k==='secondary')return /^#[a-f0-9]{6}$/i.test(v)?v:d
      if(['home','garage','logo','fleet'].includes(k)&&!/^[-\w]+\.(png|webp|svg)$/.test(v))return d
      return v
    }
    if(typeof d==='boolean')return typeof v==='boolean'?v:d
    const ranges:Record<string,number[]>={
      clearBonus:[0,1000],recoveryShare:[.1,.3],refillLiters:[0,5],startScale:[.5,2],idleScale:[.5,2],idleRPM:[500,1200],rolling:[.6,1],
      throttleCost:[0,.35],rpmCost:[0,.15],loadCost:[0,.4],driveRate:[.005,.05],
      regular:[1,100],perGroup:[3,12],spacing:[.85,2],density:[.4,1.8],coinSize:[.6,1.1],coinRadius:[.28,.65],
      coinHeight:[.85,1.6],fuelSize:[1,1.55],fuelRadius:[.45,.85],fuelHeight:[1,1.8],spinHz:[.2,2],
      floatHz:[.2,2],bob:[0,.12],sparkle:[0,2],effectSeconds:[.35,1],arcHeight:[.2,.8],
      seed:[0,4294967295],seedStep:[1,9999],approach:[8,18],runout:[10,18],surface:[1,1.5],
      lengthVariation:[0,.35],stageStep:[0,.05],noiseRate:[.5,2],noiseRatio:[1,3],warningAngle:[8,25],
      warningLead:[3,9],stallAngle:[15,35],stallSeconds:[2,6],stepGain:[.1,.6],slipSpeed:[1,8],
      scale:[.45,1.1],length:[6,100],minAngle:[-40,0],maxAngle:[0,40],waves:[0,6],
      roughness:[0,6],curvature:[.65,2],smooth:[2,12],elevation:[-1,1],direction:[-1,1],
      route:[1,40],angle:[30,51],frequency:[.3,2],friction:[1,1.5],mudGrip:[.25,1],passDrag:[0,.45],mudDrag:[0,.1],leadIn:[8,55],tailScale:[.5,1],
      response:[.1,.35],grip:[1.1,1.65],braking:[8,12],centerX:[-.32,.12],centerY:[-.35,.38],
      liftScale:[.35,1.2],diveScale:[.55,1.2],spinDrag:[.8,1.8],
      rearDrive:[.45,.93],angularDrag:[.1,1.8],pitchRadiusSq:[1.05,1.8],airGas:[0,6],airBrake:[0,7],
      assistRate:[1,4],brakeFront:[.5,.86],settleRate:[.4,2],strandedDegrees:[78,95],strandedSeconds:[1.5,4],restSpeed:[.1,.6],restSpin:[.1,.4],
      meters:[100,800],km:[1,200],slope:[1,33],difficulty:[1,5],special:[.01,.99],speed:[5,30],power:[10,300],torque:[200,15000],rpm:[2500,15000],radius:[.2,.5],wheelbase:[2,3.5],stability:[0,1],hz:[1,12],damping:[.1,1],clearance:[.1,.5],mass:[500,4000],sprite:[0,3],unlock:[0,40],efficiency:[1,100],tank:[.5,100],idle:[.001,.02],drag:[.1,5],overturnSeconds:[.2,10],overturnDegrees:[90,175],replay:[0,1],scoreMax:[1,10000]}
    const [lo,hi]=ranges[k]??[0,1000000]
    if(!Number.isFinite(v)||v<lo||v>hi||k==='id')return d
    return ['clearBonus','perGroup','seed','seedStep','route','waves','unlock','sprite','price','meters','difficulty','delivery','first','failed','regular','specialCoins','scoreMax'].includes(k)?Math.round(v):v
  }
  const cfg=safe(raw,base) as Config

  for(const [i,g] of cfg.terrain.gates.entries()){
    const b=base.terrain.gates[i]
    // Migrate only the unmodified 6.6 pass. Preserve custom terrain overrides.
    const legacy=raw?.terrain?.gates?.[i]
    const stock=legacy?.route===20&&legacy.passDrag===undefined&&legacy.angle===45&&
      legacy.length===78&&legacy.smooth===6&&legacy.roughness===2.5&&legacy.frequency===1.4&&legacy.friction===1.24
    if(stock||g.route!==b.route||g.length<55||g.length+cfg.terrain.approach+cfg.terrain.runout>cfg.levels[Math.floor((g.route-1)/5)].stages[(g.route-1)%5].meters)
      cfg.terrain.gates[i]={...b}
  }
  cfg.economy.initial=Math.floor(cfg.economy.initial)
  if(cfg.fuel.initial<=0)cfg.fuel.initial=base.fuel.initial
  Object.assign(cfg.vehicles[0],{price:0,unlock:0,available:true})
  return cfg
}
export async function loadConfig(){
  let raw
  try{raw=await (await fetch('./config.json',{cache:'no-store'})).json()}catch{console.warn('Memakai konfigurasi bawaan')}
  return normalize(raw,defaults)
}
