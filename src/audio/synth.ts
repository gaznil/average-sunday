/** Sounds made in code, where no honest recording exists: wind, tyres, rain on the helmet, taps, notes, bumps, morning & bird cues. */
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
  /** Asian Koel morning whistle: two-syllable rising flute call (ku-oo!), strictly warm mid frequencies. */
  const koel=(baseHz:number)=>make(1.05,data=>{
    let p1=0,p2=0
    for(let i=0;i<data.length;i++){
      const t=i/rate
      // Short first syllable (0.02..0.24 s), pause, longer rising second syllable (0.32..0.92 s).
      let env=0,hz=baseHz
      if(t>=.02&&t<.25){
        const u=(t-.02)/.23
        env=Math.sin(Math.PI*u)**1.3*.72
        hz=baseHz*(.96+.06*u)
      }else if(t>=.32&&t<.94){
        const u=(t-.32)/.62
        env=Math.sin(Math.PI*u)**1.15
        hz=baseHz*(1.02+.38*Math.sin(u*Math.PI*.55)+.012*Math.sin(2*Math.PI*6.5*t))
      }
      if(env>0){
        p1+=2*Math.PI*hz/rate
        p2+=2*Math.PI*hz*2/rate
        data[i]=(Math.sin(p1)*.88+Math.sin(p2)*.12)*env*.36
      }
    }
  })
  /** Red-whiskered bulbul / myna morning three-note liquid chirp (1.6 to 2.5 kHz, warm and bright without hiss). */
  const bulbul=(scale:number)=>make(.9,data=>{
    const notes:readonly [number,number,number,number][]=[
      [.02,.18,1720*scale,2240*scale],
      [.24,.20,2380*scale,1960*scale],
      [.48,.28,1840*scale,2480*scale],
    ]
    for(const [start,len,f0,f1] of notes){
      let p=0
      const from=Math.round(start*rate),count=Math.round(len*rate)
      for(let i=0;i<count&&from+i<data.length;i++){
        const u=i/count
        const hz=f0+(f1-f0)*u*u+45*Math.sin(u*Math.PI*3)
        p+=2*Math.PI*hz/rate
        const env=Math.sin(Math.PI*u)**1.1
        data[from+i]+=Math.sin(p)*env*.24
      }
    }
  })
  /** Distant bronze temple bell: true bell partial ratios, warm low-mid resonance, zero high-frequency fizz. */
  const templeBell=()=>make(3.8,data=>{
    // Hum, prime, minor-third tierce, quint, nominal (natural bronze bell modes).
    const modes:readonly [number,number,number][]=[
      [246,.34,1.75],[492,.44,1.35],[586,.26,.95],[738,.18,.68],[984,.12,.45],[1238,.05,.28],
    ]
    for(let i=0;i<data.length;i++){
      const t=i/rate
      const attack=Math.min(1,t/.014)
      let sample=0
      for(const [hz,amp,decay] of modes){
        // Subtle twin-partial beating gives real cast bronze its living shimmer.
        const beat=1+.14*Math.sin(2*Math.PI*1.35*t)
        sample+=Math.sin(2*Math.PI*hz*t)*Math.exp(-t/decay)*amp*beat
      }
      data[i]=sample*attack*.48
    }
  })
  /** Seamless warm distant morning devotional drone (integer cycles over 6 s: zero loop click, strictly 160-660 Hz). */
  const morningDrone=()=>make(6,data=>{
    const total=data.length
    for(let i=0;i<total;i++){
      const u=i/total
      const swell=.72+.28*Math.sin(2*Math.PI*u)
      const sway=.85+.15*Math.sin(4*Math.PI*u+1.1)
      // Fundamental 164 Hz (984 cycles in 6 s), fifth 246 Hz (1476 cycles), octave 328 Hz (1968 cycles).
      const s=Math.sin(2*Math.PI*984*u)*.52+Math.sin(2*Math.PI*1476*u)*.32*sway+Math.sin(2*Math.PI*1968*u)*.16
      data[i]=s*swell*.18
    }
  })
  /** Seamless low-mid tea-shop stove & kettle simmer (rolled off hard above ~650 Hz: warm body, zero radio hiss). */
  const stove=()=>make(5,data=>{
    const n=data.length,fade=Math.round(.4*rate)
    const raw=new Float32Array(n+fade)
    let lp1=0,lp2=0,lp3=0
    for(let i=0;i<raw.length;i++){
      const t=i/rate
      const w=noise()
      // Three-pole warm low-pass (~420 Hz) + gentle flame flutter (~7 Hz and ~13 Hz).
      lp1+=(w-lp1)*.085
      lp2+=(lp1-lp2)*.085
      lp3+=(lp2-lp3)*.12
      const flutter=.82+.18*Math.sin(2*Math.PI*6.8*t+.4*Math.sin(2*Math.PI*1.9*t))
      // Soft kettle low hum at 112 Hz + 224 Hz.
      const kettle=(Math.sin(2*Math.PI*112*t)*.06+Math.sin(2*Math.PI*224*t)*.03)
      raw[i]=(lp3*2.4*flutter+kettle)*.32
    }
    data.set(raw.subarray(0,n))
    for(let i=0;i<fade;i++){
      const a=i/fade*Math.PI/2
      data[i]=raw[i]*Math.sin(a)+raw[n+i]*Math.cos(a)
    }
  })
  /** Tiny wet bird-dropping splat: crisp soft liquid plop + brief damp spatter (0.22 s). */
  const splat=make(.22,data=>{
    let phase=0,lp=0,hp=0,prev=0
    for(let i=0;i<data.length;i++){
      const t=i/rate
      // Liquid drop impact pitch glide (540 -> 175 Hz) in first 35 ms.
      const hz=175+365*Math.exp(-t/.016)
      phase+=2*Math.PI*hz/rate
      const plop=Math.sin(phase)*Math.min(1,t/.0025)*Math.exp(-t/.028)*.62
      // Secondary wet spatter burst band-limited around 650-2100 Hz.
      const w=noise()
      lp+=(w-lp)*.24
      hp=lp-prev*.78;prev=lp
      const burst=hp*Math.exp(-Math.max(0,t-.006)/.036)*(t>.004?1:0)*.85
      // Tiny trailing driplet at 65 ms.
      const drip=t>.062?Math.sin(2*Math.PI*920*(t-.062))*Math.exp(-(t-.062)/.014)*.22:0
      data[i]=Math.max(-.9,Math.min(.9,plop+burst+drip))
    }
  })
  const lazy=<T>(fn:()=>T)=>{let v:T|undefined;return ()=>v??=fn()}
  const getTempleBell=lazy(templeBell),getMorningDrone=lazy(morningDrone),getStove=lazy(stove)
  const getKoel=lazy(()=>[koel(1120),koel(1240)]),getBulbul=lazy(()=>[bulbul(1),bulbul(1.08)])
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
    splat,
    get templeBell(){return getTempleBell()},
    get morningDrone(){return getMorningDrone()},
    get stove(){return getStove()},
    get koel(){return getKoel()},
    get bulbul(){return getBulbul()},
    /** The street throwing sound back: warm damped reflections off damp laterite and plaster (low-passed so no metallic hiss). */
    street:(()=>{
      const ir=ctx.createBuffer(2,Math.round(.45*rate),rate)
      for(let c=0;c<2;c++){
        const data=ir.getChannelData(c)
        let lp=0
        for(let i=Math.round(.012*rate);i<data.length;i++){
          lp+=(noise()-lp)*.26
          data[i]=lp*Math.exp(-i/(rate*.085))*.32
        }
        for(const [at,level] of c?[[.034,.58],[.071,.38]]:[[.027,.66],[.058,.42]]) data[Math.round(at*rate)]+=level
      }
      return ir
    })(),
  }
}
