import type * as CF from '@cloudflare/workers-types'
import {freeScooters} from '../src/world/street/placements'
import {decodeAvatar,encodeAvatar,MAX_AVATAR_TEXT} from '../src/core/avatar'
import {checkedEvent} from './street'
import {reachable} from '../src/world/maidan/area'
import {blocked,emptyPolicy,moderate,removed,type Policy} from './moderation'
import {configured,relay,type RelayEnv} from './relay'
import {choices,CODE,LETTERS,reasons,type CarolState,type Point,type Pose,type Command,type Reply,type Visitor} from '../src/online/protocol'

declare const WebSocketPair:typeof CF.WebSocketPair
declare const WebSocketRequestResponsePair:typeof CF.WebSocketRequestResponsePair
declare const Response:typeof CF.Response
type Socket=CF.WebSocket
type Env=RelayEnv&{LOCAL_VOICE_TEST?:string;ROOMS:CF.DurableObjectNamespace;/** For the tests: how long a left scooter stays, in ms. */LEFT_MS?:string}

const local=(host:string)=>['localhost','127.0.0.1','[::1]'].includes(host)
/** People in one street, and how many public streets there can be: room for 8,000 people. */
const DAY=86400000,FULL=16,STREETS=505
const deny=(status:number)=>new Response(null,{status})

/** Streets for friends. POST /room makes one and answers with its code; GET /room/CODE tells whether it is there and how full it is. */
async function rooms(req:CF.Request,env:Env,url:URL){
  const known=url.pathname.match(/^\/room\/([A-Z]{6})$/)?.[1]
  if(req.method==='GET'&&known&&CODE.test(known)) return env.ROOMS.getByName('friends-'+known).fetch('https://internal/look')
  if(req.method!=='POST'||url.pathname!=='/room') return deny(404)
  if(req.headers.get('Origin')!==url.origin) return deny(403)
  for(let i=0;i<4;i++){
    const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>LETTERS[n%LETTERS.length]).join('')
    const res=await env.ROOMS.getByName('friends-'+code).fetch('https://internal/make')
    if(res.ok) return Response.json({code},{status:201})
  }
  return deny(503)
}

export default {
  async fetch(req:CF.Request,env:Env){
    const url=new URL(req.url)
    if(url.pathname.startsWith('/room')) return rooms(req,env,url)
    if(url.pathname!=='/online') return deny(404)
    const code=url.searchParams.get('room')
    if(code!==null&&!CODE.test(code)) return deny(400)
    if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket') return deny(426)
    if(req.headers.get('Origin')!==url.origin||(!local(url.hostname)&&url.protocol!=='https:')) return deny(403)
    const token=req.headers.get('Sec-WebSocket-Protocol')?.match(/^sunday,\s*([0-9a-f]{32})$/)?.[1]
    if(!token) return deny(400)
    // Only the edge supplies the address. No client-supplied forwarding or identity headers.
    const network=req.headers.get('CF-Connecting-IP')||'unknown'
    const headers={Upgrade:'websocket',token,network,direct:String(local(url.hostname)&&env.LOCAL_VOICE_TEST==='1')}
    if(code) return env.ROOMS.getByName('friends-'+code).fetch('https://internal/friends-'+code,{headers})
    const enter=(i:number)=>env.ROOMS.getByName('caltex-'+i).fetch('https://internal/caltex-'+i,{headers})
    const first=await enter(1)
    if(first.status!==409) return first
    // The first street is full: ask the next ones together, twice as many each time, and join the busiest with a free place.
    for(let from=2,many=8;from<=STREETS;from+=many,many*=2){
      const found=await Promise.all(Array.from({length:Math.min(many,STREETS-from+1)},async(_,n)=>{
        const res=await env.ROOMS.getByName('caltex-'+(from+n)).fetch('https://internal/count')
        return {i:from+n,people:Number(await res.text())}
      }))
      for(const {i} of found.filter(f=>f.people<FULL).sort((a,b)=>b.people-a.people||a.i-b.i)){
        const res=await enter(i)
        if(res.status!==409) return res
      }
    }
    return deny(503)
  }
}

interface Session {
  id:string;name:string;avatar:string;mic:boolean;bike:number;pose?:Pose
  salt:string;network:string;joined:number;vehicle:number;drivingSince:number;pushAt:number;pushing:boolean
  aboard:string;place:number
  nextQuick:number;nextEvent:number;nextRelay:number;relayUntil:number
  links:string[];time:number;credit:number;bad:number;at:number;metres:number;direct:boolean
}
const point=({x,y,z,yaw}:Point)=>({x,y,z,yaw})
const home=freeScooters.map(p=>point({...p,y:p.y??0}))
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
function send(ws:Socket,msg:Reply){
  if(ws.readyState===1) ws.send(JSON.stringify(msg))
}
const bounds={x:488,y:1,z:146,yaw:6.29,v:21,lean:1,pitch:1,steer:.7,seat:1,dx:4.2,dy:2,dz:4.2,facing:6.29}
function valid(p:Pose,driving:boolean){
  return p&&['foot','on','off','riding'].includes(p.phase)&&p.seat>=0&&
    Object.keys(p).length===Object.keys(bounds).length+1&&
    (Object.keys(bounds) as (keyof typeof bounds)[]).every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<=bounds[k])&&
    reachable(p.x,p.z,.01)&&(p.phase!=='foot'||((driving||Math.abs(p.v)<=4.3)&&!p.seat&&!p.dx&&!p.dy&&!p.dz))
}

export class Room {
  private members=new Map<Socket,Session>()
  private parked:Point[]
  private since:number[]
  private tidying=false
  private pending=false
  private salt=crypto.randomUUID() as string
  private policy=emptyPolicy()
  private carol:CarolState={song:null,startedAt:0,x:0,z:0,face:0}
  private visible=(a:Session,b:Session)=>a!==b&&!blocked(this.policy,a.id,b.id)
  constructor(private ctx:CF.DurableObjectState,private env:Env){
    for(const ws of ctx.getWebSockets()) this.members.set(ws,ws.deserializeAttachment())
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
    this.parked=ctx.storage.kv.get<Point[]>('parked')??[...home]
    this.since=home.map(()=>Date.now())
    if(this.members.size) this.tidy()
    // Hibernation keeps socket attachments. The room salt exists only while occupied.
    if(this.members.size){
      this.salt=this.members.values().next().value!.salt
      this.policy=ctx.storage.kv.get<Policy>('policy')??emptyPolicy()
    }
  }

  async fetch(req:CF.Request):Promise<CF.Response>{
    const room=new URL(req.url).pathname.slice(1),{kv}=this.ctx.storage
    if(room==='make'){
      if(kv.get('friends')) return deny(409)
      kv.put('friends',Date.now())
      // Nobody ever came: the code goes back after three days.
      await this.ctx.storage.setAlarm(Date.now()+3*DAY)
      return deny(204)
    }
    if(room==='count') return new Response(String(this.members.size))
    if(room==='look') return kv.get('friends')?Response.json({people:this.members.size,full:this.members.size>=FULL},{headers:{'Cache-Control':'no-store'}}):deny(404)
    // Only streets that somebody made: a mistyped code must not end in an empty one.
    if(room.startsWith('friends-')&&!kv.get('friends')) return deny(404)
    const salt=this.salt
    const tag=async(key:string)=>{
      const bytes=new TextEncoder().encode(salt+':'+key+':'+req.headers.get(key))
      const digest=await crypto.subtle.digest('SHA-256',bytes)
      return Array.from(new Uint8Array(digest).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')
    }
    const [id,network]=await Promise.all([tag('token'),tag('network')])
    if(salt!==this.salt) return this.fetch(req)
    if(removed(this.policy,{id,network})) return deny(409)
    for(const [socket,m] of this.members) if(m.id===id) this.leave(socket,4001,true)
    if(this.members.size>=FULL) return deny(409)
    const [client,ws]=Object.values(new WebSocketPair())
    const now=Date.now()
    const m:Session={id,salt,network,joined:now,name:'',avatar:'',vehicle:-1,aboard:'',place:0,drivingSince:0,pushing:true,
      pushAt:0,nextQuick:0,nextEvent:0,nextRelay:0,relayUntil:0,links:[],
      bike:-1,mic:false,time:now,credit:24,bad:0,at:0,metres:0,direct:req.headers.get('direct')==='true'}
    this.ctx.acceptWebSocket(ws)
    this.members.set(ws,m)
    ws.serializeAttachment(m)
    send(ws,{type:'welcome',id,room,time:now,rtc:m.direct?{iceServers:[]}:null,relay:!m.direct&&configured(this.env)})
    this.schedule()
    return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'sunday'}})
  }

  private schedule(){
    if(this.pending) return
    this.pending=true
    setTimeout(()=>{
      this.pending=false
      const all=[...this.members.values()]
      const bikes=this.parked.map((p,i)=>all.some(m=>m.bike===i)?null:p)
      const choices=new Map<Session,Session[]>()
      for(const a of all){
        const range=(b:Session)=>distance(a.pose!,b.pose!)
        choices.set(a,!a.mic||!a.pose?[]:all.filter(b=>b.pose&&b.mic&&this.visible(a,b)&&range(b)<=(a.links.includes(b.id)?36:30))
          .sort((b,c)=>range(b)-range(c)).slice(0,6))
      }
      for(const [ws,a] of this.members){
        const people:Visitor[]=[]
        for(const b of all) if(b.pose&&this.visible(a,b)){
          const {id,name,bike,mic,avatar,pushing,vehicle,aboard,place}=b
          people.push({...b.pose,id,name,bike,mic,avatar,pushing,vehicle,aboard,place})
        }
        const links=choices.get(a)!.filter(b=>choices.get(b)!.includes(a)).map(b=>b.id)
        if(links.join()!==a.links.join()){a.links=links;ws.serializeAttachment(a)}
        send(ws,{type:'snapshot',data:{people,bikes,links,carol:this.carol}})
      }
    },100)
  }

  private with(driver:Session){return [...this.members].filter(([,p])=>p.aboard===driver.id)}
  /** The driver stops being one: everybody with him stands on his feet. */
  private empty(driver:Session){
    for(const [ws,p] of this.with(driver)){
      p.aboard='';p.place=0;p.metres=6;p.at=Date.now()
      ws.serializeAttachment(p)
      send(ws,{type:'aboard',driver:'',place:0})
    }
  }
  private release(m:Session){
    if(m.bike<0) return
    this.empty(m)
    if(m.pose&&m.pose.phase!=='foot') this.parked[m.bike]=point(m.pose)
    this.ctx.storage.kv.put('parked',this.parked)
    this.since[m.bike]=Date.now()
    m.bike=-1
    this.tidy()
  }
  /** A scooter left somewhere goes back to its stand once nobody is near: on the road it would hold up the traffic, and there are only three. */
  private tidy(){
    const away=(i:number)=>distance(this.parked[i],home[i])>1
    if(this.tidying||!home.some((_,i)=>away(i))) return
    const stay=Number(this.env.LEFT_MS)||180000
    this.tidying=true
    setTimeout(()=>{
      this.tidying=false
      const all=[...this.members.values()],near=(p:Point,r:number)=>all.some(m=>m.pose&&distance(m.pose,p)<r)
      let moved=false
      for(const i of home.keys()){
        if(!away(i)||all.some(m=>m.bike===i)||(all.length&&(Date.now()-this.since[i]<stay||near(this.parked[i],25)||near(home[i],2)))) continue
        this.parked[i]=home[i];moved=true
      }
      if(moved){this.ctx.storage.kv.put('parked',this.parked);this.schedule()}
      this.tidy()
    },stay/3)
  }
  private leave(ws:Socket,code:number,replacing=false){
    const m=this.members.get(ws)
    if(!m) return
    this.members.delete(ws)
    this.empty(m)
    this.release(m)
    if(!this.members.size&&!replacing){
      this.policy=emptyPolicy()
      this.salt=crypto.randomUUID()
      this.ctx.storage.kv.delete('policy')
      if(this.ctx.storage.kv.get('friends')) void this.ctx.storage.setAlarm(Date.now()+30*DAY)
    }
    if(ws.readyState===1) ws.close(code)
    this.schedule()
  }
  /** A friends' street that nobody used for thirty days. */
  async alarm(){
    if(this.members.size) await this.ctx.storage.setAlarm(Date.now()+30*DAY)
    else await this.ctx.storage.deleteAll()
  }
  webSocketClose(ws:Socket){this.leave(ws,1000)}
  webSocketError(ws:Socket){this.leave(ws,1011)}

  private broadcast(m:Session,msg:Reply,also?:Session){
    for(const [ws,b] of this.members){
      if(!b.pose||!m.pose||distance(m.pose,b.pose)>32||b!==m&&!this.visible(m,b)) continue
      if(also&&also!==b&&!this.visible(also,b)) continue
      send(ws,msg)
    }
  }

  async webSocketMessage(ws:Socket,raw:string|ArrayBuffer){
    const m=this.members.get(ws)
    if(!m) return
    const now=Date.now()
    m.credit=Math.min(24,m.credit+(now-m.time)*.012)-1
    m.time=now
    const bad=()=>{if(++m.bad>=5) this.leave(ws,4000);else ws.serializeAttachment(m)}
    if(m.credit<0||typeof raw!=='string'||raw.length>16384) return bad()
    let c:Command
    try{c=JSON.parse(raw)}catch{return bad()}
    if(!c||typeof c.type!=='string'||(c.type!=='signal'&&raw.length>640)) return bad()
    if(c.type==='clock'&&Number.isFinite(c.sent)){
      send(ws,{type:'clock',sent:c.sent,time:now})
      ws.serializeAttachment(m)
      return
    }
    if(c.type==='relay'&&!m.direct&&configured(this.env)&&now>=m.nextRelay){
      m.nextRelay=now+60000
      ws.serializeAttachment(m)
      const rtc=await relay(this.env)
      if(!this.members.has(ws)) return
      m.relayUntil=rtc?now+900000:0
      if(!rtc) m.mic=false
      send(ws,{type:'relay',rtc})
    }else if(c.type==='profile'){
      const a=decodeAvatar(c.avatar)
      if(!a||c.avatar.length>MAX_AVATAR_TEXT||encodeAvatar(a)!==c.avatar||typeof c.pushing!=='boolean') return bad()
      m.avatar=c.avatar;m.name=a.name;m.pushing=c.pushing
    }else if(!m.avatar) return bad()
    else if(c.type==='move'){
      // A passenger is where his driver is. What he sent before he knew that he sits does not count.
      if(m.aboard) return
      const p=c.pose
      if(!valid(p,m.vehicle>=0)||(p.phase!=='foot'&&m.bike<0)) return bad()
      const riding=m.bike>=0
      const motor=riding||m.vehicle>=0
      const budget=Math.min(motor?15:6,m.metres+(now-m.at)*(motor?.021:.005))
      const d=m.pose?distance(m.pose,p):0
      const transition=riding&&(p.phase==='foot'||m.pose?.phase==='foot')
      if(transition){
        if((m.pose?.phase==='foot'&&distance(p,this.parked[m.bike])>2.4)||(p.phase==='foot'&&d>6.5)) return bad()
      }else if(d>budget) return bad()
      m.metres=transition?1:budget-d;m.at=now
      if(p.phase==='foot'&&riding) this.release(m)
      m.pose=p
      if(motor) for(const [other,b] of this.with(m)){
        b.pose={...p,phase:'foot',v:0,lean:0,pitch:0,steer:0,seat:0,dx:0,dy:0,dz:0};b.at=now
        other.serializeAttachment(b)
      }
    }else if(c.type==='take'){
      const i=c.bike
      if(!Number.isInteger(i)||!this.parked[i]||!m.pose||m.bike!==-1||m.vehicle>=0||m.aboard||distance(m.pose,this.parked[i])>2.7) return bad()
      if(![...this.members.values()].some(b=>b.bike===i)) m.bike=i
      send(ws,{type:'take',bike:m.bike})
    }else if(c.type==='event'){
      if(!m.pose) return bad()
      const event=checkedEvent(c.event,m.pose,m.vehicle)
      if(c.event?.kind==='take'&&c.event.action==='take'){
        if(!event||now<m.nextEvent||m.bike>=0||m.aboard||[...this.members.values()].some(b=>b.vehicle===event.vehicleId)){
          send(ws,{type:'loan',vehicle:-1})
          ws.serializeAttachment(m)
          return
        }
        m.vehicle=event.vehicleId!;m.drivingSince=now;m.metres=6
        send(ws,{type:'loan',vehicle:m.vehicle})
      }else if(!event) return bad()
      else if(event.action==='return'){
        m.vehicle=-1;m.metres=6
        this.empty(m)
      }else if(now<m.nextEvent){ws.serializeAttachment(m);return}
      m.nextEvent=now+(event.kind==='take'?350:250)
      this.broadcast(m,{type:'event',event,from:m.id,playerX:m.pose.x,playerZ:m.pose.z})
    }else if(c.type==='board'){
      const b=[...this.members.values()].find(b=>b.id===c.to)
      if(!m.pose||!Number.isInteger(c.place)||c.place<1||c.place>5) return bad()
      const free=b?.pose&&this.visible(m,b)&&(b.bike>=0&&b.pose.phase==='riding'&&c.place===1||b.vehicle>=0)&&!m.aboard&&m.bike<0&&m.vehicle<0&&
        Math.abs(b.pose.v)<3.2&&distance(m.pose,b.pose)<7&&!this.with(b).some(([,p])=>p.place===c.place)
      if(free){m.aboard=b.id;m.place=c.place}
      send(ws,{type:'aboard',driver:m.aboard,place:m.place})
    }else if(c.type==='alight'){
      if(m.aboard){m.aboard='';m.place=0;m.metres=6;m.at=now}
    }else if(c.type==='quick'){
      if(!m.pose||!choices.includes(c.choice)) return bad()
      if(now>=m.nextQuick){
        m.nextQuick=now+1200
        this.broadcast(m,{type:'quick',from:m.id,choice:c.choice})
      }
    }else if(c.type==='carol'){
      const validSong=c.song===null||(typeof c.song==='string'&&c.song.length>0&&c.song.length<=120&&!/[<>\\]/.test(c.song))
      if(!validSong||!Number.isFinite(c.x)||!Number.isFinite(c.z)||!Number.isFinite(c.face)||Math.hypot(c.x,c.z)>=90) return bad()
      if(now<m.nextEvent){ws.serializeAttachment(m);return}
      m.nextEvent=now+250
      this.carol={song:c.song,startedAt:now,x:c.x,z:c.z,face:c.face}
      for(const [socket] of this.members) send(socket,{type:'carol',from:m.id,carol:this.carol})
    }else if(c.type==='push'){
      const b=[...this.members.values()].find(b=>b.id===c.to)
      if(b&&this.visible(m,b)&&m.pushing&&b.pushing&&m.pose?.phase==='foot'&&b.pose?.phase==='foot'&&
        m.vehicle<0&&b.vehicle<0&&m.bike<0&&b.bike<0&&!m.aboard&&!b.aboard&&distance(m.pose,b.pose)<=1.8&&now-Math.max(b.pushAt,m.pushAt)>=2000){
        m.pushAt=b.pushAt=now
        for(const [socket,target] of this.members) if(target===b) socket.serializeAttachment(b)
        this.broadcast(m,{type:'push',from:m.id,to:b.id},b)
      }
    }else if(c.type==='mic'&&typeof c.on==='boolean'&&(!c.on||m.direct||now<m.relayUntil)){
      m.mic=c.on
    }else if(c.type==='block'||c.type==='report'||c.type==='signal'){
      const target=[...this.members].find(([,b])=>b.id===c.to)
      if(!target||!this.visible(m,target[1])) return bad()
      const [other,b]=target
      if(c.type==='signal'){
        if(!m.mic||!b.mic||!m.links.includes(b.id)||!['offer','answer'].includes(c.kind)||
          typeof c.sdp!=='string'||!c.sdp.startsWith('v=0\r\n')||!/^m=audio /m.test(c.sdp)||/^m=(?!audio )/m.test(c.sdp)) return bad()
        send(other,{type:'signal',from:m.id,kind:c.kind,sdp:c.sdp})
        ws.serializeAttachment(m)
        return
      }
      if(c.type==='report'&&!reasons.includes(c.reason)) return bad()
      const kick=moderate(this.policy,m,b,c.type==='report',now)
      this.ctx.storage.kv.put('policy',this.policy)
      if(kick) this.leave(other,4003)
    }else return bad()
    ws.serializeAttachment(m)
    this.schedule()
  }
}
