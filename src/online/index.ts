import type {Mesh} from 'three/webgpu'
import type {Context} from '../core/types'
import type {Actor} from '../core/body'
import type {Ride} from '../core/ride'
import type {Walker} from '../core/player'
import type {Audio} from '../audio'
import type {createPeople} from '../people'
import {actions,gestures,type CarolState,type Command,type Pose,type Reply,type StreetEvent} from './protocol'
import {getGame,clock} from './world'
import {pose as animate,type Motion} from './motion'
import {wheel} from './wheel'
import {panel} from './panel'
import {visitors} from './visitors'
import {calls} from './voice'
import {room as street} from './room'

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
  const game=getGame(ctx)!
  const lights=game&&clock(game)
  const forced=!game||new URLSearchParams(location.search).get('online')==='0'
  let solo=forced||import.meta.env.DEV,ws:WebSocket|null=null,retry=0,timer=0,heartbeat=0,last='',pending=false
  let id='',room='',note='',pong=0,lastSent=0,lastPhase=ride.phase,lastCarol=''
  function send(c:Command){if(ws?.readyState===1) ws.send(JSON.stringify(c))}
  const voice=calls(audio,send,refresh)
  let pushing=true,avatar='',motion:Motion|null=null,vehicle=-1,claim=false,renew=0
  /** With whom we ride along, and where we sit. */
  let aboard:{driver:string;place:number}|null=null
  const guests=visitors(game,ctx,people,ride,patch,voice)
  const ui=panel(voice,send,()=>{
    solo=!solo
    if(solo) disconnect()
    else connect()
  },forced,on=>{pushing=on;profile()},()=>{
    // Another street: leave this one, enter that one.
    solo=false;retry=0;note=''
    disconnect()
    window.clearTimeout(timer)
    connect()
  })
  function profile(){
    avatar=body.code
    send({type:'profile',avatar,pushing})
  }
  function free(){return !!room&&!ctx.params.cam&&!game.input.holds.size&&ride.phase==='foot'&&vehicle<0&&!aboard}
  function push(){
    if(!free()||!pushing) return false
    const target=guests.closest()
    if(!target) return false
    publish()
    send({type:'push',to:target.id})
    return true
  }
  const quick=wheel(choice=>send({type:'quick',choice}),push,free)
  for(const kind of Object.keys(actions) as StreetEvent['kind'][]) game?.events.addEventListener(kind,e=>{
    const d=(e as CustomEvent<StreetEvent&{playerId:string}>).detail
    if(!room||d.playerId!==id) return
    const {action,id:who,x,y,z,vehicleId,text}=d
    if(kind==='take'&&vehicleId!==undefined){
      const v=game.traffic.vehicles[vehicleId]
      if(action==='take'){publish();vehicle=vehicleId;claim=true}
      else {
        if(vehicle<0) return
        vehicle=-1;claim=false
      }
      send({type:'event',event:{kind,action,id:who,x:v.x,y:0,z:v.z,vehicleId,text}})
    }else{
      publish()
      send({type:'event',event:{kind,action,id:who,x,y,z,text}})
    }
  })
  game?.events.addEventListener('carol-send',e=>{
    if(!room) return
    const d=(e as CustomEvent<{song:string|null;x:number;z:number;face:number}>).detail
    send({type:'carol',song:d.song,x:d.x,z:d.z,face:d.face})
  })
  function syncCarol(carol:CarolState){
    const key=`${carol.song??''}:${carol.startedAt}`
    if(key===lastCarol) return
    lastCarol=key
    game.events.dispatchEvent(new CustomEvent('carol-sync',{detail:{carol,serverNow:lights.now()}}))
  }
  function refresh(){ui(!!room,guests.read(),solo,note)}
  function disconnect(){
    window.clearTimeout(timer);window.clearInterval(heartbeat)
    const old=ws;ws=null;old?.close()
    clearTimeout(renew);lights?.reset();quick.show(false)
    motion=null;claim=false;vehicle=-1;aboard=null
    id=room=last=lastCarol='';pending=false
    voice.configure(null);guests.receive([]);ride.share(null)
    refresh()
    if(!solo) timer=window.setTimeout(connect,Math.min(20000,600*2**retry++)*(.75+Math.random()*.5))
  }
  function publish(){
    if(!room||pending||claim) return
    if(body.code!==avatar) profile()
    if(aboard) return
    const car=game.traffic.vehicles[vehicle]
    const s=ride.mine,root=body.root,{x,y,z}=player.p,rot=root.rotation
    const pose:Pose={x:car?.x??x,y,z:car?.z??z,phase:ride.phase,yaw:car?.yaw??s?.yaw??rot.y,v:car?.v??s?.v??player.speed,
      lean:car?.wheels?.lean??s?.lean??rot.z,pitch:car?.wheels?.pitch??s?.pitch??rot.x,steer:car?.wheels?.steer??s?.steer??0,seat:s?ride.seat:0,
      dx:s?root.position.x-x:0,dy:s?root.position.y-y:0,dz:s?root.position.z-z:0,facing:rot.y}
    const raw=JSON.stringify({type:'move',pose},(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
    if(raw!==last&&ws?.readyState===1){
      ws.send(raw);last=raw;lastSent=performance.now()
    }
  }
  function receive(msg:Reply){
    switch(msg.type){
      case 'welcome':
        if(ride.mine||game.input.holds.has('borrow')){disconnect();return}
        window.clearTimeout(timer)
        id=msg.id;room=msg.room;retry=0;note=''
        lights.sync(msg.time)
        send({type:'clock',sent:performance.now()})
        profile()
        quick.show(true)
        voice.configure(msg.rtc)
        if(msg.relay) send({type:'relay'})
        ride.share(bike=>{
          if(pending) return
          publish();pending=true;send({type:'take',bike})
          timer=window.setTimeout(disconnect,4000)
        })
        publish()
        pong=Date.now()
        heartbeat=window.setInterval(()=>{
          if(Date.now()-pong>35000) disconnect()
          else if(ws?.readyState===1){ws.send('ping');send({type:'clock',sent:performance.now()})}
        },20000)
        break
      case 'take':
        window.clearTimeout(timer);pending=false
        ride.grant(msg.bike)
        break
      case 'clock': lights.sync(msg.time,msg.sent);return
      case 'relay':
        voice.renew(msg.rtc)
        if(msg.rtc) renew=window.setTimeout(()=>send({type:'relay'}),720000)
        break
      case 'loan':
        claim=false
        if(msg.vehicle<0&&vehicle>=0){
          vehicle=-1
          // Social owns the brakes and dismount. Use the same give-back action as its button.
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE'}))
          quick.say('Someone else took it')
        }
        return
      case 'aboard':
        aboard=msg.driver?{driver:msg.driver,place:msg.place}:null
        if(!aboard) last=''
        return
      case 'event': {
        if(msg.from===id) return
        const {event,from,playerX,playerZ}=msg
        game.events.dispatchEvent(new CustomEvent(event.kind,{detail:{...event,playerId:from,playerX,playerZ}}))
        guests.express(from,event.text??event.action,event.kind==='shove'?'Push':undefined)
        return
      }
      case 'quick':
        if(msg.from!==id) guests.express(msg.from,msg.choice,msg.choice)
        else {
          quick.say(msg.choice)
          if(msg.choice==='Wave') body.react('wave')
          else if(gestures.some(k=>k===msg.choice)) motion={kind:msg.choice,start:performance.now()}
        }
        return
      case 'push':
        if(msg.from!==id) guests.express(msg.from,'','Push')
        if(msg.to!==id) guests.express(msg.to,'','Stumble')
        if((msg.to===id||msg.from===id)&&pushing) motion={kind:msg.to===id?'Stumble':'Push',start:performance.now()}
        return
      case 'carol': syncCarol(msg.carol);return
      case 'signal': void voice.signal(msg);return
      case 'snapshot':
        ride.park(msg.data.bikes)
        guests.receive(msg.data.people)
        voice.connect(msg.data.links,id)
        if(msg.data.carol) syncCarol(msg.data.carol)
        break
    }
    refresh()
  }
  function connect(){
    if(solo||ws) return
    // Finish a solo ride before joining a room where that scooter may already be taken.
    if(ride.mine||game.input.holds.has('borrow')){timer=window.setTimeout(connect,1000);return}
    try{
      const socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/online'+(street.code?'?room='+street.code:''),['sunday',identity()])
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
        const turned=!room&&!!street.code
        disconnect()
        // Turned away at a friends' door: say why, and never slip into the public street instead.
        if(turned&&!solo) void street.look(street.code).then(found=>{
          note=found==='unknown'?'This street is closed':found==='full'?'This street is full, 16 people':''
          if(found==='unknown'){solo=true;window.clearTimeout(timer)}
          refresh()
        })
      }
    }catch{disconnect()}
  }
  refresh();connect()
  return {push,
    get aboard(){return aboard},
    /** The other players with a vehicle, where it is now, and the places taken. */
    drivers:guests.drivers,
    seatOf:guests.seatOf,
    board(to:string,place:number){publish();send({type:'board',to,place})},
    alight(){if(aboard){send({type:'alight'});aboard=null;last=''}},
    afterFrame(){
      if(!room) return
      quick.nearby(pushing&&free()&&!!guests.closest())
      if(motion&&(!free()||!animate(body,motion,performance.now()))) motion=null
    },obstacles:guests.obstacles,avoid:guests.avoid,
    read:()=>({state:room?'online':'alone',id,room,pushing,vehicle,motion:motion?.kind,others:guests.read(),voice:voice.state,voiceMode:voice.mode}),
    update(dt:number){
      if(!room||game.input.holds.has('menu')) return
      try{
        if(ride.phase!==lastPhase){
          lastPhase=ride.phase
          publish()
        }
        if(performance.now()-lastSent>=125){
          publish()
          lastSent=performance.now()
        }
        guests.update(dt,player.p,id)
      }catch(error){console.warn('Playing alone',error);disconnect()}
    }}
}
