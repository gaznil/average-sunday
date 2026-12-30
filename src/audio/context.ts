// The one sound output of the page (docs/BLUEPRINT.md, D18). An iPhone lets a page sound only from inside a touch that ends
// (`pointerdown` does not count there) and stops it again after a call or in the background. So the output is opened at the
// very first touch, long before the street is loaded, and every later touch wakes it if it fell silent.
let context:AudioContext|null=null

/** The output, made if need be. Only call this for something the player just asked for. */
export function output():AudioContext{
  context??=new AudioContext()
  if(context.state!=='running'&&!document.hidden) void context.resume().catch(()=>{/* The next touch tries again. */})
  return context
}
/** The output once somebody has touched the page, otherwise null. */
export const opened=()=>context

function wake(){
  const ctx=output()
  if(ctx.state==='running') return
  // Older iPhones only believe a sound that was really started.
  const silence=ctx.createBufferSource()
  silence.buffer=ctx.createBuffer(1,1,22050)
  silence.connect(ctx.destination);silence.start()
}
// The offline checks load this file without a browser.
if(typeof window!=='undefined'){
  for(const type of ['pointerdown','pointerup','touchend','click','keydown']) window.addEventListener(type,wake,true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden) context?.suspend().catch(()=>{/* A call had stopped it already. */});else if(context) output()})
}
