import type {Vehicle} from '../config.ts'
import {validateVan} from './vehicle.ts'

// Developer-owned calibration, applied exactly once to a private copy per run.
// The editable vehicle array remains in the units of the original config.
export const calibration={
  van:    {response:.12, torque:1.28,rear:.86,lift:1.45,dive:1.32,hz:.95,mud:.85,rock:.56,stop:1.3, band:3,lever:7,mix:0},
  pickup: {response:.095,torque:1.4, rear:.88,lift:1.64,dive:1.44,hz:.90,mud:.77,rock:1.05,stop:1.7,band:8,lever:5,mix:0},
  hilux:  {response:.11, torque:1.24,rear:.77,lift:1.52,dive:1.4, hz:.96,mud:.51,rock:.72,stop:1.65,band:13.5,lever:5,mix:.2},
  raptor: {response:.08, torque:1.36,rear:.86,lift:1.8, dive:1.55,hz:.91,mud:.59,rock:1.17,stop:1.9,band:14.5,lever:3.6,mix:.2}
}
export const balance={onset:50,limit:52,brakeSpeed:14,brakeLimit:21,angleGain:24,rateGain:7,
  rockBlend:3,mudDrag:.11,centerRise:.08,power:1.25,spin:.65,damping:.78,terrainDamping:.89}
export type Options={ground:boolean,terrain:boolean,progressive:boolean,band?:number,lever?:number,mix?:number,terrainDamping?:number}
export const standard:Options={ground:true,terrain:true,progressive:true}

export function prepareVehicle(base:Vehicle,options=standard){
  const p=calibration[base.id as keyof typeof calibration]
  if(!p)throw Error('Profil kendaraan tidak tersedia')
  const v={...base}
  if(options.terrain){
    v.liftScale*=p.lift
    v.diveScale*=p.dive
    v.damping*=options.terrainDamping??balance.terrainDamping
    v.hz*=p.hz
  }
  if(options.ground){
    v.response=p.response
    v.torque*=p.torque
    v.power*=balance.power
    v.rearDrive=p.rear
    v.centerY=Math.min(.38,v.centerY+balance.centerRise)
    v.spinDrag*=balance.spin
    v.damping*=balance.damping
  }
  validateVan(v)
  const band=options.band??p.band,lever=options.lever??p.lever,mix=options.mix??p.mix
  if(!(band>0&&band<=50&&lever>0&&lever<=20&&mix>=0&&mix<=1))throw Error('Parameter keseimbangan tidak valid')
  return {v,p,band,lever,mix,ground:options.ground,terrain:options.terrain,progressive:options.progressive}
}
