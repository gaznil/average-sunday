/** Sounds made in code, where no honest recording exists: wind, tyres, rain on the helmet, taps, notes, bumps. */
export type Made=ReturnType<typeof makeSounds>

export function makeSounds(ctx:BaseAudioContext){
  // Its own seed: the same sounds in every run.
  let seed=1234
  const noise=()=>(seed=(seed*48271)%2147483647)/2147483647*2-1
  const rate=ctx.sampleRate
  function make(seconds:number,write:(data:Float32Array)=>void){
    const buffer=ctx.createBuffer(1,Math.round(seconds*rate),rate)
    write(buffer.getChannelData(0))
    return buffer
  }
  /** A sum of short dying tones; `notes` are [start, frequency, length, level]. */
  const tones=(seconds:number,notes:number[][])=>make(seconds,data=>{
    for(const [start,frequency,length,level] of notes){
      const from=Math.round(start*rate)
      for(let i=0;from+i<data.length&&i<length*rate*4;i++){
        const t=i/rate
        data[from+i]+=Math.sin(2*Math.PI*frequency*t)*Math.min(1,t/.006)*Math.exp(-t/length)*level
      }
    }
  })
  /** A dull knock of the suspension, and loose plastic after it. */
  const bump=(frequency:number)=>make(.35,data=>{
    let low=0,phase=0
    for(let i=0;i<data.length;i++){
      const t=i/rate
      phase+=2*Math.PI*frequency*(1-t)/rate
      low+=(noise()-low)*.18
      data[i]=Math.sin(phase)*Math.exp(-t/.06)*.6+low*Math.exp(-t/.035)*.7+(t>.05?low*Math.exp(-(t-.05)/.05)*.25:0)
    }
  })
  return {
    /** White noise, to be filtered into wind or tyre hiss. Its ends are noise too, so it loops unheard. */
    noise:make(5.3,data=>{for(let i=0;i<data.length;i++) data[i]=noise()*.5}),
    /** Single drops knocking on the shell round your ears. */
    helmetRain:make(7.7,data=>{
      for(let n=0;n<7.7*38;n++){
        const from=Math.floor((noise()+1)/2*(data.length-rate*.03)),f=700+(noise()+1)*800,level=.08+((noise()+1)/2)**3*.5
        for(let i=0;i<rate*.025;i++) data[from+i]+=(Math.sin(2*Math.PI*f*i/rate)*.6+noise()*.4)*Math.exp(-i/(rate*.004))*level*Math.min(1,i/16)
      }
    }),
    tap:[tones(.08,[[0,1500,.008,.3],[0,610,.012,.25]]),tones(.08,[[0,1700,.008,.3],[0,690,.012,.25]])],
    join:tones(.6,[[0,587,.09,.25],[.13,880,.12,.2]]),
    leave:tones(.6,[[0,784,.09,.22],[.13,523,.12,.2]]),
    bump:[bump(72),bump(84),bump(63)],
    /** The street throwing sound back: the walls of the shops, then a short tail. */
    street:(()=>{
      const ir=ctx.createBuffer(2,Math.round(.45*rate),rate)
      for(let c=0;c<2;c++){
        const data=ir.getChannelData(c)
        for(let i=Math.round(.012*rate);i<data.length;i++) data[i]=noise()*Math.exp(-i/(rate*.09))*.35
        for(const [at,level] of c?[[.034,.7],[.071,.45]]:[[.027,.8],[.058,.5]]) data[Math.round(at*rate)]+=level
      }
      return ir
    })(),
  }
}
