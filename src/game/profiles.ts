// Shared recovery values. Segment dimensions are horizontal metres and degrees.
const segment=(length:number,minAngle:number,maxAngle:number,waves:number,roughness:number,
  curvature:number,smooth:number,elevation=0,direction=1,friction=1.25)=>({
  length,minAngle,maxAngle,waves,roughness,curvature,smooth,elevation,direction,friction
})
export const terrainDefaults={
  seed:51001,seedStep:97,approach:12,runout:14,surface:1.25,
  lengthVariation:.22,stageStep:.035,noiseRate:1.36,noiseRatio:2.1,
  mudDrag:.04,warningAngle:14,warningLead:5,
  stall:{stallAngle:23,stallSeconds:3,stepGain:.35,slipSpeed:3},
  segments:{
    climb:segment(16,0,45,0,0,1,8,1),
    mud:segment(24,-6,15,1,1.8,1,4,.5,1,.48),
    rock:segment(25,-14,17,4,4,1,3,0,1,1.13),
    chute:segment(28,-33,0,0,0,1,6,-1),
    basin:segment(38,-29,27,1,.3,1,5,0,-1),
    launch:segment(35,-12,21,1,0,1,6),
    ridge:segment(31,0,46,1,0,1,7),
    flat:segment(10,0,0,0,0,1,2),
    gentleUp:segment(26,0,14,0,0,1,6,1),
    gentleDown:segment(26,-13,0,0,0,1,6,-1),
    rolling:segment(47,-19,20,2,.3,1,5),
    longUp:segment(43,0,26,0,.45,1,8,1),
    steepUp:segment(31,0,35,0,.8,1,6,1),
    steepDown:segment(37,-32,0,0,.5,1,7,-1),
    bumps:segment(20,-9,9,4,0,1,3),
    rough:segment(26,-12,14,3,3,.95,3,0,1,1.13),
    uneven:segment(39,-20,23,2,3,1.45,4),
    crest:segment(34,-27,30,1,.35,.85,4),
    valley:segment(36,-26,25,1,.3,1,6,0,-1),
    offroad:segment(42,-12,23,2,4,1.1,5,.35,1,1.04)
  },
  levels:[
    {scale:.62,pool:'gentleUp gentleDown rolling flat'},
    {scale:.72,pool:'gentleUp gentleDown rolling bumps crest'},
    {scale:.80,pool:'rolling valley longUp crest bumps'},
    {scale:.8,pool:'longUp steepDown rough crest valley'},
    {scale:.84,pool:'uneven steepUp rolling valley steepDown'},
    {scale:.88,pool:'steepUp rough offroad valley steepDown crest'},
    {scale:.93,pool:'steepDown bumps offroad uneven steepUp crest'},
    {scale:1,pool:'offroad valley uneven steepUp crest rough steepDown'}
  ],
  gates:[
    {route:10,passDrag:.2,angle:41.3,length:74,smooth:6,roughness:0,frequency:1,friction:1.25},
    {route:20,passDrag:0,angle:47,length:78,smooth:6,roughness:2,frequency:1.4,friction:1.12},
    {route:30,passDrag:.4,angle:47.8,length:78,smooth:6,roughness:1.7,frequency:1.15,friction:1.26}
  ]
}
