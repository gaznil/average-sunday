import type {Audio} from '../audio'
import type {Voice} from '../audio/voice'
import type {Command,Reply} from './protocol'

export type VoiceMode='nearby'|'room'|'off'
const VOICE_MODE_KEY='sunday-voice-mode'
function readVoiceMode():VoiceMode{
  try{
    const saved=localStorage.getItem(VOICE_MODE_KEY)
    if(saved==='nearby'||saved==='room'||saved==='off') return saved
  }catch{/* private window */}
  return 'nearby'
}

interface Link {pc:RTCPeerConnection;stream?:MediaStream;sound?:Voice|null}

export function calls(audio:Audio,send:(c:Command)=>void,refresh:()=>void){
  const links=new Map<string,Link>(),muted=new Set<string>()
  let config:RTCConfiguration|null=null,stream:MediaStream|null=null,waiting=false,failed=false
  let mode:VoiceMode=readVoiceMode()
  function drop(id:string){
    const link=links.get(id)
    links.delete(id)
    link?.sound?.close()
    link?.pc.close()
  }
  function stop(){
    waiting=false
    for(const id of links.keys()) drop(id)
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
  }
  async function toggle(){
    if(!config) return
    if(stream||waiting){stop();send({type:'mic',on:false});refresh();return}
    waiting=true;failed=false;refresh()
    const current=config
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:true})
      if(config!==current||!waiting){media.getTracks().forEach(t=>t.stop());return}
      stream=media
      stream.getAudioTracks()[0].onended=()=>{stop();send({type:'mic',on:false});refresh()}
      send({type:'mic',on:true})
    }catch{failed=true}
    waiting=false;refresh()
  }
  // Gather candidates into the description. One offer and one answer per pair.
  async function describe(id:string,pc:RTCPeerConnection){
    await pc.setLocalDescription()
    if(pc.iceGatheringState!=='complete') await new Promise<void>(resolve=>{
      const timeout=setTimeout(resolve,2200)
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}}
    })
    if(links.get(id)?.pc!==pc) return
    const desc=pc.localDescription!
    if(desc.type==='offer'||desc.type==='answer') send({type:'signal',kind:desc.type,to:id,sdp:desc.sdp})
  }
  return {
    configure(rtc:RTCConfiguration|null){
      stop()
      const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
      config=typeof RTCPeerConnection==='function'&&(local||rtc?.iceTransportPolicy==='relay')?rtc:null
    },
    renew(rtc:RTCConfiguration|null){
      if(rtc?.iceTransportPolicy!=='relay'){stop();config=null;return}
      config=rtc
      for(const {pc} of links.values()) pc.setConfiguration(rtc)
    },
    toggle,drop,muted,
    get mode(){return mode},
    setMode(m:VoiceMode){
      if(mode===m) return
      mode=m
      try{localStorage.setItem(VOICE_MODE_KEY,m)}catch{/* private window */}
      refresh()
    },
    get state(){return !config?'unavailable':stream?'on':waiting?'waiting':failed?'denied':'off'},
    connect(ids:string[],me:string){
      for(const id of links.keys()) if(!ids.includes(id)) drop(id)
      if(!stream||!config) return
      for(const id of ids) if(!links.has(id)){
        const pc=new RTCPeerConnection(config),link:Link={pc}
        links.set(id,link)
        pc.ontrack=e=>{link.stream=new MediaStream([e.track])}
        pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed') drop(id)}
        pc.addTrack(stream.getAudioTracks()[0],stream)
        if(me<id) void describe(id,pc).catch(()=>drop(id))
      }
    },
    async signal({from,kind,sdp}:Extract<Reply,{type:'signal'}>){
      const pc=links.get(from)?.pc
      if(!pc) return
      try{
        await pc.setRemoteDescription({type:kind,sdp})
        if(kind==='offer') await describe(from,pc)
      }catch{drop(from)}
    },
    listen(id:string,x:number,y:number,z:number,range:number,listenerPos?:{x:number;y:number;z:number}){
      const link=links.get(id)
      if(!link?.stream) return false
      const sound=link.sound??=audio.voice(link.stream)
      if(!sound) return false
      if(mode==='room'&&range>16&&listenerPos){
        const dx=x-listenerPos.x,dz=z-listenerPos.z,dist=Math.hypot(dx,dz)
        const scale=dist>0.001?12/dist:0
        sound.move(listenerPos.x+dx*scale,y+1.55,listenerPos.z+dz*scale)
      }else{
        sound.move(x,y+1.55,z)
      }
      const volume=mode==='off'||muted.has(id)?0:mode==='room'?1:Math.min(1,Math.max(0,(26-range)/6))
      sound.volume(volume)
      return volume>0&&sound.level()>.015
    }
  }
}
