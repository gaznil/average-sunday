// The start screen: only the player, live, in a still picture of the junction. It opens in seconds; the street comes after Play.
// The picture was taken from the same eye (core/lobbyView.ts). Moving closer is a longer lens, which enlarges picture and player alike.
import * as T from 'three/webgpu'
import {cue} from '../../audio'
import type {Actor} from '../../core/body'
import {AVATAR_BODIES,randomAvatar,type Avatar} from '../../core/avatar'
import {lastEnded,light} from '../../core/device'
import {fetchQuietly} from '../../core/files'
import {turn} from '../../core/screen'
import {AIM,EYE,FORWARD,HERO,LENS,SHAPE} from '../../core/lobbyView'
import {params,state,type Stage} from '../../core/stage'
import {MOODS} from '../../look/light'
import {CATEGORIES,createPanel,type Category,type Weather} from './panel'

/** Of the whole picture: half its height, one metre away. */
const TALL=Math.tan(T.MathUtils.degToRad(LENS/2)),FAR=Math.hypot(EYE[0]-AIM[0],EYE[1]-AIM[1],EYE[2]-AIM[2])
const STYLE=`
canvas{position:relative;z-index:1}
#still{position:fixed;inset:0;z-index:0;overflow:hidden;background:#1c2220}
#still img{position:absolute;max-width:none;transform-origin:0 0;top:0;left:0;opacity:0;transition:opacity .5s ease;will-change:transform}
#still img.on{opacity:1}
@media (prefers-reduced-motion:reduce){#still img{transition:none}}`
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

export async function openLobby({renderer,camera}:Stage,person:Actor,canvas:HTMLCanvasElement){
  const style=document.createElement('style'),still=document.createElement('div')
  style.textContent=STYLE
  document.head.append(style)
  still.id='still';still.setAttribute('aria-hidden','true')
  canvas.before(still)

  const scene=new T.Scene()
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),back=new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:2.2,bottom:-1.6,near:1,far:20})
  sun.shadow.radius=4;sun.shadow.bias=-.0006;sun.shadow.normalBias=.02
  const floor=new T.Mesh(new T.PlaneGeometry(9,9).rotateX(-Math.PI/2),new T.ShadowNodeMaterial({transparent:true,opacity:.5}))
  floor.position.set(...HERO);floor.receiveShadow=true
  sun.target.position.set(HERO[0],HERO[1]+.8,HERO[2]);back.target.position.copy(sun.target.position)
  scene.add(sun,sun.target,sky,back,back.target,floor,person.root)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.toneMapping=T.AgXToneMapping
  renderer.setClearColor(0,0)
  person.setStudio(true)
  person.root.visible=true
  person.root.position.set(...HERO)

  // ---- Weather: another picture and another sun. The street is built with it after Play.
  const pictures=new Map<Weather,HTMLImageElement>()
  let weather:Weather=params.rain?'rain':params.time==='evening'?'evening':'sunny',shown:HTMLImageElement|null=null
  async function setWeather(next:Weather){
    weather=next
    params.time=next==='rain'?'overcast':next
    params.rain=next==='rain'
    const mood=MOODS[params.time],a=T.MathUtils.degToRad(mood.azimuth),e=T.MathUtils.degToRad(mood.elevation)
    sun.color.set(mood.sun);sun.intensity=mood.sunPower
    sun.position.copy(sun.target.position).add(new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e)).multiplyScalar(9))
    // What the sky, the houses and the ground throw back. In the street that comes from the whole sky picture.
    sky.color.set(next==='evening'?'#b9b4b8':'#cfdcec');sky.groundColor.set('#8a6a55');sky.intensity=next==='evening'?1.5:next==='rain'?2.4:2.1
    back.color.set('#dfe8f2');back.intensity=next==='sunny'?.7:.45
    back.position.copy(back.target.position).add(new T.Vector3(3,2.5,-4))
    floor.material.opacity=next==='rain'?.28:.5
    renderer.toneMappingExposure=mood.exposure
    let img=pictures.get(next)
    if(!img){
      img=new Image();img.alt='';img.src=`/assets/menu/street-${next}.webp`
      pictures.set(next,img);still.append(img)
      try{await img.decode()}catch{/* the plain colour behind it stays */}
    }
    if(weather!==next) return
    shown?.classList.remove('on')
    img.classList.add('on');shown=img
  }

  // ---- Words and buttons.
  let zoom=0,helmet=false,targetSpin=0,spin=0,start!:()=>void,leaving=false
  const play=new Promise<void>(done=>{start=done})
  function dress(patch:Partial<Avatar>,all=false){
    const was=person.avatar
    void person.dress(patch).then(()=>panel.render())
    if(all||patch.body!==undefined&&patch.body!==was.body) person.react('body')
    else if(patch.top!==undefined&&patch.top!==was.top||patch.topColor!==undefined&&patch.topColor!==was.topColor) person.react('top')
    else if(patch.bottom!==undefined&&patch.bottom!==was.bottom) person.react('bottom')
  }
  const panel=createPanel({
    getAvatar:()=>person.avatar,
    onPatch:patch=>dress(patch),
    onRandom:()=>dress(randomAvatar(),true),
    onCategory(cat:Category){zoom=CATEGORIES.find(c=>c.id===cat)?.portrait?1:0},
    onHelmetPreview(show){helmet=show;person.previewHelmet(show)},
    onTurn(by){targetSpin+=by},
    onPlay:go,
    getWeather:()=>weather,
    onWeather:next=>{void setWeather(next)},
  })
  document.body.classList.add('sunday-menu')
  if(lastEnded&&light) panel.say('Last time the street was too heavy for this phone. It now loads a lighter one.')

  function go(){
    if(leaving) return
    leaving=true
    void turn()
    if(helmet) person.previewHelmet(false)
    person.react('wave')
    panel.leave()
    // One moment for the wave, then the loading screen.
    setTimeout(()=>{(window as unknown as {__INTRO_STREET__?:()=>void}).__INTRO_STREET__?.();setTimeout(start,calm()?60:420)},calm()?0:520)
  }

  let pointer=-1,lastX=0
  panel.drag.addEventListener('pointerdown',e=>{
    pointer=e.pointerId;lastX=e.clientX
    panel.drag.setPointerCapture(e.pointerId);panel.drag.classList.add('dragging')
  })
  panel.drag.addEventListener('pointermove',e=>{if(e.pointerId===pointer){targetSpin+=(e.clientX-lastX)*.011;lastX=e.clientX}})
  const end=(e:PointerEvent)=>{if(e.pointerId===pointer){pointer=-1;panel.drag.classList.remove('dragging')}}
  panel.drag.addEventListener('pointerup',end);panel.drag.addEventListener('pointercancel',end)
  panel.drag.addEventListener('dblclick',()=>{targetSpin=0})

  const KEYS:Record<string,()=>void>={
    Enter:go,ArrowUp:()=>panel.stepCategory(-1),ArrowDown:()=>panel.stepCategory(1),ArrowLeft:()=>panel.stepOption(-1),ArrowRight:()=>panel.stepOption(1),
    KeyQ:()=>{targetSpin-=.65},KeyE:()=>{targetSpin+=.65},KeyR:()=>dress(randomAvatar(),true),KeyH:()=>panel.selectCategory('helmet'),
  }
  function keys(e:KeyboardEvent){
    if(leaving||panel.isTyping()||e.ctrlKey||e.metaKey||e.altKey||!KEYS[e.code]||e.repeat&&/^Key[RH]$/.test(e.code)) return
    // Enter on another button presses that button.
    if(e.code==='Enter'&&document.activeElement instanceof HTMLButtonElement&&document.activeElement.id!=='menu-play') return
    e.preventDefault();cue('tap');KEYS[e.code]()
  }
  window.addEventListener('keydown',keys)

  // ---- The part of the picture that is seen: how large, and where the player stands in it.
  let tall=0,across=.5,up=.92
  const facing=Math.atan2(-FORWARD[0],-FORWARD[1])+.16
  camera.position.set(...EYE);camera.lookAt(...AIM)
  function frame(dt:number,at=8){
    const w=innerWidth,h=innerHeight,upright=w<=780&&h>w,size=AVATAR_BODIES[person.avatar.body].height
    const wide=zoom?(upright?.1385:.1212):upright?TALL:.2867
    const ease=(from:number,to:number)=>dt?T.MathUtils.damp(from,to,at,dt):to
    tall=ease(tall,wide)
    across=ease(across,upright?.5:zoom?.66:.67)
    up=ease(up,zoom?size-(upright?.32:.19):size*(upright?.44:.54))
    // Never larger than the picture itself, on very wide screens.
    const ph=Math.max(h*TALL/tall,h,w/SHAPE*1.02),pw=ph*SHAPE
    const x=T.MathUtils.clamp(pw/2-across*w,0,pw-w),y=T.MathUtils.clamp(ph/2-h/2-(HERO[1]+up-AIM[1])/FAR*ph/2/TALL,0,ph-h)
    camera.fov=LENS;camera.aspect=SHAPE
    camera.setViewOffset(pw,ph,x,y,w,h)
    for(const img of pictures.values()){img.style.width=pw.toFixed(1)+'px';img.style.height=ph.toFixed(1)+'px';img.style.transform=`translate(${-x}px,${-y}px)`}
  }
  function resize(){
    // One person is cheap to draw: more pixels than the screen has make the edges smooth.
    const fine=Math.min((devicePixelRatio||1)*1.35,Math.sqrt(3.2e6/(innerWidth*innerHeight)))
    renderer.setPixelRatio(1)
    renderer.setSize(Math.round(innerWidth*fine),Math.round(innerHeight*fine),false)
    state.resolution=[canvas.width,canvas.height]
    frame(0)
  }
  window.addEventListener('resize',resize)

  await setWeather(weather)
  resize()
  let last=0,open=true
  function draw(now:number){
    if(!open) return
    const dt=Math.min(.1,last?(now-last)/1000:0)
    last=now
    spin=T.MathUtils.damp(spin,targetSpin,10,dt)
    person.root.rotation.set(0,facing+spin,0)
    person.animate(dt,{distance:0,speed:0,seat:0})
    if(!leaving) frame(dt,6.5)
    renderer.render(scene,camera)
    requestAnimationFrame(draw)
  }
  Object.defineProperty(state,'features',{enumerable:true,configurable:true,get:()=>({menu:read()})})
  function read(){
    return {open:true,mode:leaving?'fly':'menu',introDone:state.lobby,category:panel.category,spin:Math.round(spin*1000)/1000,
      helmetPreview:panel.helmetPreview,code:person.code,avatar:person.avatar,bodies:AVATAR_BODIES.length,weather}
  }
  await renderer.compileAsync(scene,camera)
  requestAnimationFrame(draw)
  // Two pictures later the player really stands there.
  requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    state.lobby=true
    ;(window as unknown as {__INTRO_CLOSE__?:()=>void}).__INTRO_CLOSE__?.()
    if(!light) person.prefetchBodies()
    void import('../../core/street')
    void quiet()
  })))
  /** The street's files come in while somebody chooses. The browser keeps them. */
  const quiet=fetchQuietly(()=>params)

  return {
    play,
    /** Waits for the rest of the files. */
    files:(tell:(part:number)=>void)=>quiet(tell),
    /** Everything of the start screen goes, except the player. */
    close(){
      open=false
      window.removeEventListener('resize',resize);window.removeEventListener('keydown',keys)
      panel.hide();still.remove();style.remove()
      scene.remove(person.root)
      floor.geometry.dispose();floor.material.dispose();sun.dispose();back.dispose()
      camera.clearViewOffset()
      renderer.setClearColor(0,1)
      // The start screen's own full-size picture on the graphics chip: 38 MB on a phone. Internal to three 0.187.
      const kept=(renderer as unknown as {_frameBufferTargets?:Map<unknown,T.RenderTarget>})._frameBufferTargets
      for(const target of kept?.values()??[]) target.dispose()
    },
  }
}
