export function controls(root:HTMLElement,driving:()=>boolean,pause:()=>void){
  const held=new Map<string,string>()
  const keys:Record<string,string>={ArrowRight:'gas',KeyD:'gas',ArrowLeft:'brake',KeyA:'brake'}
  function down(action:string){return [...held.values()].includes(action)}
  function update(){
    for(const k of ['gas','brake'])root.querySelector('#'+k)?.classList.toggle('down',down(k))
  }
  function release(){held.clear();update()}
  root.addEventListener('pointerdown',e=>{
    const btn=(e.target as Element).closest('button.pedal')
    if(!btn||!driving()||e.button!==0)return
    e.preventDefault();btn.setPointerCapture(e.pointerId)
    held.set(String(e.pointerId),btn.id);update()
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    root.addEventListener(event,e=>{held.delete(String((e as PointerEvent).pointerId));update()})
  }
  root.oncontextmenu=e=>e.preventDefault()
  window.addEventListener('keydown',e=>{
    if(!driving()||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='Escape'){pause();return}
    if(keys[e.code]){e.preventDefault();if(!e.repeat){held.set(e.code,keys[e.code]);update()}}
  })
  window.addEventListener('keyup',e=>{held.delete(e.code);update()})
  return {down,release}
}
