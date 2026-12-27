import * as T from 'three/webgpu'
import type {Feature} from '../../core/feature'
import {spots} from '../../core/cameras'
import {cue} from '../../audio'
import {map} from '../../world/street/geo'
import {walkIns} from '../../world/buildings/shells'
import {SHOP_NAMES} from '../../world/buildings/names'
import {NOT_MIRRORED} from '../../look/light'
import {move} from '../../world/street/kit'
import {textureBytes} from './art'
import {kit,palette,steel,top} from './kit'
import {room} from './room'
import {props,steam} from './props'
import {people} from './people'
import {cameras} from './camera'
import {createPurse} from './purse'
import {createOrderMachine,MENU_ITEMS,type MenuItemId} from './order'
import {createHotelUI,type PromptKind} from './menu'
import type {ShortLine} from './talk'

// An imagined interior. Replace the sign before release unless the restaurant agrees.
const REAL_NAME=true
const id=1130886743
const sign=SHOP_NAMES.find(s=>s.wall[0]===id)!
const wall=map.buildings.find(b=>b.buildingId===id)!.walls[sign.wall[1]]
const hotel=new T.Group()
let vapour:ReturnType<typeof steam>
let materials:ReturnType<typeof palette>,fan:T.Group

interface ServedProps {
  group:T.Group
  liquid:T.Mesh
  liquidMat:T.MeshBasicMaterial
  food:T.Mesh
  pieceEnds:number[]
  totalFoodVerts:number
  setAppearance(color:string,hasFood:boolean):void
  setProgress(level:number,bitesTaken:number,totalBites:number):void
}

let served:ServedProps

// At most 4 draw calls total: clear glass (1), steel rims + plate (1), tea column (1), food bites (1).
function buildServed(look:Parameters<typeof kit>[0],mats:ReturnType<typeof palette>):ServedProps{
  const group=new T.Group()
  group.name='Hotel served'
  const gx=-.24,gz=-1.37,px=.02,pz=-1.37

  const ware=kit(look,mats,true)
  ware.turn([gx,top,gz],[[.026,0],[.03,.01],[.037,.115],[.034,.114],[.027,.011]],steel,'glass',16)
  ware.rim([gx,top+.115,gz],.0357,.0013,'#daffff','metal',20)
  ware.rim([gx,top+.005,gz],.028,.002,'#b6d7dd','metal',16)
  ware.turn([px,top,pz],[[.001,0],[.078,.003],[.098,.018],[.099,.022],[.09,.021],[.075,.008],[0,.008]],steel,'metal',24)
  ware.rim([px,top+.022,pz],.098,.0018,steel,'metal',24)
  group.add(ware.build())

  const liquidGeo=new T.CylinderGeometry(.0325,.0265,.084,18).translate(0,.042,0)
  const liquidMat=new T.MeshBasicMaterial({color:'#b76330'})
  const liquid=new T.Mesh(liquidGeo,liquidMat)
  liquid.position.set(gx,top+.01,gz)
  group.add(liquid)

  const foodKit=kit(look,mats,true)
  const pieceEnds:number[]=[]
  let cum=0
  const addPiece=(g:T.BufferGeometry,hex:string)=>{
    cum+=g.index?g.index.count:g.attributes.position.count
    foodKit.add(g,hex,'plain')
    pieceEnds.push(cum)
  }
  addPiece(move(new T.SphereGeometry(1,12,7).scale(.052,.013,.021),[px-.032,top+.021,pz-.022],.35),'#f49a1e')
  addPiece(move(new T.CylinderGeometry(.025,.027,.016,14).translate(0,.008,0),[px+.032,top+.01,pz-.015]),'#b85418')
  addPiece(move(new T.SphereGeometry(1,12,7).scale(.048,.012,.02),[px-.018,top+.022,pz+.028],-.25),'#eba12b')
  addPiece(move(new T.CylinderGeometry(.03,.032,.014,14).translate(0,.007,0),[px+.028,top+.01,pz+.026]),'#e6be78')
  const foodGroup=foodKit.build()
  const food=foodGroup.children[0] as T.Mesh
  group.add(foodGroup)

  const totalFoodVerts=food.geometry.attributes.position.count
  return {
    group,
    liquid,
    liquidMat,
    food,
    pieceEnds,
    totalFoodVerts,
    setAppearance(color:string,hasFood:boolean){
      liquidMat.color.set(color)
      food.visible=hasFood
      food.geometry.setDrawRange(0,totalFoodVerts)
      liquid.scale.set(1,1,1)
    },
    setProgress(level:number,bitesTaken:number,totalBites:number){
      const clamped=T.MathUtils.clamp(level,.06,1)
      const radial=.86+.14*clamped
      liquid.scale.set(radial,clamped,radial)
      if(!food.visible) return
      const ratio=1-bitesTaken/Math.max(1,totalBites)
      const left=Math.max(0,Math.ceil(ratio*pieceEnds.length))
      food.geometry.setDrawRange(0,left>0?pieceEnds[left-1]:0)
    },
  }
}

export default {
  build({look},parts){
    walkIns.set(id,sign.wall[1])
    if(!REAL_NAME)sign.name='Palm Leaf'
    hotel.name='Hotel'
    hotel.rotation.y=Math.atan2(wall.outwardNormal.x,wall.outwardNormal.z)
    hotel.position.set((wall.a.x+wall.b.x)/2,.17,(wall.a.z+wall.b.z)/2)
    materials=palette()
    vapour=steam()
    const fixed=kit(look,materials),blade=kit(look,materials,true)
    const colliders=room(fixed,blade)
    props(fixed)
    fan=blade.build();fan.position.set(0,2.3,-3.27)
    served=buildServed(look,materials)
    hotel.add(fixed.build(),fan,vapour.mesh,served.group)
    cameras(hotel)
    parts.push({object:hotel,colliders})
  },
  start(game){
    const actors=people(game.people.entries,hotel,()=>kit(game.look,materials,true))
    const showBackdrop=game.scene.getObjectByName('Buildings')!.userData.showBackdrop
    const visitor=new T.Vector3(),camera=new T.Vector3()
    const inverse=hotel.matrixWorld.clone().invert()
    const servedMeshes=new Set<T.Object3D>()
    served.group.traverse(o=>{if(o instanceof T.Mesh) servedMeshes.add(o)})

    let baseDraws=0,baseTriangles=0,servedDrawsAll=0,servedTrianglesAll=0
    hotel.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      o.castShadow=o.receiveShadow=false
      o.layers.set(NOT_MIRRORED)
      const tris=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
      if(servedMeshes.has(o)){servedDrawsAll++;servedTrianglesAll+=tris}
      else{baseDraws++;baseTriangles+=tris}
    })
    served.group.visible=false

    const opening=new T.Box3(new T.Vector3(-1.63,0,-.12),new T.Vector3(1.63,2.16,.02)).applyMatrix4(hotel.matrixWorld)
    const view=new T.Frustum(),projection=new T.Matrix4()

    // Seated camera target from existing spots['hotel-table'] (world space).
    const [seatEyeArr,seatTargetArr,seatFov=31]=spots['hotel-table']
    const seatPos=new T.Vector3(...seatEyeArr)
    const seatTarget=new T.Vector3(...seatTargetArr)
    const seatMat=new T.Matrix4().lookAt(seatPos,seatTarget,new T.Vector3(0,1,0))
    const seatQuat=new T.Quaternion().setFromRotationMatrix(seatMat)
    const calmMotion=matchMedia('(prefers-reduced-motion:reduce)')

    const purse=createPurse()
    const machine=createOrderMachine()
    let inShop=false,nearCounter=false,nearHelp=false
    let activePrompt:PromptKind=''
    let hintShown=false,hintTimer=0
    let purseFlash=0,lastPurseSeq=purse.changeSeq
    let postSub:ShortLine|null=null,postSubTimer=0
    let helpCooldown=0
    let camBlend=0,visualGlassLevel=1
    let savedHeading=0,savedPitch=0
    let wasUiActive=false

    function hasForeignHold():boolean{
      for(const h of game.input.holds) if(h!=='hotel') return true
      return false
    }

    function allowedIdle():boolean{
      return game.state.ready&&!game.params.cam&&game.ride.phase==='foot'&&game.input.holds.size===0
    }

    function syncPurseFlash():void{
      if(purse.changeSeq!==lastPurseSeq){
        lastPurseSeq=purse.changeSeq
        purseFlash=2.8
      }
    }

    function leaveOrder(instant=false):void{
      const wasActive=machine.stage!=='idle'
      machine.cancel()
      game.input.holds.delete('hotel')
      served.group.visible=false
      if(wasActive){
        game.input.look.heading=savedHeading
        game.input.look.pitch=savedPitch
      }
      if(instant) camBlend=0
    }

    function openOrderMenu():void{
      if(!allowedIdle()||!nearCounter) return
      if(!machine.openMenu()) return
      savedHeading=game.input.look.heading
      savedPitch=game.input.look.pitch
      game.input.holds.add('hotel')
      postSub=null;postSubTimer=0
      hintTimer=0
      cue('tap')
    }

    function doHelp():void{
      if(!allowedIdle()||!nearHelp||helpCooldown>0) return
      const res=machine.help(purse)
      if(!res.ok) return
      syncPurseFlash()
      helpCooldown=4
      postSub=res.line
      postSubTimer=3.2
      cue('tap')
    }

    function doSubmit():void{
      if(machine.stage!=='menu') return
      const res=machine.submit(purse)
      if(res.ok){
        visualGlassLevel=1
        served.setAppearance(machine.drinkColor,machine.hasFood)
        served.group.visible=false
        cue('tap')
      }else if(res.reason==='short'){
        helpCooldown=0
        cue('tap')
      }
    }

    function doConsume():void{
      if(machine.stage!=='eating') return
      const res=machine.consume()
      if(res.ok) cue('tap')
    }

    function doPay():void{
      if(machine.stage!=='paying') return
      const res=machine.pay(purse)
      if(!res.ok) return
      syncPurseFlash()
      served.group.visible=false
      game.input.holds.delete('hotel')
      game.input.look.heading=savedHeading
      game.input.look.pitch=savedPitch
      postSub=res.line
      postSubTimer=3
      cue('tap')
    }

    function onAdd(itemId:MenuItemId,delta:number):void{
      if(machine.stage!=='menu') return
      machine.add(itemId,delta)
    }

    const ui=createHotelUI({
      onPrompt(){
        if(activePrompt==='order') openOrderMenu()
        else if(activePrompt==='help') doHelp()
      },
      onAdd,
      onOrder:doSubmit,
      onConsume:doConsume,
      onPay:doPay,
      onLeave:()=>leaveOrder(false),
    })

    // Capture-phase keyboard handler so Escape leaves at every step and E never leaks to scooter/social while inside.
    window.addEventListener('keydown',e=>{
      if(e.repeat||e.altKey||e.ctrlKey||e.metaKey) return
      if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable=true]')) return
      const stage=machine.stage
      if(stage!=='idle'){
        if(e.code==='Escape'){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
          leaveOrder(false)
          return
        }
        if(stage==='menu'){
          if(e.code==='Enter'){
            e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
            doSubmit()
            return
          }
          if(e.code.startsWith('Digit')){
            const idx=Number(e.code.slice(5))-1
            if(idx>=0&&idx<MENU_ITEMS.length){
              e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
              machine.add(MENU_ITEMS[idx].id,1)
              return
            }
          }
        }else if(stage==='eating'&&(e.code==='KeyE'||e.code==='Space'||e.code==='Enter')){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
          doConsume()
          return
        }else if(stage==='paying'&&(e.code==='KeyE'||e.code==='Enter')){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
          doPay()
          return
        }
        if(/^(Key[EFGHMV]|Space)$/.test(e.code)){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
        }
        return
      }
      if(e.code==='KeyE'&&allowedIdle()){
        if(nearCounter){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
          openOrderMenu()
        }else if(nearHelp&&helpCooldown<=0){
          e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()
          doHelp()
        }
      }
    },true)

    const releaseOnExit=()=>{if(machine.stage!=='idle') leaveOrder(true)}
    window.addEventListener('pagehide',releaseOnExit)
    window.addEventListener('beforeunload',releaseOnExit)

    return {
      update(dt,time){
        const px=game.player.p.x-hotel.position.x,pz=game.player.p.z-hotel.position.z
        const pDistSq=px*px+pz*pz

        // One-time 8 m hint when walking near the shop.
        if(!hintShown&&!game.params.cam&&game.state.ready&&pDistSq<=64){
          hintShown=true
          hintTimer=5.5
        }
        if(hintTimer>0) hintTimer=Math.max(0,hintTimer-dt)
        if(purseFlash>0) purseFlash=Math.max(0,purseFlash-dt)
        if(postSubTimer>0){
          postSubTimer=Math.max(0,postSubTimer-dt)
          if(postSubTimer===0) postSub=null
        }
        if(helpCooldown>0) helpCooldown=Math.max(0,helpCooldown-dt)

        const playerClose=pDistSq<=81
        if(playerClose){
          visitor.copy(game.player.p).applyMatrix4(inverse)
          inShop=visitor.z<=.15&&visitor.z>=-7.1&&Math.abs(visitor.x)<=1.8
          nearCounter=inShop&&visitor.z<=-3.65&&visitor.z>=-5.35&&Math.abs(visitor.x)<=1.55
          nearHelp=inShop&&!nearCounter&&visitor.z>=-3.65&&visitor.z<=-.25&&Math.hypot(visitor.x,visitor.z+1.62)<=1.75
        }else{
          inShop=false;nearCounter=false;nearHelp=false
        }

        // Safety guards: leaving the room, mounting a scooter, camera spot, or another modal never leaves the player stuck.
        if(machine.stage!=='idle'){
          if(!inShop||game.ride.phase!=='foot'||game.params.cam!==null||hasForeignHold()){
            leaveOrder(true)
          }else{
            game.input.holds.add('hotel')
            machine.tick(dt)
          }
        }

        const seated=machine.stage==='waiting'||machine.stage==='eating'||machine.stage==='paying'
        const activeOrder=machine.stage!=='idle'

        // Smooth camera move to/from spots['hotel-table'], restoring exact camera & controls when standing up.
        if((seated||camBlend>0)&&!game.params.cam){
          const want=seated?1:0
          const rate=calmMotion.matches?24:(want>camBlend?1.85:2.5)
          camBlend=T.MathUtils.clamp(camBlend+Math.sign(want-camBlend)*dt*rate,0,1)
          if(seated){
            game.input.look.heading=savedHeading
            game.input.look.pitch=savedPitch
          }
          if(camBlend>0){
            const k=T.MathUtils.smootherstep(camBlend,0,1)
            const walkFov=game.camera.fov
            game.camera.position.lerp(seatPos,k)
            game.camera.quaternion.slerp(seatQuat,k)
            const fov=T.MathUtils.lerp(walkFov,seatFov,k)
            if(Math.abs(game.camera.fov-fov)>.01){
              game.camera.fov=fov
              game.camera.updateProjectionMatrix()
            }
            if(camBlend>.25) game.person.root.visible=false
          }
        }else if(camBlend>0){
          camBlend=0
        }

        // Served glass & plate visibility and liquid level drop.
        const showServed=machine.served&&(machine.stage==='eating'||machine.stage==='paying')
        if(served.group.visible!==showServed) served.group.visible=showServed
        if(showServed){
          visualGlassLevel=T.MathUtils.damp(visualGlassLevel,machine.glassLevel,10,dt)
          served.setProgress(visualGlassLevel,machine.bitesTaken,machine.totalBites)
        }

        // Active prompt only when idle on foot in the room with no other holds.
        activePrompt=allowedIdle()?(nearCounter?'order':nearHelp&&helpCooldown<=0?'help':''):''

        // Zero per-frame UI work when nobody is in the shop and no transient hint/purse/subtitle is active.
        const uiActive=inShop||activeOrder||camBlend>0||hintTimer>0||purseFlash>0||postSubTimer>0
        if(uiActive||wasUiActive){
          wasUiActive=uiActive
          ui.render({
            hiddenAll:!!game.params.cam,
            stage:machine.stage,
            prompt:activePrompt,
            purse:purse.balance,
            purseVisible:inShop||purseFlash>0,
            purseDelta:purse.lastChange,
            purseSeq:purse.changeSeq,
            hintVisible:hintTimer>0&&!inShop,
            cart:machine.cart,
            total:machine.total,
            bill:machine.bill,
            hasDrink:machine.hasDrink,
            hasFood:machine.hasFood,
            waitProgress:machine.waitProgress,
            bitesTaken:machine.bitesTaken,
            totalBites:machine.totalBites,
            subtitle:machine.activeLine??postSub,
            shortLine:machine.shortLine,
          },dt)
        }

        // Existing Part 1 room culling & animation (unchanged).
        const eye=game.camera
        camera.copy(eye.position).applyMatrix4(inverse)
        const near=camera.x*camera.x+camera.z*camera.z<=35*35
        if(!near){
          if(hotel.visible)showBackdrop(true)
          hotel.visible=false
          return
        }
        eye.updateMatrixWorld()
        view.setFromProjectionMatrix(projection.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse),eye.coordinateSystem,eye.reversedDepth)
        hotel.visible=camera.z>0?view.intersectsBox(opening):camera.z>=-7.1&&Math.abs(camera.x)<1.84
        showBackdrop(!hotel.visible)
        if(!hotel.visible)return
        if(!playerClose) visitor.copy(game.player.p).applyMatrix4(inverse)
        fan.rotation.y=time*1.48
        vapour.update(time)
        actors.update(time,dt,visitor)
      },
      read:()=>{
        const liveServedDraws=served.group.visible?(served.food.visible?servedDrawsAll:servedDrawsAll-1):0
        const liveServedTris=served.group.visible?servedTrianglesAll:0
        const activeSub=machine.activeLine??postSub
        return {
          door:hotel.position.toArray(),
          yaw:hotel.rotation.y,
          visible:hotel.visible,
          draws:hotel.visible?baseDraws+liveServedDraws:0,
          triangles:hotel.visible?baseTriangles+liveServedTris:0,
          textureBytes,
          ...actors.stats,
          order:{
            stage:machine.stage,
            inShop,
            nearCounter,
            nearHelp,
            prompt:activePrompt,
            purse:purse.balance,
            purseVisible:ui.purseVisible,
            hintShown,
            hintVisible:ui.hintVisible,
            cart:{...machine.cart},
            total:machine.total,
            bill:machine.bill,
            waitProgress:Number(machine.waitProgress.toFixed(3)),
            served:machine.served,
            glassLevel:Number(machine.glassLevel.toFixed(3)),
            bitesTaken:machine.bitesTaken,
            totalBites:machine.totalBites,
            line:activeSub?{speaker:activeSub.speaker,ml:activeSub.ml,en:activeSub.en}:null,
            linesShown:machine.linesShown,
            shortJoke:machine.shortLine?{ml:machine.shortLine.ml,en:machine.shortLine.en}:null,
            helpedCount:machine.helpedCount,
            ordersCompleted:machine.ordersCompleted,
            camBlend:Number(camBlend.toFixed(3)),
            camPos:game.camera.position.toArray().map(v=>Number(v.toFixed(3))),
            camFov:Number(game.camera.fov.toFixed(2)),
            holding:game.input.holds.has('hotel'),
            bodyVisible:game.person.root.visible,
            servedDraws:liveServedDraws,
          },
        }
      },
    }
  },
} satisfies Feature
