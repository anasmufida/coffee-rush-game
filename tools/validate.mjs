import Ajv from 'ajv/dist/2020.js'
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const validate=new Ajv({strict:false}).compile(read('contracts/game-manifest.schema.json'))
const game=read('public/game.json'),cfg=read('public/config.json')
assert(validate(game),JSON.stringify(validate.errors))
for(const field of game.editable)assert.notEqual(field.path.split('.').reduce((o,k)=>o[k],cfg),undefined)
assert.equal(cfg.scoreMax,game.score.max)
assert.equal(cfg.levels.length,8)
for(const l of cfg.levels){
  assert.equal(l.stages.length,5)
  for(const r of l.stages){
    const points=[...r.coins,r.special,...r.fuelAt]
    assert(points.every(n=>n>0&&n<1))
    assert.equal(new Set(points).size,points.length)
  }
}
for(const path of Object.values(cfg.assets))assert(existsSync('public/assets/'+path))
console.log('PASS game.json snapshot, assets, 8 × 5')
