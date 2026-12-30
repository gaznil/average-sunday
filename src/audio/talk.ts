import {geminiVoiceOf,recording,recordingFor,sharedGeminiVoice,voiceOf} from '../people/spoken.ts'
import type {Mood} from '../people/dialogue'
import type {Point} from './engine'
import {speech} from '../core/settings.ts'
import {opened} from './context.ts'

interface Source extends Point {height:number}
/** Over the street noise. The limiter behind it keeps a near voice from breaking up. */
const LEVEL={soft:1,normal:2.1,loud:3.4}
const muted=()=>document.documentElement.classList.contains('sunday-muted')
/** A raised voice is higher, faster and louder. */
const tone:Record<Mood,readonly[number,number]>={kind:[1,1],joking:[1.03,1.1],worried:[1.06,1.15],annoyed:[1.045,1.6]}

const geminiManifestFiles = import.meta.glob<{default?:unknown}>('./gemini-manifest.json', {eager:true})
const geminiManifestIds: Set<string> | null = (() => {
  const mod = geminiManifestFiles['./gemini-manifest.json']?.default
  const list = Array.isArray(mod) ? mod : (mod && typeof mod === 'object' && Array.isArray((mod as {ids?:unknown}).ids) ? (mod as {ids:unknown[]}).ids : null)
  return list ? new Set(list.filter((x): x is string => typeof x === 'string')) : null
})()

/** Spoken lines, each heard from the mouth of whoever says it. The recordings are fetched when first needed. */
export function createTalk(base='/assets/voice/'){
  let ctx:AudioContext|undefined,out:GainNode|undefined
  const kept=new Map<string,Promise<AudioBuffer|null>>()
  const playing=new Map<string,{source:AudioBufferSourceNode;panner:PannerNode;meter:AnalyserNode;at:Source}>()
  const wave=new Float32Array(256)
  /** The newest line of each person: on a slow line an older recording may arrive after it, and is then left out. */
  const newest=new Map<string,number>()
  let lines=0
  /** The page's output was opened by the touch on Play (context.ts): nobody has to touch again before the first line. */
  function ready(){
    const open=opened()
    if(!ctx&&open){
      ctx=open;out=ctx.createGain()
      const limit=ctx.createDynamicsCompressor()
      limit.threshold.value=-8;limit.ratio.value=12;limit.attack.value=.002
      out.connect(limit).connect(ctx.destination)
    }
    return !!ctx
  }

  function fetched(id:string){
    let got=kept.get(id)
    if(!got&&ctx){
      const at=ctx
      // Before the many files of the street that are still on their way.
      got=fetch(base+id+'.mp3',{priority:'high'} as RequestInit).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(String(r.status))))
        .then(data=>at.decodeAudioData(data)).catch(()=>{kept.delete(id);return null})
      kept.set(id,got)
      if(kept.size>60) kept.delete(kept.keys().next().value!)
    }
    return got
  }
  function stop(id:string){
    const p=playing.get(id)
    if(!p) return
    playing.delete(id)
    try{p.source.stop()}catch{/* had ended */}
    p.panner.disconnect()
  }
  /** Without a recording: two wordless pulses, so that a new line is never silent. */
  function murmur(pitch:number,to:AudioNode){
    for(let i=0;i<2;i++){
      const t=ctx!.currentTime+i*.22,osc=ctx!.createOscillator(),gain=ctx!.createGain()
      osc.type='triangle';osc.frequency.value=125*pitch*(i?1.13:1)
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.08,t+.045);gain.gain.exponentialRampToValueAtTime(.0001,t+.26)
      osc.connect(gain).connect(to);osc.start(t);osc.stop(t+.27)
    }
  }
  /** `at` is read while the voice sounds, so it walks along with the speaker. */
  async function say(id:string,text:string,mood:Mood,at:Source){
    if(!ready()||muted()) return
    const [voice,pitch]=voiceOf(id),[higher,louder]=tone[mood]
    const mine=++lines
    newest.set(id,mine)
    const geminiCharId=recordingFor(geminiVoiceOf(id),text)
    const geminiSharedId=recordingFor(sharedGeminiVoice(voice,text),text)
    const pickedGemini=geminiManifestIds?.has(geminiCharId)?geminiCharId:(geminiManifestIds?.has(geminiSharedId)?geminiSharedId:null)
    let useGemini=Boolean(pickedGemini)
    let buffer=pickedGemini?await fetched(pickedGemini):null
    if(!buffer){
      useGemini=false
      buffer=await fetched(recording(voice,text))
    }
    if(!ctx||!out||newest.get(id)!==mine) return
    // After a call or a pause the touch on Talk itself wakes the output, a moment after the line began.
    for(let i=0;i<20&&ctx.state!=='running';i++) await new Promise(r=>setTimeout(r,50))
    if(ctx.state!=='running'||newest.get(id)!==mine) return
    newest.delete(id)
    stop(id)
    const panner=new PannerNode(ctx,{panningModel:'equalpower',distanceModel:'inverse',refDistance:2.6,rolloffFactor:1.1})
    panner.connect(out)
    if(!buffer){murmur(pitch,panner);setTimeout(()=>panner.disconnect(),700);return}
    const source=ctx.createBufferSource(),gain=ctx.createGain(),meter=ctx.createAnalyser()
    source.buffer=buffer;source.playbackRate.value=(useGemini?1:pitch)*higher
    gain.gain.value=louder;meter.fftSize=256
    source.connect(gain).connect(panner);gain.connect(meter)
    const p={source,panner,meter,at}
    playing.set(id,p);place(p)
    source.onended=()=>{if(playing.get(id)===p) stop(id)}
    source.start()
  }
  function place({panner,at}:{panner:PannerNode;at:Source}){
    panner.positionX.value=at.x;panner.positionY.value=at.y+at.height-.18;panner.positionZ.value=at.z
  }
  return {say,stop,
    /** How far the mouth of this person is open now, 0 to 1. Null when he is not heard. */
    mouth(id:string){
      const p=playing.get(id)
      if(!p) return null
      p.meter.getFloatTimeDomainData(wave)
      let sum=0
      for(const v of wave) sum+=v*v
      return Math.min(1,Math.sqrt(sum/wave.length)*5)
    },
    get count(){return playing.size},
    /** Each frame, with the camera's place in the world. */
    update(m:readonly number[]){
      if(!ctx||!out||!playing.size) return
      out.gain.value=muted()?0:LEVEL[speech()]
      const l=ctx.listener
      if(l.positionX){
        l.positionX.value=m[12];l.positionY.value=m[13];l.positionZ.value=m[14]
        l.forwardX.value=-m[8];l.forwardY.value=-m[9];l.forwardZ.value=-m[10]
        l.upX.value=m[4];l.upY.value=m[5];l.upZ.value=m[6]
      }else{ // Firefox
        l.setPosition(m[12],m[13],m[14]);l.setOrientation(-m[8],-m[9],-m[10],m[4],m[5],m[6])
      }
      for(const p of playing.values()) place(p)
    }}
}

/** One voice player for the street and the tea shop. The street moves the listener each frame. */
export const talk=createTalk()
