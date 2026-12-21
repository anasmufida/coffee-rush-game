// Authored ascents in the seeded part of the route. Units match terrainDefaults.
// 'after' counts seeded features after the opening section. Each crest has a run-out.
function ascent(after:number,length:number,angle:number,friction:number,drag:number,ripple:number){
  return {after,length,angle,friction,drag,ripple}
}
export const ascents:Partial<Record<number,ReturnType<typeof ascent>>>={
  12:ascent(0,34,30,1,.43,1),
  13:ascent(0,42,36,1.1,.36,1.5),
  14:ascent(1,36,32,1,.42,1),
  16:ascent(0,38,34,1.1,.39,1),
  19:ascent(1,40,37,1.15,.36,1.8),
  21:ascent(0,25,33,.42,0,1),
  23:ascent(0,26,35,.38,0,1.5),
  24:ascent(1,25,36,.42,0,1),
  26:ascent(1,26,37,.46,0,1.5),
  27:ascent(0,30,39,.54,0,1.5),
  28:ascent(0,24,35,.42,0,1),
  29:ascent(0,27,38,.5,0,1.5),
  31:ascent(0,36,36,1.1,.49,1.5),
  32:ascent(1,43,40,1.15,.60,1.5),
  34:ascent(1,41,37,1.12,.6,1),
  35:ascent(0,44,39,1.18,.57,2),
  36:ascent(1,42,35,1.16,.62,1),
  37:ascent(0,45,42,1.15,.55,1.5),
  38:ascent(1,38,38,1.15,.56,1.5),
  40:ascent(0,42,40,1.2,.58,1.5)
}
