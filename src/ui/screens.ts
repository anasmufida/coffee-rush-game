import {coin,num,lv,hud} from './hud'
import {pendingUpgrade,recoveryGap,unlocked,type Player} from '../player'
import type {Config,Vehicle} from '../config'
import type {Run} from '../game/run'
export type Screen='splash'|'home'|'garage'|'drive'|'pause'|'settings'|'restart'|'exit'|'success'|'failed'|'buy'|'short'|'bought'
export const button=(act:string,label:string,cls='')=>`<button class="${cls}" data-act="${act}">${label}</button>`
const back=button('back','←','square back')
const cash=(balance:number)=>`<span class="wallet chip">${coin}${num(balance)}</span>`
const car=(v:Vehicle)=>`<canvas class="car" width="887" height="439" data-car="${v.sprite}" aria-label="${v.name}"></canvas>`
const modal=(content:string,cls='')=>`<div class="veil"><section role="dialog" class="panel ${cls}">${content}</section></div>`
const tag=(level:number)=>`<small>LV ${lv(level)}</small>`
function home(c:Config,p:Player,v:Vehicle,loading:boolean){
  const count=p.completed.length,pct=Math.round(count*2.5)
  return `<div class="scene home"><div class="art"><img class="logo" src="./assets/${c.assets.logo}" alt="CW Coffee">${car(v)}</div>
  ${loading?'<div class="loader chip">MEMUAT <progress max="100" value="0"></progress><span>0%</span></div>':
  cash(p.balance)+'<button class="square settings" data-act="settings" aria-label="Pengaturan"><i class="settingsIcon"></i></button>'+
  `<div class="overall chip"><div>${v.name}<small>DIPILIH</small></div><div>LEVEL ${lv(Math.min(39,count))}<b>${pct}%</b><progress value="${count}" max="40"></progress></div></div>`+
  button('garage','GARASI','garageBtn')+button('play',count===40?'MAIN LAGI ››':'LANJUTKAN ››','gold play')}</div>`
}
function garage(c:Config,p:Player,i:number){
  const v=c.vehicles[i],owned=p.owned.includes(v.id),active=p.selected===v.id,locked=!owned&&!unlocked(p,v),low=p.balance<v.price&&!owned
  const vals=[Math.round(v.speed*3.6),v.power,Math.round(v.stability*100),v.fuel,Math.round(100*v.efficiency/c.vehicles[0].efficiency)]
  const rows=['Maks. km/j','Tenaga','Stabilitas','Tangki','Efisiensi'].map((s,j)=>`<div class="stat">${s}<progress max="${[90,120,100,65,140][j]}" value="${vals[j]}"></progress><strong>${vals[j]}</strong></div>`).join('')
  const action=active?'✓ DIPILIH':owned?'PILIH':locked?'TERKUNCI':low?'KURANG '+num(v.price-p.balance)+' KOIN':'BELI • '+num(v.price)+' KOIN'
  return `<div class="scene shop"><div class="art">${car(v)}
    ${button('prev','‹','square prev')}${button('next','›','square next')}
    <div class="dots chip">${c.vehicles.map((_,j)=>'<i class="'+(j===i?'on':'')+'"></i>').join('')}</div></div>
    ${back}<div class="chip title">GARASI</div>${cash(p.balance)}
    <section class="stats"><header><b>0${i+1}　/　04</b>${owned?'DIMILIKI':locked?'TERKUNCI':low?'KOIN KURANG':'TERSEDIA'}</header>
    <h2>${v.name}</h2>${rows}
    <button data-act="choose" class="${locked||active?'':low?'danger':'gold'}" ${locked||active?'disabled':''}>${action}</button>
    <footer>${owned?'Siap mengantar':locked?'Selesaikan '+v.unlock+' rute • '+num(v.price)+' koin':'Saldo '+num(p.balance)+' koin'}</footer></section></div>`
}
function buy(p:Player,v:Vehicle,s:Screen,recover:boolean){
  const ok=s==='bought',low=s==='short',balance=p.balance+(ok?v.price:0)
  return '<div class="scene shop"><div class="art"></div></div>'+modal(`<div><h2>${v.name}</h2>${car(v)}<small>${ok?'MILIKMU':low?'KOIN KURANG':'BELI KENDARAAN'}</small></div>
  <div><h2>${ok?'Pembelian berhasil!':low?'Koin belum cukup':'Beli '+v.name+'?'}</h2>
  <p>Harga <strong>${coin}　${num(v.price)}</strong></p><p>Saldo ${ok?'awal':'saat ini'} <strong>${num(balance)}</strong></p><hr>
  <p>${low?'Kekurangan':'Saldo akhir'} <strong>${num(Math.abs(balance-v.price))}</strong></p>
  <div class="actions">${ok||low?button('cancel',ok?'KE GARASI ››':'KEMBALI',ok?'gold':'')+(low&&recover?button('recover','CARI KOIN','gold'):''):button('cancel','BATAL')+button('confirm','BELI','gold')}</div></div>`,'buy')
}
function result(r:Run,won:boolean,gap:number,upgrade:boolean){
  const hill=r.state.result==='stall'||r.state.result==='slip'
  const reason=hill?(r.state.result==='slip'?'Roda selip · coba mobil lebih kuat':'Tenaga kurang · cek garasi'):
    r.state.result==='empty'?'Bensin habis':'Kendaraan terbalik'
  const next=upgrade?(gap?button('recover',r.recovery?'CARI KOIN LAGI':'CARI KOIN','gold'):button('garage','KE GARASI','gold')):null
  const s=r.state,t=Math.ceil(s.time),done=won&&r.index===39
  const metric=(a:string,b:string)=>`<div>${a}<strong>${b}</strong></div>`
  return `<div class="result ${won?'win':''}">${won?'<div class="spark">✦　 ✧　 ✦　✧　 ★</div>':''}
    <span class="chip award">${won?coin+' +'+num(s.earned):s.result==='empty'?'BBM 0%':hill?'TANJAKAN':'TERBALIK'}</span>
    <div class="panel"><b class="seal">${won?'✓':'!'}</b>${tag(r.index)}
    <h2>${done?'Semua rute tuntas!':won?'Kopi terkirim!':'Gagal mengantar'}</h2>
    <strong>${!won?reason:s.levelBonus?'Bonus level +'+num(s.levelBonus)+' koin':upgrade?(gap?'Kurang '+num(gap)+' koin untuk mobil baru':'Mobil baru tersedia di garasi'):'Pesanan tiba di tujuan.'}</strong>
    ${won?'<div class="chip score">SKOR <b>'+num(s.score)+'</b></div>':''}
    <div class="metrics">${won?'':metric('JARAK',Math.floor(s.distance)+' m')}${metric('KOIN','+'+num(s.earned))}
    ${won?metric('WAKTU',String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'))+metric('SISA BBM',Math.ceil(100*s.fuel/r.v.tank)+'%'):''}</div>
    ${won?next??button(done?'home':'continue',done?'BERANDA':'CONTINUE ››','gold'):button('retry','COBA LAGI','gold')+'<div class="actions">'+button('garage','GARASI')+(gap?button('recover','CARI KOIN'):button('home','BERANDA'))+'</div>'}</div></div>`
}
export function screen(s:Screen,c:Config,p:Player,i:number,r:Run|null,fromPause:boolean){
  const v=c.vehicles.find(v=>v.id===p.selected)!
  if(s==='home'||s==='splash')return home(c,p,v,s==='splash')
  if(s==='garage')return garage(c,p,i)
  if(s==='buy'||s==='short'||s==='bought')return buy(p,c.vehicles[i],s,pendingUpgrade(p,c)===c.vehicles[i])
  if(s==='success'||s==='failed')return result(r!,s==='success',recoveryGap(p,c),!!pendingUpgrade(p,c))
  const base=s==='settings'&&!fromPause?home(c,p,v,false):hud(r!)
  if(s==='drive')return base
  const toggle=(k:'music'|'sound')=>button(k,p[k]?'ON':'OFF','toggle '+(p[k]?'on':''))
  let dialog=''
  if(s==='settings')dialog=modal(`<h2>Pengaturan</h2>${back}<hr><p>Musik ${toggle('music')}</p><p>Efek suara ${toggle('sound')}</p><hr><p>${c.title} <b>v0.1.0</b></p>Game pengantaran kopi CW Coffee`,'options')
  else if(s==='pause')dialog=modal(`<header><b>Ⅱ</b> Jeda ${tag(r!.index)}</header>${button('resume','LANJUT MAIN ››','gold')+button('restart','ULANG')+button('settings','PENGATURAN')+button('exit','KELUAR KE BERANDA')}`,'menu')
  else dialog=modal(`${tag(r!.index)}<h2>${s==='exit'?'Kembali ke beranda?':'Mulai ulang?'}</h2>Progres percobaan ini akan hilang.<p>Kendaraan dan saldo tetap tersimpan.</p><div class="actions">${button('pause','BATAL')+button(s==='exit'?'home':'retry',s==='exit'?'KELUAR':'ULANG',s==='exit'?'danger':'gold')}</div>`,'confirm')
  return '<div inert>'+base+'</div>'+dialog
}
