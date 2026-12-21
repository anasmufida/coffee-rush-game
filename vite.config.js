import {productionAssets} from './tools/production-assets.mjs'

export default {
  base:'./',
  plugins:[productionAssets(process.env.COFFEE_ASSETS)],
  build:{assetsDir:'scripts',copyPublicDir:false}
}
