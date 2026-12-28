import {characters,type Character} from './characters.ts'

/** The part of a line that is heard: Malayalam, without the English behind it. */
export const heard=(line:string)=>line.split(/\s·\s|\|/)[0].trim()
/** Name of the recording of a line in one of the two recorded voices. */
export function recording(voice:'male'|'female',line:string){
  let h=0x811c9dc5
  for(const c of new TextEncoder().encode(voice+heard(line))) h=Math.imul(h^c,0x01000193)>>>0
  return h.toString(36)
}
const stranger:Character={name:'',voice:['male',1,1],own:{}}
export const voiceOf=(id:string)=>(characters[id]??stranger).voice
