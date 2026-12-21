import {collectibleDefaults} from './game/collectibles.ts'
import {driving} from './game/driving.ts'
import {terrainDefaults} from './game/profiles.ts'
// Recovery profile for missing/corrupt config, independent of the served JSON.
const roster=['van','pickup','hilux','raptor']
// Validated fractions of horizontal route length, indexed by route.
const stops=[
  [0.244,0.419,0.658,0.846],
  [0.228,0.395,0.607,0.812],
  [0.244,0.39,0.603,0.811],
  [0.228,0.385,0.599,0.809],
  [0.216,0.379,0.595,0.808],
  [0.228,0.459,0.658,0.846],
  [0.216,0.431,0.65,0.842],
  [0.228,0.455,0.634,0.846],
  [0.228,0.451,0.65,0.834],
  [0.228,0.427,0.634,0.846],
  [0.228,0.423,0.65,0.834],
  [0.212,0.443,0.65,0.85],
  [0.192,0.443,0.646,0.846],
  [0.22,0.443,0.65,0.842],
  [0.228,0.439,0.634,0.846],
  [0.228,0.443,0.666,0.822],
  [0.232,0.443,0.622,0.846],
  [0.236,0.443,0.646,0.846],
  [0.228,0.443,0.646,0.85],
  [0.228,0.36,0.57,0.77],
  [0.228,0.443,0.654,0.87],
  [0.228,0.443,0.646,0.854],
  [0.212,0.439,0.65,0.866],
  [0.196,0.459,0.638,0.862],
  [0.22,0.415,0.626,0.838],
  [0.224,0.455,0.654,0.846],
  [0.228,0.443,0.666,0.846],
  [0.228,0.451,0.658,0.846],
  [0.228,0.475,0.662,0.85],
  [0.228,0.443,0.666,0.846],
  [0.228,0.427,0.614,0.824],
  [0.212,0.463,0.65,0.796],
  [0.216,0.443,0.642,0.808],
  [0.22,0.423,0.658,0.82],
  [0.228,0.443,0.63,0.772],
  [0.232,0.447,0.634,0.812],
  [0.208,0.443,0.638,0.8],
  [0.224,0.447,0.654,0.808],
  [0.248,0.439,0.658,0.808],
  [0.232,0.427,0.65,0.816],
]
// Short authored sections. Empty entries retain the seeded course, including all passes.
const approachLengths:Record<number,number>={24:20,27:8,28:12,29:32,32:20,40:24}
// Scale only the seeded tail, preserving authored obstacles and passes.
const tailScales:Record<number,number>={
  16:.95,18:.95,19:.95,21:.95,22:.95,24:.70,28:.70,30:.90,32:.70,35:.70,39:.95
}
const sections=[
  '', '', '', '', '',
  '', 'climb', '', 'ridge flat', '',
  'mud', 'mud rolling', 'climb mud', 'mud basin', 'mud ridge',
  'chute', 'chute flat', 'chute rolling', 'ridge chute', '',
  'rock', 'rock steepUp', 'rock ridge', 'chute rock', 'rock basin ridge',
  'basin launch', 'launch', 'launch rolling', 'basin launch rock', '',
  'mud steepUp', 'chute rock', 'basin launch mud', 'rock ridge', 'rock launch basin',
  'mud basin launch', 'rock ridge chute', 'chute mud launch', 'basin launch rough', 'mud rock ridge basin launch'
]
export const defaults={
  terrain:terrainDefaults,collectibles:collectibleDefaults,
  title:'Coffee Rush',theme:{primary:'#121212',secondary:'#D9A21C'},
  assets:{home:'home.png',garage:'shop.png',logo:'cw.svg',fleet:'cars.png'},
  economy:{initial:0,regular:1,special:25,first:70,failed:0,replay:.25,delivery:15,recoveryShare:.20},
  scoreMax:10000,fuel:{initial:2,pickup:1.1,idle:.004,idleRPM:850,rolling:.84},
  gameplay:{driving,overturnSeconds:.85,overturnDegrees:117,drag:1},
  vehicles:roster.map((id,i)=>({
    id,name:['Blind Van','Pickup','Hilux','Ranger Raptor'][i],price:[0,850,1550,2150][i],
    power:[48,61,83,108][i],speed:[15,17,19,22][i],mass:[1250,1190,1580,1790][i],
    hz:[3.2,3.25,2.8,3.15][i],damping:[.72,.83,.95,.95][i],stability:[.65,.7,.8,.9][i],
    response:[.2,.16,.19,.12][i],grip:[1.3,1.32,1.55,1.46][i],braking:[10,10.3,11.4,11.6][i],
    centerX:[-.19,-.08,.025,.035][i],centerY:[.24,.14,.07,.12][i],
    liftScale:[1,.9,.74,.60][i],diveScale:[1,.93,.85,.76][i],spinDrag:[1,1.08,1.2,1.4][i],
    rearDrive:[.8,.71,.64,.73][i],
    fuel:[42,46,52,60][i],radius:[.32,.35,.38,.42][i],wheelbase:[2.5,2.7,3,3.2][i],
    clearance:[.19,.23,.27,.31][i],available:true,torque:[2480,2995,4913,6898][i],
    startScale:[1,1.175,1.35,1.6][i],idleScale:[1,1.1,1.25,1.4][i],
    throttleCost:[.10,.11,.12,.135][i],rpmCost:[.05,.055,.06,.06][i],
    loadCost:[.15,.18,.18,.2][i],driveRate:[.014,.015,.016,.017][i],
    rpm:8000,efficiency:[10,9.7,9.4,9.25][i],tank:[2.8,3.1,3.5,4][i],unlock:[0,9,19,29][i],sprite:i
  })),
  levels:Array.from({length:8},(_,i)=>({id:i+1,clearBonus:[60,90,120,150,180,200,220,300][i],stages:Array.from({length:5},(_,j)=>({
    tailScale:tailScales[i*5+j+1]??1,
    leadIn:approachLengths[i*5+j+1]??(14+(i*5+j)%4*4),section:sections[i*5+j].trim(),difficulty:j+1,meters:230+i*10+j*5,km:50+i*.7+j*.4,slope:14+i*1.4+j*1.1,
    environment:['morning','daylight','sunset','night'][(i*5+j)%4],
    refillLiters:i*5+j+1===20?1.22:i===7?1:i===6?1.05:0,fuelAt:stops[i*5+j],coins:[.05,.12,.19,.3,.38,.51,.59,.74,.81,.92],special:.55
  }))}))
}
