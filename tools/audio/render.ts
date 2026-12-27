/** Runs in the browser for check.mjs: renders the soundscape offline and measures it. */
import {createEngine,FILES,load,type Vehicle} from '../../src/audio/engine'

const RATE=32000,SECONDS=20,STEP=.05

async function scene(rain:boolean){
  const ctx=new OfflineAudioContext(2,RATE*SECONDS,RATE)
  const buffers=await load(ctx)
  // A fixed seed, so that every run renders the same.
  let seed=7
  const random=()=>(seed=(seed*48271)%2147483647)/2147483647
  const vehicles=new Set<Vehicle>(
    Array.from({length:6},(_,i)=>({kind:(['auto','car','bus','scooter'] as const)[i%4],x:0,y:0,z:0,speed:6,fresh:false,age:1})))
  const engine=createEngine(ctx,buffers,{rain,time:'evening'},vehicles,random)
  // A walk past the tea stall, running at the end; vehicles circle from second 10.
  function update(t:number){
    let i=0
    for(const v of vehicles){
      const a=t*.35+i++
      if(t>10){v.x=17.4*Math.sin(a);v.z=-17.4*Math.cos(a);v.fresh=true}
    }
    const x=-8+t*.8
    engine.update(STEP,{moved:(t>15?2.65:1.55)*STEP,ground:(['asphalt','footpath','soil','grass'] as const)[Math.floor(t/5)%4],
      ear:{x,y:1.6,z:30},forward:{x:0,y:0,z:1},up:{x:0,y:1,z:0}})
  }
  update(0)
  for(let k=1;k*STEP<SECONDS;k++) void ctx.suspend(k*STEP).then(()=>{update(k*STEP);void ctx.resume()})
  const out=await ctx.startRendering()
  let peak=0
  const seconds=new Array<number>(SECONDS).fill(0)
  for(let c=0;c<2;c++){
    const d=out.getChannelData(c)
    for(let i=0;i<d.length;i++){
      peak=Math.max(peak,Math.abs(d[i]))
      seconds[Math.floor(i/RATE)]+=d[i]*d[i]/RATE/2
    }
  }
  const db=seconds.map(s=>10*Math.log10(s||1e-12))
  return {peak,quietest:Math.min(...db),loudest:Math.max(...db),loaded:buffers.size}
}

/** Plays each bed through its loop point and compares the joint with the rest of the recording. */
async function joints(){
  const probe=new OfflineAudioContext(1,1,RATE)
  const buffers=await load(probe)
  const beds=['rain','tin','leaves','drips','traffic','insects','frogs','murmur','auto-idle'].filter(n=>buffers.has(n))
  return Promise.all(beds.map(async name=>{
    const buffer=buffers.get(name)!,ctx=new OfflineAudioContext(1,buffer.length+RATE,RATE)
    const source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true;source.connect(ctx.destination);source.start()
    const d=(await ctx.startRendering()).getChannelData(0)
    const jumps=new Float32Array(buffer.length-1)
    for(let i=1;i<buffer.length;i++) jumps[i-1]=Math.abs(d[i]-d[i-1])
    jumps.sort()
    const usual=jumps[Math.floor(jumps.length*.999)]
    let joint=0
    for(let i=buffer.length-32;i<buffer.length+32;i++) joint=Math.max(joint,Math.abs(d[i]-d[i-1]))
    return {name,ratio:joint/usual}
  }))
}

Object.assign(window,{check:async()=>({files:FILES,evening:await scene(false),rain:await scene(true),joints:await joints()})})

/** The game's own slot, for the button and key test. */
async function controls(){
  const {createAudio,moving}=await import('../../src/audio/index')
  const camera={matrixWorld:{elements:[1,0,0,0,0,1,0,0,0,0,1,0,0,1.6,30,1]}}
  const audio=createAudio(camera as never,{time:'evening',rain:false,cam:null})
  const auto=moving('auto'),position={x:0,y:0,z:17} as never
  setInterval(()=>{auto(position,5);audio.update(.05,{position,moved:.08,ground:'asphalt'})},50)
}
Object.assign(window,{controls})
