export interface RelayEnv {TURN_KEY_ID?:string;TURN_KEY_API_TOKEN?:string}
export const configured=(env:RelayEnv)=>!!(env.TURN_KEY_ID&&env.TURN_KEY_API_TOKEN)

// Called only for a connected player. Never forward headers, errors or STUN/direct candidates.
export async function relay(env:RelayEnv):Promise<RTCConfiguration|null>{
  if(!configured(env)) return null
  try{
    const res=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(env.TURN_KEY_ID!)+'/credentials/generate-ice-servers',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(5000),
      headers:{Authorization:'Bearer '+env.TURN_KEY_API_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify({ttl:900})
    })
    if(!res.ok) return null
    const data=await res.json() as {iceServers:RTCIceServer|RTCIceServer[]}
    const list=Array.isArray(data.iceServers)?data.iceServers:data.iceServers?[data.iceServers]:[]
    const iceServers:RTCIceServer[]=[]
    for(const {urls,username,credential} of list){
      if(!username||!credential||typeof username!=='string'||typeof credential!=='string') continue
      const safe=[urls].flat().filter(url=>/^turns?:turn\.cloudflare\.com:(3478|5349|443)(\?transport=(tcp|udp))?$/.test(url))
      if(safe.length) iceServers.push({urls:safe,username,credential})
    }
    return iceServers.length?{iceTransportPolicy:'relay',iceServers}:null
  }catch{return null}
}
