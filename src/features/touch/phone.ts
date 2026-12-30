/** Offers also appear while a shop owns input and hides the thumb controls. */
export function phoneUI(){
  const pointer=matchMedia('(pointer:coarse)')
  const sync=()=>document.documentElement.classList.toggle('finger',pointer.matches||navigator.maxTouchPoints>0||new URLSearchParams(location.search).get('touch')==='1')
  pointer.addEventListener('change',sync)
  sync()
  const style=document.createElement('style')
  style.textContent=`
  html.finger,html.finger body{height:100dvh;min-height:100svh;overflow:hidden;margin:0;padding:0}
  html.finger canvas{width:100%;height:100%}
  .finger :is(kbd,#keys,#settings dl,#map-expand){display:none!important}
  .finger :is(#hotel-act,#hotel-leave,#hotel-close,#milma-ui button){
    min-height:44px;min-width:44px;touch-action:manipulation}
  .finger #settings .sheet{max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)}
  `
  document.head.append(style)
}
