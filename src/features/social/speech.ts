import {Vector3,type Camera} from 'three/webgpu'
import type {Walker} from '../../people/routines'
import type {Mood} from '../../people/dialogue'

export function panel(camera:Camera,act:(key:string)=>void){
  const style=document.createElement('style')
  style.textContent=`
  #social{position:fixed;inset:0;pointer-events:none;z-index:10;color:white;text-align:center;font:600 16px/1.35 system-ui}
  #social div{position:absolute;left:50%;transform:translateX(-50%);width:min(94vw,620px);bottom:max(15%,94px)}
  #social span,#social button{display:inline-block;border:0;padding:9px 15px;border-radius:22px;background:#14110eed;color:white;margin:3px;font:inherit}
  #social button{pointer-events:auto;cursor:pointer;min-height:44px;transition:background .18s}
  #social button:hover,#social button:focus-visible{background:#ffb02e;color:#14110e}
  #social b{color:#ffb02e;margin-right:7px}
  #social button:is(:hover,:focus-visible) b{color:inherit}
  #social .bubble{position:absolute;top:0;left:0;max-width:min(58vw,235px);font-size:14px;background:white;color:#14110e;border-radius:16px 16px 16px 3px}
  #social [hidden]{display:none}
  body:has(#social.lock) #use,body:has(#social.lock) #keys{display:none}
  @media(prefers-reduced-motion:reduce){#social button{transition:none}}`
  const root=document.createElement('section')
  root.id='social'
  root.innerHTML='<span class="bubble" hidden></span><div><span role="status" hidden></span><span role="status" hidden></span><footer></footer></div>'
  document.head.append(style);document.body.append(root)
  const bubble=root.querySelector('span')!,sub=root.querySelectorAll('span')[1],bar=root.querySelector('footer')!
  const hint=root.querySelectorAll('span')[2]
  const point=new Vector3()
  const choices={F:'Talk',G:'Push',H:'Horn',E:'Take',R:'Get out','1':'Tea?','2':'See you!'}
  for(const [key,title] of Object.entries(choices)){
    const button=document.createElement('button')
    button.innerHTML='<b>'+(key==='R'?'E':key)+'</b>'+title
    button.hidden=true
    button.onclick=()=>{button.blur();act(key==='R'?'E':key)}
    button.dataset.key=key
    bar.append(button)
  }
  let shown=''
  function buttons(list:string,locked:boolean){
    if(root.classList.contains('lock')!==locked) root.classList.toggle('lock',locked)
    if(list===shown) return
    shown=list
    for(const button of bar.querySelectorAll('button')) button.hidden=!list.includes(button.dataset.key!)
  }
  function show(who:Walker|null,text:string,message:string){
    if(hint.textContent!==message){hint.textContent=message;hint.hidden=!message}
    if(sub.textContent!==text){
      sub.textContent=bubble.textContent=text
      sub.hidden=!text
    }
    if(!who||!text){if(!bubble.hidden) bubble.hidden=true;return}
    camera.updateMatrixWorld()
    point.set(who.x,who.y+who.routine.height+.14,who.z).project(camera)
    bubble.hidden=Math.abs(point.x)>.93||Math.abs(point.y)>.94||point.z<0||point.z>1
    if(!bubble.hidden) bubble.style.transform='translate('+Math.round((point.x+1)*innerWidth/2)+'px,'+Math.round((1-point.y)*innerHeight/2)+'px) translate(-50%,-100%)'
  }
  return {buttons,show}
}

// Two resonant, wordless pulses. Unlock on a gesture just like the street mix.
export function voices(){
  let ctx:AudioContext|undefined
  const begin=()=>{ctx??=new AudioContext();if(ctx.state==='suspended') void ctx.resume()}
  window.addEventListener('pointerdown',begin,{once:true})
  window.addEventListener('keydown',begin,{once:true})
  document.addEventListener('visibilitychange',()=>document.hidden?ctx?.suspend():ctx?.resume())
  return (index:number,mood:Mood,whistle=false)=>{
    if(!ctx||ctx.state!=='running'||document.getElementById('sound')?.getAttribute('aria-label')==='Unmute sound') return
    for(let i=0;i<2;i++){
      const t=ctx.currentTime+i*.22,osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter()
      const pitch=whistle?1570+i*170:108+(index*31)%101
      osc.type=whistle?'sine':'triangle'
      filter.type='lowpass';filter.frequency.value=whistle?3000:540+i*150;filter.Q.value=3
      osc.frequency.setValueAtTime(pitch*(i?1.13:1),t)
      osc.frequency.exponentialRampToValueAtTime(pitch*(whistle?1.07:mood==='worried'||mood==='joking'?1.29:.83),t+.18)
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(whistle?.024:.085,t+.045)
      gain.gain.exponentialRampToValueAtTime(.0001,t+.26)
      osc.connect(filter).connect(gain).connect(ctx.destination)
      osc.start(t);osc.stop(t+.27)
    }
  }
}
