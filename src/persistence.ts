import type {Config} from './config.ts'
import {decode,fresh} from './player.ts'

export interface StorageAdapter {
  read():string|null
  write(value:string):void
  preserve?(original:string):boolean
}
export function localSave(key='cw.coffee-rush.v1'):StorageAdapter{
  return {
    read:()=>localStorage.getItem(key),
    write:value=>localStorage.setItem(key,value),
    preserve(original){
      const backup=key+'.recovery'
      const previous=localStorage.getItem(backup)
      if(previous===null)localStorage.setItem(backup,original)
      return previous===null||previous===original
    }
  }
}

export function openSave(c:Config,store:StorageAdapter,warn:(message:string)=>void){
  const unavailable='Penyimpanan lokal tidak tersedia. Progres hanya untuk sesi ini.'
  function readOnly(message:string){
    warn(message)
    return {player:fresh(c),checkpoint:()=>false}
  }
  let previous:string|null
  try{previous=store.read()}catch{return readOnly(unavailable)}
  const {player,status}=decode(c,previous)
  if(status==='invalid'||status==='unsupported')
    return readOnly('Save rusak atau versi tidak didukung. Data asli dipertahankan. Progres hanya untuk sesi ini.')

  let backup=status==='repaired'
  if(backup)warn('Sebagian data save dipulihkan. Data asli akan dicadangkan sebelum menyimpan.')
  let stale=false
  function checkpoint(){
    if(stale)return false
    try{
      // Best-effort stale-tab detection. localStorage has no compare-and-swap.
      if(store.read()!==previous){
        stale=true
        warn('Save berubah di tab lain. Muat ulang untuk melanjutkan dari save terbaru.')
        return false
      }
      if(backup&&previous!==null){
        if(!store.preserve?.(previous)){
          warn('Cadangan lama dipertahankan. Progres hanya untuk sesi ini.')
          return false
        }
        backup=false
      }
      const lastPlayed=Date.now()
      const next=JSON.stringify({...player,lastPlayed})
      store.write(next)
      previous=next
      player.lastPlayed=lastPlayed
      warn('')
      return true
    }catch{
      warn(unavailable)
      return false
    }
  }
  if(status==='new')checkpoint()
  return {player,checkpoint}
}
