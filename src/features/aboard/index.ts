// Riding along: behind a friend on his scooter, or on a free seat of his car, auto or bus. The server gives the place
// (server/index.ts, "board"), the seats stand in core/seats.ts. Named so that it hears E before the other features do.
import {Vector3} from 'three/webgpu'
import R from '@dimforge/rapier3d-compat'
import type {Feature,Game} from '../../core/feature'
import {cabinView} from '../../core/cabinView'
import {placesIn,sitIn} from '../../core/seats'
import type {Vehicle} from '../../world/traffic/drive'

const STYLE=`
#aboard{position:fixed;left:50%;bottom:max(15%,94px);transform:translateX(-50%);z-index:10;min-height:44px;border:0;border-radius:22px;padding:9px 16px;
  background:#14110eed;color:#fff;font:600 16px/1.35 system-ui;cursor:pointer;transition:background .18s;max-width:88vw}
#aboard:is(:hover,:focus-visible){background:#ffb02e;color:#14110e}
#aboard b{color:#ffb02e;margin-right:7px}#aboard:is(:hover,:focus-visible) b{color:inherit}
#aboard[hidden]{display:none}
body.sunday-touch #aboard b{display:none}`
const SLOW=2.6,eye=new Vector3()
/** Eyes above the hips on a seat. */
const EYES=.62

function start(game:Game){
  const {player,person,ride,input}=game,view=cabinView(game)
  const style=document.createElement('style'),button=document.createElement('button')
  style.textContent=STYLE
  button.id='aboard';button.type='button';button.hidden=true
  document.head.append(style);document.body.append(button)
  type Offer={id:string;name:string;vehicle:Vehicle;place:number}
  let offer:Offer|null=null,asked=0,sitting=false,last={x:0,y:0,z:0,yaw:0},wide=.65,long=1,shown=''
  const torso=new R.Cylinder(.7,.31),upright={x:0,y:0,z:0,w:1}

  function find():Offer|null{
    const net=game.network
    if(!net||net.read().state!=='online'||ride.phase!=='foot'||!player.body.isEnabled()) return null
    let best:Offer|null=null,range=1.7
    for(const {id,name,vehicle:v,taken} of net.drivers()){
      if(Math.abs(v.v)>SLOW||Math.abs((v.y??0)-player.p.y)>.65) continue
      const half=v.model?.drive.half??{x:.3,z:.94},dx=player.p.x-v.x,dz=player.p.z-v.z
      const along=dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw),across=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw)
      const d=Math.hypot(Math.max(0,Math.abs(along)-half.z),Math.max(0,Math.abs(across)-half.x))
      if(d>=range) continue
      let place=1
      while(taken.includes(place)) place++
      if(place>=placesIn(v.kind)) continue
      range=d;best={id,name,vehicle:v,place}
    }
    return best
  }
  function use(){
    const net=game.network
    if(!net||input.holds.size) return false
    if(sitting){stand();net.alight();return true}
    if(!offer||asked>0) return !!offer
    asked=1.5
    net.board(offer.id,offer.place)
    return true
  }
  button.onclick=()=>{button.blur();use()}
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyE'||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable=true]')) return
    if(use()) e.stopImmediatePropagation()
  },true)

  function sit(v:Vehicle){
    sitting=true;asked=0
    player.body.setEnabled(false)
    if(v.kind==='scooter') person.previewHelmet(true)
    view.begin(v.yaw)
  }
  /** Beside the vehicle, the left side first; wider and wider if somebody or something stands there. */
  function stand(){
    if(!sitting) return
    sitting=false
    person.previewHelmet(false);person.gloved=0
    const free=(x:number,z:number)=>{
      const under=game.floor(x,last.y+.5,z)
      if(!under||Math.abs(under.y-last.y)>.4||Math.hypot(x,z)>145) return false
      if(game.world.intersectionWithShape({x,y:under.y+.98,z},upright,torso,undefined,undefined,player.body)) return false
      if(game.network?.read().others.some(o=>!o.aboard&&Math.hypot(o.x-x,o.z-z)<.55)) return false
      player.place(x,under.y,z,input.look.heading)
      return true
    }
    search: for(let extra=.5;extra<6;extra+=.45) for(const side of [1,-1]) for(const fore of [0,.7,-.7,1.5,-1.5]){
      const across=side*(wide+extra),along=Math.max(-long,Math.min(long,fore))
      if(free(last.x+across*Math.cos(last.yaw)+along*Math.sin(last.yaw),last.z-across*Math.sin(last.yaw)+along*Math.cos(last.yaw))) break search
    }
    player.body.setEnabled(true)
    game.state.position=player.p.toArray();game.state.speed=0;game.state.phase='foot'
    person.root.visible=true
  }

  return {
    update(dt:number){
      asked-=dt
      const net=game.network,with_=net?.aboard??null
      const v=with_&&net?net.seatOf(with_.driver):null
      if(with_&&!sitting&&v) sit(v)
      // The driver got off, left, or the line broke.
      if(sitting&&!with_) stand()
      if(sitting&&with_&&v){
        last={x:v.x,y:v.y??0,z:v.z,yaw:v.yaw}
        wide=v.model?.drive.half.x??.3;long=v.model?.drive.half.z??.94
        player.p.set(v.x,v.y??0,v.z)
        game.state.position=player.p.toArray();game.state.speed=v.v;game.state.phase='aboard'
        const seated=sitIn(v,with_.place,person,dt,ride,true)
        person.root.visible=seated&&!player.first
        // The eyes over the seat: taken from where the body really sits.
        const {x,y,z}=person.hips,q=person.root.quaternion
        eye.set(x,y,z).applyQuaternion(q).add(person.root.position)
        const dx=eye.x-v.x,dz=eye.z-v.z,c=Math.cos(v.yaw),s=Math.sin(v.yaw)
        view.update(v,[dx*c-dz*s,eye.y-(v.y??0)+EYES,dx*s+dz*c],undefined,dt)
      }
      offer=sitting||input.holds.size?null:find()
      const text=sitting?'Get off':offer?(offer.vehicle.kind==='scooter'?'Sit behind ':'Ride with ')+offer.name:''
      if(text!==shown){
        shown=text
        button.hidden=!text
        button.replaceChildren(Object.assign(document.createElement('b'),{textContent:'E'}),text)
      }
    },
    read:()=>({sitting,offer:offer&&{id:offer.id,place:offer.place},with:game.network?.aboard??null}),
  }
}
export default {start} satisfies Feature
