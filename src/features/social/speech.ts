import {knows,learn,subtitles} from '../../core/settings'

/** Keys whose hint goes away once they are known. Taking a vehicle and the answers in a talk stay: they depend on the moment. */
const TAUGHT='FGHR'

export function panel(act:(key:string)=>void){
  const style=document.createElement('style')
  style.textContent=`
  #social{position:fixed;inset:0;pointer-events:none;z-index:10;color:white;text-align:center;font:600 16px/1.35 system-ui}
  #social div{position:absolute;left:50%;transform:translateX(-50%);width:min(94vw,620px);bottom:max(15%,94px)}
  #social span,#social button{display:inline-block;border:0;padding:9px 15px;border-radius:22px;background:#14110eed;color:white;margin:3px;font:inherit}
  #social button{pointer-events:auto;cursor:pointer;min-height:44px;transition:background .18s}
  #social button:hover,#social button:focus-visible{background:#ffb02e;color:#14110e}
  #social b{color:#ffb02e;margin-right:7px}
  #social button:is(:hover,:focus-visible) b{color:inherit}
  #social .said{background:none;font-size:19px;text-shadow:0 1px 3px #000d,0 0 16px #000a}
  #social .said small{display:block;font-size:13.5px;font-weight:500;opacity:.82}
  #social [hidden],#social .known{display:none}
  body:has(#social.lock) #use,body:has(#social.lock) #keys{display:none}
  @media(prefers-reduced-motion:reduce){#social button{transition:none}}`
  const root=document.createElement('section')
  root.id='social'
  root.innerHTML='<div><span class="said" role="status" hidden></span><span role="status" hidden></span><footer></footer></div>'
  document.head.append(style);document.body.append(root)
  const [sub,hint]=root.querySelectorAll('span'),bar=root.querySelector('footer')!
  const choices={F:'Talk',G:'Push',H:'Horn',E:'Take',R:'Get out','1':'Tea?','2':'See you!'}
  for(const [key,title] of Object.entries(choices)){
    const button=document.createElement('button')
    button.innerHTML='<b>'+(key==='R'?'E':key)+'</b>'+title
    button.hidden=true
    button.onclick=()=>{button.blur();act(key==='R'?'E':key)}
    button.dataset.key=key
    button.classList.toggle('known',TAUGHT.includes(key)&&knows(key))
    bar.append(button)
  }
  /** The player did this himself: after the second time its hint stays away. */
  function done(key:string){
    if(!TAUGHT.includes(key)) return
    learn(key)
    if(knows(key)) bar.querySelector(`[data-key="${key}"]`)?.classList.add('known')
  }
  let shown='',said=''
  function buttons(list:string,locked:boolean){
    if(root.classList.contains('lock')!==locked) root.classList.toggle('lock',locked)
    if(list===shown) return
    shown=list
    for(const button of bar.querySelectorAll('button')) button.hidden=!list.includes(button.dataset.key!)
  }
  /** `text` is "Malayalam · English". Written on the screen only for those who chose subtitles. */
  function show(text:string,message:string){
    if(hint.textContent!==message){hint.textContent=message;hint.hidden=!message}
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
