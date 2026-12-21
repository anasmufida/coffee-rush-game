import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import sharp from 'sharp'
import {optimize} from 'svgo'

const presets = {
  quality: {fleet:95,background:95},
  balanced: {fleet:90,background:85},
  minimum: {fleet:75,background:70,width:1440}
}

// Keep public/ and development URLs intact. Emit only the runtime package.
export function productionAssets(preset='balanced'){
  const settings=presets[preset]
  if(!settings)throw Error('Unknown asset preset: '+preset)
  const names=['cars.png','home.png','shop.png']
  const output=name=>name.replace(/\.png$/,'.webp')
  return {
    name:'coffee-rush-production-assets',
    apply:'build',
    enforce:'pre',
    transform(code,id){
      if(id!==resolve('src/defaults.ts'))return
      // The fallback used when config.json is missing must use the same assets.
      for(const name of names){
        if(!code.includes(name))throw Error('Missing default asset '+name)
        code=code.replaceAll(name,output(name))
      }
      return code
    },
    async generateBundle(){
      const emit=(fileName,source)=>this.emitFile({type:'asset',fileName,source})
      const config=JSON.parse(await readFile('public/config.json','utf8'))
      const game=JSON.parse(await readFile('public/game.json','utf8'))
      for(const [key,name] of Object.entries(config.assets)){
        if(name==='cw.svg')continue
        if(!names.includes(name))throw Error('Unmapped asset '+name)
        config.assets[key]=output(name)
      }
      for(const name of names){
        const image=sharp('public/assets/'+name)
        const fleet=name==='cars.png'
        if(!fleet&&settings.width)image.resize(settings.width)
        const bytes=await image.webp({quality:fleet?settings.fleet:settings.background,
          alphaQuality:100,smartSubsample:true,effort:5}).toBuffer()
        emit('assets/'+output(name),bytes)
      }
      const svg=await readFile('public/assets/cw.svg','utf8')
      emit('assets/cw.svg',optimize(svg,{multipass:true,floatPrecision:5}).data)
      emit('config.json',JSON.stringify(config))
      emit('game.json',JSON.stringify(game))
    }
  }
}
