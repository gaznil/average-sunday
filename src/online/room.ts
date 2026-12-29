// Which street the player joins: the public one, or one only for those who have its code. The start screen and the street both use this.
import {CODE,LETTERS} from './protocol'

const clean=(text:string)=>[...text.toUpperCase()].filter(c=>LETTERS.includes(c)).join('').slice(0,6)
const given=clean(new URLSearchParams(location.search).get('room')??'')
let code=CODE.test(given)?given:''
export const room={
  /** Empty: the public street. */
  get code(){return code},
  /** Easier to read out: two times three letters. */
  get spoken(){return code.slice(0,3)+' '+code.slice(3)},
  clean,
  valid:(text:string)=>CODE.test(text),
  /** The address in the bar becomes the invitation, so that loading again leads to the same street. */
  choose(next:string){
    code=next
    const url=new URL(location.href)
    if(code) url.searchParams.set('room',code)
    else url.searchParams.delete('room')
    history.replaceState(history.state,'',url)
  },
  /** Makes a street for friends. False: no line. */
  async create(){
    try{
      const res=await fetch('/room',{method:'POST',signal:AbortSignal.timeout(8000)})
      const next=res.ok?(await res.json()).code:''
      if(!CODE.test(next)) return false
      room.choose(next)
      return true
    }catch{return false}
  },
  async look(text:string):Promise<'open'|'full'|'unknown'|'offline'>{
    try{
      const res=await fetch('/room/'+text,{signal:AbortSignal.timeout(8000)})
      if(res.status===404) return 'unknown'
      return res.ok?(await res.json()).full?'full':'open':'offline'
    }catch{return 'offline'}
  },
  get link(){return location.origin+'/?room='+code},
  /** The phone's own share sheet, otherwise the link is copied. Tells what happened. */
  async invite():Promise<'shared'|'copied'|'failed'>{
    const text='Come to Average Sunday with me. Code: '+room.spoken
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){
      try{await navigator.share({title:'Average Sunday',text,url:room.link});return 'shared'}
      catch(e){if((e as Error).name==='AbortError') return 'shared'}
    }
    try{await navigator.clipboard.writeText(room.link);return 'copied'}catch{return 'failed'}
  },
}
