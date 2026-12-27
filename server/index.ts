import type * as CF from '@cloudflare/workers-types'
import {freeScooters} from '../src/world/street/placements'
import {reasons,type Point,type Pose,type Command,type Reply,type Visitor} from '../src/online/protocol'

declare const WebSocketPair:typeof CF.WebSocketPair
declare const WebSocketRequestResponsePair:typeof CF.WebSocketRequestResponsePair
declare const Response:typeof CF.Response
type Socket=CF.WebSocket
type Env={ROOMS:CF.DurableObjectNamespace;/** For the tests: how long a left scooter stays, in ms. */LEFT_MS?:string}
const day=86400000
const local=(host:string)=>['localhost','127.0.0.1','[::1]'].includes(host)
const registry=(env:Env)=>env.ROOMS.getByName('safety')
const deny=(status:number)=>new Response(null,{status})

export default {
  async fetch(req:CF.Request,env:Env){
    const url=new URL(req.url)
    if(url.pathname!=='/online') return deny(404)
    if(req.method!=='GET'||req.headers.get('Upgrade')?.toLowerCase()!=='websocket') return deny(426)
    if(req.headers.get('Origin')!==url.origin||(!local(url.hostname)&&url.protocol!=='https:')) return deny(403)
    // The random device secret stays out of URLs, SQLite and room packets.
    const token=req.headers.get('Sec-WebSocket-Protocol')?.match(/^sunday,\s*([0-9a-f]{32})$/)?.[1]
    if(!token) return deny(400)
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
    const id=Array.from(new Uint8Array(digest).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')
    const policy=await registry(env).fetch('https://internal/check/'+id)
    if(!policy.ok) return deny(policy.status)
    const headers={Upgrade:'websocket',id,hidden:await policy.text(),direct:String(local(url.hostname))}
    for(let i=1;i<=8;i++){
      const room='caltex-'+i
      const res=await env.ROOMS.getByName(room).fetch('https://internal/'+room,{headers})
      if(res.status!==409) return res
    }
    return deny(503)
  }
}

interface Session {
  id:string;name:string;look:number;mic:boolean;bike:number;pose?:Pose
  hidden:string[];links:string[];time:number;credit:number;bad:number;at:number;metres:number;direct:boolean
}
const point=({x,y,z,yaw}:Point)=>({x,y,z,yaw})
const home=freeScooters.map(p=>point({...p,y:p.y??0}))
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const visible=(a:Session,b:Session)=>a!==b&&!a.hidden.includes(b.id)&&!b.hidden.includes(a.id)
function send(ws:Socket,msg:Reply){
  if(ws.readyState===1) ws.send(JSON.stringify(msg))
}
const bounds={x:146,y:1,z:146,yaw:6.29,v:21,lean:1,pitch:1,steer:.7,seat:1,dx:4.2,dy:2,dz:4.2,facing:6.29}
function valid(p:Pose){
  return p&&['foot','on','off','riding'].includes(p.phase)&&p.seat>=0&&
    Object.keys(p).length===Object.keys(bounds).length+1&&
    (Object.keys(bounds) as (keyof typeof bounds)[]).every(k=>Number.isFinite(p[k])&&Math.abs(p[k])<=bounds[k])&&
    Math.hypot(p.x,p.z)<=146.01&&(p.phase!=='foot'||(Math.abs(p.v)<=4.3&&!p.seat&&!p.dx&&!p.dy&&!p.dz))
}

export class Room {
  private members=new Map<Socket,Session>()
  private parked:Point[]
  private since:number[]
  private tidying=false
  private pending=false
  constructor(private ctx:CF.DurableObjectState,private env:Env){
    for(const ws of ctx.getWebSockets()) this.members.set(ws,ws.deserializeAttachment())
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
    this.parked=ctx.storage.kv.get<Point[]>('parked')??[...home]
    this.since=home.map(()=>Date.now())
    if(this.members.size) this.tidy()
    if(ctx.id.name==='safety'){
      ctx.storage.sql.exec(`CREATE TABLE IF NOT EXISTS blocks(a TEXT,b TEXT,PRIMARY KEY(a,b));
        CREATE TABLE IF NOT EXISTS reports(a TEXT,b TEXT,reason TEXT,t INTEGER);
        CREATE TABLE IF NOT EXISTS bans(id TEXT PRIMARY KEY,until INTEGER)`)
    }
  }

  // Shared moderation for all eight rooms. Only the Worker can reach these routes.
  private async safety(path:string[]){
    const [action,a,b,reason]=path,sql=this.ctx.storage.sql,now=Date.now()
    if(action==='check'){
      if(sql.exec('SELECT 1 FROM bans WHERE id=? AND until>?',a,now).toArray().length) return deny(403)
      return Response.json(sql.exec('SELECT b AS id FROM blocks WHERE a=? UNION SELECT a AS id FROM blocks WHERE b=?',a,a).toArray().map(r=>r.id))
    }
    sql.exec('INSERT OR IGNORE INTO blocks VALUES(?,?)',a,b)
    if(action==='report'){
      sql.exec('INSERT INTO reports VALUES(?,?,?,?)',a,b,decodeURIComponent(reason),now)
      const count=sql.exec('SELECT COUNT(DISTINCT a) AS n FROM reports WHERE b=? AND t>?',b,now-3600000).one().n
      if(Number(count)>=3) sql.exec('INSERT OR REPLACE INTO bans VALUES(?,?)',b,now+day)
      if(await this.ctx.storage.getAlarm()===null) await this.ctx.storage.setAlarm(now+30*day)
      if(Number(count)>=3) return new Response('remove')
    }
    return new Response('ok')
  }
  async alarm(){
    const sql=this.ctx.storage.sql,now=Date.now()
    sql.exec('DELETE FROM reports WHERE t<=?',now-30*day)
    sql.exec('DELETE FROM bans WHERE until<=?',now)
    const next=sql.exec('SELECT MIN(t) AS t FROM reports').one().t
    if(next!==null) await this.ctx.storage.setAlarm(Number(next)+30*day)
  }

  fetch(req:CF.Request){
    const path=new URL(req.url).pathname.slice(1).split('/')
    if(this.ctx.id.name==='safety') return this.safety(path)
    const room=path[0],id=req.headers.get('id')!
    for(const [socket,m] of this.members) if(m.id===id) this.leave(socket,4001)
    if(this.members.size>=16) return deny(409)
    const [client,ws]=Object.values(new WebSocketPair())
    const used=new Set([...this.members.values()].map(m=>m.name))
    let name=''
    do{name=['Mango','Lotus','Coconut','Jasmine','Pepper','Cashew'][Math.floor(Math.random()*6)]+' '+(10+Math.floor(Math.random()*90))}while(used.has(name))
    const m:Session={id,name,look:parseInt(id.slice(0,2),16)%4,hidden:JSON.parse(req.headers.get('hidden')!),links:[],
      bike:-1,mic:false,time:Date.now(),credit:24,bad:0,at:0,metres:0,direct:req.headers.get('direct')==='true'}
    this.ctx.acceptWebSocket(ws)
    this.members.set(ws,m)
    ws.serializeAttachment(m)
    send(ws,{type:'welcome',id,room,rtc:m.direct?{iceServers:[]}:null})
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
        choices.set(a,!a.mic||!a.pose?[]:all.filter(b=>b.pose&&b.mic&&visible(a,b)&&range(b)<=(a.links.includes(b.id)?36:30))
          .sort((b,c)=>range(b)-range(c)).slice(0,6))
      }
      for(const [ws,a] of this.members){
        const people:Visitor[]=[]
        for(const b of all) if(b.pose&&visible(a,b)){
          const {id,name,bike,mic,look}=b
          people.push({...b.pose,id,name,bike,mic,look})
        }
        const links=choices.get(a)!.filter(b=>choices.get(b)!.includes(a)).map(b=>b.id)
        if(links.join()!==a.links.join()){a.links=links;ws.serializeAttachment(a)}
        send(ws,{type:'snapshot',data:{people,bikes,links}})
      }
    },100)
  }

  private release(m:Session){
    if(m.bike<0) return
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
    const stay=Number(this.env.LEFT_MS)||45000
    this.tidying=true
    setTimeout(()=>{
      this.tidying=false
      const all=[...this.members.values()],near=(p:Point,r:number)=>all.some(m=>m.pose&&distance(m.pose,p)<r)
      let moved=false
      for(const i of home.keys()){
        if(!away(i)||all.some(m=>m.bike===i)||(all.length&&(Date.now()-this.since[i]<stay||near(this.parked[i],12)||near(home[i],2)))) continue
        this.parked[i]=home[i];moved=true
      }
      if(moved){this.ctx.storage.kv.put('parked',this.parked);this.schedule()}
      this.tidy()
    },stay/3)
  }
  private leave(ws:Socket,code:number){
    const m=this.members.get(ws)
    if(!m) return
    this.members.delete(ws)
    this.release(m)
    if(ws.readyState===1) ws.close(code)
    this.schedule()
  }
  webSocketClose(ws:Socket){this.leave(ws,1000)}
  webSocketError(ws:Socket){this.leave(ws,1011)}

  async webSocketMessage(ws:Socket,raw:string|ArrayBuffer){
    const m=this.members.get(ws)
    if(!m) return
    const now=Date.now()
    m.credit=Math.min(24,m.credit+(now-m.time)*.012)-1
    m.time=now
    const bad=()=>{if(++m.bad>=5) this.leave(ws,4000);else ws.serializeAttachment(m)}
    if(m.credit<0||typeof raw!=='string'||raw.length>16384||/[^ -~]/.test(raw)) return bad()
    let c:Command
    try{c=JSON.parse(raw)}catch{return bad()}
    if(!c||typeof c.type!=='string'||(c.type!=='signal'&&raw.length>640)) return bad()
    if(c.type==='move'){
      const p=c.pose
      if(!valid(p)||(p.phase!=='foot'&&m.bike<0)) return bad()
      const riding=m.bike>=0
      const budget=Math.min(riding?15:6,m.metres+(now-m.at)*(riding?.014:.005))
      const d=m.pose?distance(m.pose,p):0
      const transition=riding&&(p.phase==='foot'||m.pose?.phase==='foot')
      if(transition){
        if((m.pose?.phase==='foot'&&distance(p,this.parked[m.bike])>2.4)||(p.phase==='foot'&&d>4.3)) return bad()
      }else if(d>budget) return bad()
      m.metres=transition?1:budget-d;m.at=now
      if(p.phase==='foot'&&riding) this.release(m)
      m.pose=p
    }else if(c.type==='take'){
      const i=c.bike
      if(!Number.isInteger(i)||!this.parked[i]||!m.pose||m.bike!==-1||distance(m.pose,this.parked[i])>2.7) return bad()
      if(![...this.members.values()].some(b=>b.bike===i)) m.bike=i
      send(ws,{type:'take',bike:m.bike})
    }else if(c.type==='mic'&&typeof c.on==='boolean'&&m.direct){
      m.mic=c.on
    }else if(c.type==='block'||c.type==='report'||c.type==='signal'){
      const target=[...this.members].find(([,b])=>b.id===c.to)
      if(!target||!visible(m,target[1])) return bad()
      const [other,b]=target
      if(c.type==='signal'){
        if(!m.mic||!b.mic||!m.links.includes(b.id)||!['offer','answer'].includes(c.kind)||
          typeof c.sdp!=='string'||!c.sdp.startsWith('v=0\r\n')||!/^m=audio /m.test(c.sdp)||/^m=(?!audio )/m.test(c.sdp)) return bad()
        send(other,{type:'signal',from:m.id,kind:c.kind,sdp:c.sdp})
        ws.serializeAttachment(m)
        return
      }
      if(c.type==='report'&&!reasons.includes(c.reason)) return bad()
      m.hidden.push(b.id);b.hidden.push(m.id)
      ws.serializeAttachment(m);other.serializeAttachment(b)
      this.schedule()
      const reason=c.type==='report'?c.reason:''
      const res=await registry(this.env).fetch('https://internal/'+[c.type,m.id,b.id,encodeURIComponent(reason)].join('/'))
      if(await res.text()==='remove') for(const [s,p] of this.members) if(p.id===b.id) this.leave(s,4003)
      return
    }else return bad()
    ws.serializeAttachment(m)
    this.schedule()
  }
}
