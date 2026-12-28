// What the player can do now, in few words: a marker over a free scooter, the one key, and the controls when they are new.
import {Vector3,type Camera} from 'three/webgpu'
import type {Phase} from './ride'

const STYLE=`
#use{position:fixed;left:0;top:0;z-index:9;display:flex;align-items:center;gap:9px;border:0;border-radius:24px;padding:7px 16px 7px 7px;
  background:#14110ee0;color:#fff;font:600 16px/1 system-ui;cursor:pointer;white-space:nowrap;transition:opacity .18s}
#use kbd,#keys kbd{display:inline-grid;place-items:center;min-width:28px;height:28px;box-sizing:border-box;border-radius:14px;padding:0 9px;background:#ffb02e;color:#1d1303;font:700 14px/1 system-ui}
#use:focus-visible{outline:3px solid #ffb02e;outline-offset:3px}
#use.far{padding:0;width:12px;height:12px;gap:0;border-radius:50%;background:#ffb02e;box-shadow:0 0 0 4px #14110e80;pointer-events:none}
#use.far *{display:none}
#use[hidden],#keys[hidden]{display:none}
#keys{position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:9;display:flex;flex-wrap:wrap;justify-content:center;gap:8px 18px;width:max-content;max-width:92vw;box-sizing:border-box;
  padding:9px 18px;border-radius:24px;background:#14110ee0;color:#fff;font:500 15px/1 system-ui;transition:opacity .4s;pointer-events:none}
/* On the scooter the bottom of the picture is the dial. */
#keys.high{bottom:auto;top:78px}
@media (max-width:1000px){#keys{bottom:auto;top:78px}}
@media (max-width:700px){#keys,#keys.high{bottom:auto;top:max(178px,env(safe-area-inset-top))}}
#keys span{display:flex;align-items:center;gap:7px}
#keys kbd{background:#fff2;color:#fff;min-width:24px;height:24px;font-size:12px;padding:0 7px}
@media (prefers-reduced-motion:reduce){#use,#keys{transition:none}}`

const list=(items:[string,string][])=>items.map(([k,what])=>`<span><kbd>${k}</kbd>${what}</span>`).join('')
const FOOT=list([['W A S D','Walk'],['Shift','Run'],['Drag','Look round'],['V','View'],['M','Map']])
const RIDE=list([['W','Go'],['S','Brake, back up'],['A D','Steer'],['H','Horn'],['V','View'],['M','Map'],['E','Get off']])

export function createPrompt(camera:Camera,use:()=>void){
  const style=document.createElement('style')
  style.textContent=STYLE
  document.head.append(style)
  const button=document.createElement('button')
  button.id='use';button.type='button';button.hidden=true
  button.innerHTML='<kbd>E</kbd><span></span>'
  button.addEventListener('click',()=>{use();button.blur()})
  const label=button.querySelector('span')!
  const keys=document.createElement('div')
  keys.id='keys';keys.hidden=true;keys.setAttribute('role','status')
  document.body.append(button,keys)
  const at=new Vector3()
  let shown='',left=0,rides=0,before:Phase='foot'
  const hint=(html:string,seconds:number)=>{if(html!==shown){keys.innerHTML=html;shown=html}left=seconds}
  hint(FOOT,9)
  return {update(dt:number,offer:{scooter:{x:number,y:number,z:number},range:number,ready:boolean}|null,phase:Phase,speed:number,note:string){
    if(phase!==before){
      if(phase==='riding'&&rides++<2) hint(RIDE,8)
      else if(phase!=='riding') left=Math.min(left,.1)
      before=phase
    }
    keys.classList.toggle('high',phase==='riding')
    if(note) hint(`<span>${note}</span>`,.3)
    left-=dt
    keys.hidden=left<-.4
    keys.style.opacity=left>0?'1':'0'

    let x=0,y=0,show=false,far=false
    if(offer&&offer.range<26){
      at.set(offer.scooter.x,offer.scooter.y+1.5,offer.scooter.z).project(camera)
      show=at.z<=1&&at.z>=0&&Math.abs(at.x)<.95&&Math.abs(at.y)<.95
      x=(at.x*.5+.5)*innerWidth;y=(.5-at.y*.5)*innerHeight
      far=!offer.ready
      label.textContent='Ride'
    }else if(phase==='riding'&&Math.abs(speed)<1.2){
      // Standing still: the way off is always in sight, here or in the list of keys.
      show=left<=0;x=Math.min(innerWidth/2+230,innerWidth-80);y=innerHeight-(innerWidth<700?150:56)
      label.textContent='Get off'
    }
    button.hidden=!show
    if(show){
      button.className=far?'far':''
      button.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`
      button.setAttribute('aria-label',label.textContent+' (E)')
    }
  }}
}
export type Prompt=ReturnType<typeof createPrompt>
