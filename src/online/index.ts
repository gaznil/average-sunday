import type {Mesh} from 'three/webgpu'
import type {Context} from '../core/types'
import type {Actor} from '../core/body'
import type {Ride} from '../core/ride'
import type {Walker} from '../core/player'
import type {Audio} from '../audio'
import type {createPeople} from '../people'
import type {Command,Pose,Reply} from './protocol'
import {panel} from './panel'
import {visitors} from './visitors'
import {calls} from './voice'

function identity(){
  const key='average-sunday.device'
  let token=localStorage.getItem(key)
  if(!token||!/^[a-f0-9]{32}$/.test(token)){
    token=crypto.randomUUID().replaceAll('-','')
    localStorage.setItem(key,token)
  }
  return token
}

export function online(ctx:Context,people:Awaited<ReturnType<typeof createPeople>>,ride:Ride,player:Walker,body:Actor,patch:Mesh,audio:Audio){
  const forced=new URLSearchParams(location.search).get('online')==='0'
  let solo=forced||import.meta.env.DEV,ws:WebSocket|null=null,retry=0,timer=0,heartbeat=0,last='',pending=false
  let id='',room='',pong=0,lastSent=0
  function send(c:Command){if(ws?.readyState===1) ws.send(JSON.stringify(c))}
  const voice=calls(audio,send,refresh)
  const guests=visitors(ctx,people,ride,patch,voice)
  const ui=panel(voice,send,()=>{
    solo=!solo
    if(solo) disconnect()
    else connect()
  },forced)
  function refresh(){ui(!!room,guests.read(),solo)}
  function disconnect(){
    window.clearTimeout(timer);window.clearInterval(heartbeat)
    const old=ws;ws=null;old?.close()
    id=room=last='';pending=false
    voice.configure(null);guests.receive([]);ride.share(null)
    refresh()
    if(!solo) timer=window.setTimeout(connect,Math.min(20000,600*2**retry++)*(.75+Math.random()*.5))
  }
  function publish(){
    if(!room||pending) return
    const s=ride.mine,root=body.root,{x,y,z}=player.p,rot=root.rotation
    const pose:Pose={x,y,z,phase:ride.phase,yaw:s?.yaw??rot.y,v:s?.v??player.speed,
      lean:s?.lean??rot.z,pitch:s?.pitch??rot.x,steer:s?.steer??0,seat:s?ride.seat:0,
      dx:s?root.position.x-x:0,dy:s?root.position.y-y:0,dz:s?root.position.z-z:0,facing:rot.y}
    const raw=JSON.stringify({type:'move',pose},(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
    if(raw!==last&&ws?.readyState===1){
      ws.send(raw);last=raw;lastSent=performance.now()
    }
  }
  function receive(msg:Reply){
    switch(msg.type){
      case 'welcome':
        if(ride.mine){disconnect();return}
        window.clearTimeout(timer)
        id=msg.id;room=msg.room;retry=0
        voice.configure(msg.rtc)
        ride.share(bike=>{
          if(pending) return
          publish();pending=true;send({type:'take',bike})
          timer=window.setTimeout(disconnect,4000)
        })
        publish()
        pong=Date.now()
        heartbeat=window.setInterval(()=>{
          if(Date.now()-pong>35000) disconnect()
          else if(ws?.readyState===1) ws.send('ping')
        },20000)
        break
      case 'take':
        window.clearTimeout(timer);pending=false
        ride.grant(msg.bike)
        break
      case 'signal': void voice.signal(msg);return
      case 'snapshot':
        ride.park(msg.data.bikes)
        guests.receive(msg.data.people)
        voice.connect(msg.data.links,id)
        break
    }
    refresh()
  }
  function connect(){
    if(solo||ws) return
    // Finish a solo ride before joining a room where that scooter may already be taken.
    if(ride.mine){timer=window.setTimeout(connect,1000);return}
    try{
      const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/online',['sunday',identity()])
      ws=socket
      timer=window.setTimeout(disconnect,8000)
      socket.onmessage=e=>{
        if(ws!==socket) return
        if(e.data==='pong'){pong=Date.now();return}
        try{receive(JSON.parse(e.data))}catch{disconnect()}
      }
      socket.onclose=e=>{
        if(ws!==socket) return
        if(e.code===4003||e.code===4001) solo=true
        disconnect()
      }
    }catch{disconnect()}
  }
  refresh();connect()
  return {obstacles:guests.obstacles,avoid:guests.avoid,
    read:()=>({state:room?'online':'alone',id,room,others:guests.read(),voice:voice.state}),
    update(dt:number){
      if(!room) return
      try{
        if(performance.now()-lastSent>=125) publish()
        guests.update(dt,player.p)
      }catch(error){console.warn('Playing alone',error);disconnect()}
    }}
}
