import {learn,subtitles} from '../../core/settings'
import {offer,remark,taught} from '../../core/use'

/** Keys whose hint goes away once they are known. Taking a vehicle and the answers in a talk stay: they depend on the moment. */
const TAUGHT='FGHR'

export function panel(act:(key:string)=>void){
  const style=document.createElement('style')
  style.textContent=`
  #social{position:fixed;inset:0;pointer-events:none;z-index:10;color:white;text-align:center;font:600 16px/1.35 system-ui}
  #social div{position:absolute;left:50%;transform:translateX(-50%);width:min(94vw,620px);bottom:max(15%,94px)}
  #social span{display:inline-block;color:white;margin:3px;font:inherit}
  #social .said{font-size:19px;text-shadow:0 1px 3px #000d,0 0 16px #000a}
  #social .said small{display:block;font-size:13.5px;font-weight:500;opacity:.82}
  #social [hidden]{display:none}
  body:has(#social.lock) #use,body:has(#social.lock) #keys{display:none}`
  const root=document.createElement('section')
  root.id='social'
  root.innerHTML='<div><span class="said" role="status" hidden></span></div>'
  document.head.append(style);document.body.append(root)
  const sub=root.querySelector('span')!
  // Out of a vehicle comes before everything else on E, taking one comes after rooms and singers.
  const offers=[['1','Tea?',1],['2','See you!',1],['F','Talk',5],['G','Push',5],['H','Horn',5],['R','Get out',0],['E','Take',7]].map(([id,label,order])=>{
    const letter=id as string,key=letter==='R'?'E':letter
    return {letter,label:label as string,...{line:offer('street-'+letter,{key,order:order as number,teach:TAUGHT.includes(letter)?letter:undefined,act:()=>act(key)})}}
  })
  /** The player did this himself: after the second time its hint stays away. */
  function done(key:string){
    if(!TAUGHT.includes(key)) return
    learn(key);taught()
  }
  let shown='',said=''
  /** `list`: what can be done now. A small e: a vehicle is near, but its door cannot be opened yet. */
  function buttons(list:string,locked:boolean){
    if(root.classList.contains('lock')!==locked) root.classList.toggle('lock',locked)
    if(list===shown) return
    shown=list
    for(const {letter,label,line} of offers) line.show(list.includes(letter)||letter==='E'&&list.includes('e')?label:null,letter==='E'&&!list.includes('E'))
  }
  /** `text` is "Malayalam · English". Written on the screen only for those who chose subtitles. */
  function show(text:string,message:string){
    remark('street',message)
    const want=subtitles()?text:''
    if(want===said) return
    said=want
    const [spoken,meaning='']=want.split(' · '),small=document.createElement('small')
    small.textContent=meaning
    sub.replaceChildren(spoken,small)
    sub.hidden=!want
  }
  return {buttons,show,done}
}
