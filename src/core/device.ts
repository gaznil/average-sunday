// What this device can hold. iPhone Safari ends a page that takes too much memory, loads it again, and gives up after the
// second time with "A problem repeatedly occurred". It never tells the page, so the page leaves itself a note.
const NOTE='sunday-street',LIGHTER='sunday-light'
const here=typeof window!=='undefined'
const store={get(key:string){try{return localStorage.getItem(key)}catch{return null}},set(key:string,value:string|null){try{value===null?localStorage.removeItem(key):localStorage.setItem(key,value)}catch{/* storage may be blocked */}}}

function find():0|1|2{
  if(!here) return 0
  const asked=new URLSearchParams(location.search).get('light')
  if(asked==='0'||asked==='1'||asked==='2') return Number(asked) as 0|1|2
  // An iPad calls itself a Mac. Fingers and no mouse give it away.
  const phone=matchMedia('(hover:none) and (pointer:coarse)').matches
  let level=Math.max(phone?1:0,Number(store.get(LIGHTER))||0)
  if(store.get(NOTE)){level=Math.min(2,level+1);store.set(LIGHTER,String(level));store.set(NOTE,null);ended=true}
  return Math.min(2,level) as 0|1|2
}
let ended=false
/** 0 everything, 1 a phone, 2 a phone that has already run out of memory once. */
export const light=find()
/** The last visit ended while the street was loading. */
export const lastEnded=ended

/** An iPhone in the browser: Apple lets no page there fill the screen. From the home screen the game has all of it. */
export const cramped=here&&/iPhone/.test(navigator.userAgent)&&!document.fullscreenEnabled&&
  !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches&&!(navigator as Navigator&{standalone?:boolean}).standalone

/** Put down before the street loads, taken away when it stands or when the visitor leaves by himself. */
export const note={
  put(){store.set(NOTE,'1');window.addEventListener('pagehide',note.clear);document.addEventListener('visibilitychange',hidden)},
  clear(){store.set(NOTE,null)},
}
/** A page in the background may be ended at any time: that says nothing about our size. */
function hidden(){if(document.hidden) note.clear()}

/** A painted picture at half the width and height, for phones. The large one is given back at once. */
export function fitted(canvas:HTMLCanvasElement):HTMLCanvasElement{
  if(!light||canvas.width<512) return canvas
  const small=document.createElement('canvas')
  small.width=canvas.width>>1;small.height=canvas.height>>1
  const g=small.getContext('2d')!
  g.imageSmoothingQuality='high'
  g.drawImage(canvas,0,0,small.width,small.height)
  canvas.width=canvas.height=0
  return small
}
