/** Offers also appear while a shop owns input and hides the thumb controls. */
export function phoneUI(){
  const pointer=matchMedia('(pointer:coarse)')
  const sync=()=>document.documentElement.classList.toggle('finger',pointer.matches||navigator.maxTouchPoints>0||new URLSearchParams(location.search).get('touch')==='1')
  pointer.addEventListener('change',sync)
  sync()
  const style=document.createElement('style')
  style.textContent=`
  html.finger,html.finger body{height:100svh;height:100dvh}
  .finger :is(kbd,#keys,#settings dl,#social button b,#aboard b,#map-expand){display:none!important}
  .finger :is(#use:not(.far),#aboard,#social button,#carol-prompt,#hotel-prompt,#hotel-act,#hotel-leave,#hotel-close,#milma-ui button){
    min-height:44px;min-width:44px;touch-action:manipulation}
  .finger #use:not(.far){padding:0 18px}
  .finger #settings .sheet{max-height:calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 24px)}
  `
  document.head.append(style)
}
