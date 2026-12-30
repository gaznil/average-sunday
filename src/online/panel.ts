import {reasons,type Command} from './protocol'
import type {calls} from './voice'
import {toBar} from '../core/bar'
import {room} from './room'

export function panel(voice:ReturnType<typeof calls>,send:(c:Command)=>void,alone:()=>void,forced:boolean,push:(on:boolean)=>void,move:()=>void){
  const style=document.createElement('style')
  style.textContent=`
    #company,#nearby{background:#14110eeb;color:white;border:0}
    #nearby{position:fixed;z-index:12}
    #company{width:44px;height:44px;border-radius:50%;cursor:pointer;padding:10px}
    #nearby{top:66px;right:14px;width:min(334px,100vw - 28px);max-height:calc(100dvh - 82px);overflow:auto;
      padding:12px;box-sizing:border-box;border-radius:20px;font:500 14px system-ui}
    #nearby div{display:flex;align-items:center;gap:4px;flex-wrap:wrap;border-top:1px solid #fff2;padding:6px 0}
    #nearby b{flex:1 0 auto;white-space:nowrap} #nearby button{min-height:44px;min-width:44px;border:0;border-radius:14px;color:white;background:#fff1;
      padding:0 10px;font:600 14px system-ui;cursor:pointer}
    #nearby button:disabled{color:#ccc;cursor:default}
    #nearby button:hover,#company:hover{background:#483b30}
    #company:focus-visible,#nearby button:focus-visible{outline:3px solid #ffb02e;outline-offset:1px}
    #company.live,#nearby [aria-pressed=true],#nearby [aria-checked=true]{background:#ffb02e;color:#1d1303}
    #nearby .main{background:#ffb02e;color:#1d1303}#nearby .main:hover{background:#ffc35c}
    #nearby strong{letter-spacing:.12em;font-size:17px;color:#ffb02e}#nearby p{margin:0;flex:1 1 100%;color:#ffffffb8;font-size:13px}
    #nearby input{min-width:0;width:7.5em;min-height:44px;box-sizing:border-box;border:1px solid #fff5;border-radius:14px;background:none;color:#fff;font:700 16px system-ui;letter-spacing:.12em;text-transform:uppercase;padding:0 12px}
    .visitor{position:fixed;left:0;top:0;border-radius:12px;padding:3px 8px;background:#14110eca;color:white;
      font:600 13px system-ui;pointer-events:none;white-space:nowrap}`
  const button=document.createElement('button'),box=document.createElement('section')
  button.id='company';box.id='nearby';box.hidden=true
  button.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="9" cy="8" r="3.5"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 5a3.5 3.5 0 0 1 0 7m1 2q5 1 5 7"/></svg>'
  button.setAttribute('aria-controls',box.id)
  box.setAttribute('aria-label','People nearby')
  document.head.append(style);document.body.append(box);toBar('company',button)
  let reporting='',last='',pushing=true,typing=false,said='',busy=false,typed=''
  function render(online:boolean,people:{id:string;name:string}[],solo:boolean,note=''){
    const title=online?(people.length?people.length+1+' people here':'1 person here'):'Playing alone'
    button.setAttribute('aria-label',title)
    button.setAttribute('aria-expanded',String(!box.hidden))
    button.classList.toggle('live',voice.state==='on')
    const key=[title,people.map(p=>p.id+p.name),solo,voice.state,voice.mode,...voice.muted,reporting,pushing,room.code,typing,said,busy,note].join('/')
    if(key===last) return
    last=key
    const focus=box.contains(document.activeElement)?document.activeElement?.getAttribute('aria-label'):null
    box.replaceChildren()
    function row(name:string){
      const r=document.createElement('div'),b=document.createElement('b')
      b.textContent=name;r.append(b);box.append(r)
      return (text:string,fn:()=>void,label=text)=>{
        const el=document.createElement('button')
        el.textContent=text;el.setAttribute('aria-label',label)
        el.onclick=()=>{fn();if(!box.hidden) render(online,people,solo)}
        r.append(el)
        return el
      }
    }
    const mic=row(title)({on:'Mic on · T',off:'Mic off · T',waiting:'Cancel',denied:'Try mic again',unavailable:'Voice off · no relay'}[voice.state],
      voice.toggle,'My microphone · '+voice.state)
    mic.disabled=voice.state==='unavailable'
    mic.setAttribute('aria-pressed',String(voice.state==='on'))
    const hear=row('Voice hear')
    for(const [mode,label] of [['nearby','Nearby'],['room','All in street'],['off','Off']] as const){
      const b=hear(label,()=>voice.setMode(mode),'Voice hear · '+label)
      b.setAttribute('aria-pressed',String(voice.mode===mode))
    }
    if(forced) return
    place(()=>render(online,people,solo,note),note)
    const toggle=row('Pushing')(pushing?'On':'Off',()=>{pushing=!pushing;push(pushing)},'Allow pushing')
    toggle.setAttribute('role','switch')
    toggle.setAttribute('aria-checked',String(pushing))
    for(const {name,id} of people){
      const add=row(name),muted=voice.muted.has(id),label=muted?'Unmute':'Mute'
      add(label,()=>muted?voice.muted.delete(id):voice.muted.add(id),label+' '+name)
      add('Block',()=>{voice.drop(id);send({type:'block',to:id})},'Block '+name)
      add('Report',()=>{reporting=reporting===id?'':id},'Report '+name)
      if(reporting===id){
        const reasonRow=row('Block now · reports count after 2 minutes')
        for(const reason of reasons) reasonRow(reason,()=>{
          reporting='';voice.drop(id);send({type:'report',to:id,reason})
        })
      }
    }
    const option=row('')(solo?'Join others':'Play alone',()=>{close();alone()})
    if(focus&&!box.hidden) ([...box.querySelectorAll<HTMLElement>('button,input')].find(b=>b.getAttribute('aria-label')===focus)??option).focus()
  }
  /** Where we are: the public street, or one with a code. Making one, going to one, inviting to one. */
  function place(again:()=>void,note:string){
    const r=document.createElement('div'),b=document.createElement('b')
    r.className='street'
    if(room.code){const c=document.createElement('strong');c.textContent=room.spoken;b.append('Code ',c)}
    else b.textContent='Public street'
    r.append(b);box.append(r)
    const add=(text:string,fn:()=>void,main=false)=>{
      const el=document.createElement('button')
      el.textContent=text;el.disabled=busy;el.onclick=fn
      if(main) el.className='main'
      r.append(el)
    }
    const say=(text:string)=>{said=text;again()}
    if(room.code){
      add('Invite',async()=>{const how=await room.invite();say(how==='copied'?'Link copied. Send it to your friends.':how==='failed'?room.link:'')},true)
      add('Go public',()=>{said='';room.choose('');move()})
    }else{
      add('Friends only',async()=>{
        busy=true;say('')
        const made=await room.create()
        busy=false
        if(!made) return say('No line just now. Try again.')
        say('Only people with this code can come in.');move()
      },true)
      if(!typing) add('Enter a code',()=>{typing=true;again();box.querySelector('input')?.focus()})
    }
    if(typing&&!room.code){
      const input=document.createElement('input')
      input.maxLength=8;input.autocomplete='off';input.spellcheck=false;input.placeholder='CODE';input.value=typed
      input.setAttribute('aria-label','Code of your friends')
      const go=async()=>{
        const code=room.clean(typed)
        if(!room.valid(code)) return say('A code has six letters.')
        const found=await room.look(code)
        if(found!=='open') return say(found==='unknown'?'No street has this code.':found==='full'?'That street is full, 16 people.':'No line just now. Try again.')
        typing=false;typed='';said='';room.choose(code);move()
      }
      input.oninput=()=>{typed=input.value}
      input.onkeydown=e=>{e.stopPropagation();if(e.code==='Enter') void go();if(e.code==='Escape'){typing=false;again()}}
      r.append(input);input.setSelectionRange(typed.length,typed.length);add('Go',()=>void go(),true)
    }
    if(note||said){const p=document.createElement('p');p.setAttribute('role','status');p.textContent=note||said;r.append(p)}
  }
  function close(){box.hidden=true;button.setAttribute('aria-expanded','false');button.focus()}
  button.onclick=()=>{
    if(!box.hidden) return close()
    box.hidden=false;button.setAttribute('aria-expanded','true')
    box.querySelector<HTMLButtonElement>('button:enabled')?.focus()
  }
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement) return
    if(e.code==='Escape'&&!box.hidden) close()
    if(e.code==='KeyT'&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey) void voice.toggle()
  })
  return render
}
