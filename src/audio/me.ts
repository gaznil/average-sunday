/** The scooter you ride: heard close, under you, not placed in the world. */
import type {Made} from './synth'
import type {Vehicle} from './engine'

const TOP=19.5
const clamp=(v:number)=>Math.min(1,Math.max(0,v))

export function createRider(ctx:BaseAudioContext,buffers:Map<string,AudioBuffer>,made:Made,to:AudioNode,
  params:{rain:boolean},random:()=>number){
  const gain=(value:number,into:AudioNode)=>{const g=ctx.createGain();g.gain.value=value;g.connect(into);return g}
  const filter=(type:BiquadFilterType,frequency:number,into:AudioNode)=>{
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=frequency;f.connect(into);return f
  }
  function loop(buffer:AudioBuffer|undefined,into:AudioNode){
    if(!buffer) return null
    const source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true;source.connect(into);source.start(0,random()*buffer.duration)
    return source
  }
  // Warm: more low end, the buzz taken off.
  const warm=filter('lowshelf',220,filter('lowpass',4200,to))
  warm.gain.value=4
  const engine=gain(0,warm),idleGain=gain(1,engine),pullGain=gain(0,engine)
  // The idle recording is short: every second or two another part of it takes over, so that no pattern repeats.
  const idle=[0,1].map(()=>({to:gain(0,idleGain),source:null as AudioBufferSourceNode|null}))
  let part=0,partFor=0
  function idling(dt:number){
    partFor-=dt
    if(partFor>0) return
    partFor=.8+random()*1.3
    part=1-part
    const {to,source}=idle[part]
    source?.stop()
    idle[part].source=loop(buffers.get('v-scooter-idle'),to)
    // Equal power: the two parts are not in step with each other.
    const now=ctx.currentTime,rise=Float32Array.from({length:17},(_,i)=>Math.sin(i/32*Math.PI))
    to.gain.cancelScheduledValues(now);to.gain.setValueCurveAtTime(rise,now,.3)
    const old=idle[1-part].to.gain
    old.cancelScheduledValues(now);old.setValueCurveAtTime(idle[1-part].source?rise.slice().reverse():new Float32Array(2),now,.3)
  }
  let pull=loop(buffers.get('v-scooter-run'),pullGain)
  const tyre=gain(0,filter('highpass',1100,filter('lowpass',6500,to)))
  const wind=gain(0,to),windTone=filter('lowpass',500,wind)
  const helmet=gain(0,filter('lowpass',3800,to))
  loop(made.noise,tyre);loop(made.noise,windTone);loop(made.helmetRain,helmet)

  const set=(param:AudioParam,value:number,time:number)=>param.setTargetAtTime(value,ctx.currentTime,time)
  let on=true,ready=0,rpm=0,wobble=0,gust=.8,gustFor=0,hard=false

  return {
    /** How much of the engine is to be heard now, 0 to 1: the place steps back by this. */
    amount:0,
    /** The key: the engine joins after the starter has turned, and dies with the stop. */
    start(delay:number){on=true;ready=delay},
    stop(){on=false},
    /** `squeak` is called at the end of a hard stop. */
    update(dt:number,vehicle:Vehicle|null,squeak:()=>void){
      if(!vehicle){
        on=true;ready=0;rpm=0;hard=false;this.amount=0
        for(const g of [engine,tyre,wind,helmet]) set(g.gain,0,.08)
        return
      }
      const gas=clamp(vehicle.gas??0)
      // The game adds the throttle to the speed it gives for the engine.
      const speed=Math.max(0,Math.abs(vehicle.speed)-gas*1.5),fast=clamp(speed/TOP)
      ready=Math.max(0,ready-dt)
      const target=gas>0?gas*(.45+.55*fast)+(1-gas)*.5*fast:.5*fast
      // Up at once, down unhurried.
      rpm+=(target-rpm)*(1-Math.exp(-dt/(target>rpm?.05:.16)))
      // Off the throttle at speed it burbles.
      const burble=gas<.05&&speed>2.5?fast:0
      wobble+=(random()-.5-wobble*.4)*Math.min(1,dt*14)
      const pulling=clamp(rpm*1.8)*(.35+.65*Math.max(gas,.15))
      const running=on&&ready<=0?1:0
      this.amount=running*clamp(.35+pulling)
      set(engine.gain,running*.5,on?.09:.04)
      idling(dt)
      for(const {source} of idle) if(source) set(source.playbackRate,(1+rpm*.3)*(1+wobble*.03),.025)
      set(idleGain.gain,Math.max(0,.75*(1-pulling*.75)*(1+burble*wobble*2.2)),.03)
      if(!pull) pull=loop(buffers.get('v-scooter-run'),pullGain)
      if(pull){
        set(pull.playbackRate,(.82+rpm*.58)*(1+wobble*.012),.025)
        set(pullGain.gain,pulling*1.3,.018)
      }
      set(tyre.gain,fast**1.3*(params.rain?.08:.02),.1)
      gustFor-=dt
      if(gustFor<=0){gustFor=.4+random();gust=.6+random()*.6}
      const blow=clamp((speed-5.5)/(TOP-5.5))
      set(wind.gain,blow*.26*gust,.35)
      set(windTone.frequency,350+blow*450*gust,.4)
      set(helmet.gain,params.rain?.13+fast*.12:0,.3)
      // A squeak only when a real braking from speed comes to its end.
      if(vehicle.brake&&speed>4) hard=true
      else if(gas>.05) hard=false
      if(hard&&speed<1.1){hard=false;squeak()}
    },
  }
}
