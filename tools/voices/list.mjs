// node tools/voices/list.mjs > lines.json          Legacy 2-voice manifest.
// node tools/voices/list.mjs --v2 > lines-v2.json  Multi-voice Gemini manifest (kannur-v2 + character/shared lines).
import {readFileSync,existsSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {characters} from '../../src/people/characters.ts'
import {lines} from '../../src/people/dialogue.ts'
import {ALL_LINES} from '../../src/features/hotel/talk.ts'
import {VOICE_PROFILES,geminiVoiceOf,heard,recording,recordingFor} from '../../src/people/spoken.ts'

const v2=process.argv.includes('--v2')
const out=new Map()

if(v2){
  const here=dirname(fileURLToPath(import.meta.url))
  const v2Path=join(here,'kannur-v2.json')
  if(existsSync(v2Path)){
    const pack=JSON.parse(readFileSync(v2Path,'utf8'))
    for(const item of pack){
      const id=recordingFor(item.voice,item.ml)
      out.set(id,{id,slug:item.id,voice:item.voice,scene:item.scene,ml:heard(item.ml),en:item.en,style:item.style})
    }
  }
  for(const [charId,{own}] of Object.entries(characters)){
    const voice=geminiVoiceOf(charId)
    for(const line of Object.values(own).flat()){
      const id=recordingFor(voice,line)
      if(!out.has(id)) out.set(id,{id,voice,scene:'character',ml:heard(line)})
    }
  }
  for(const line of ALL_LINES){
    const voice=geminiVoiceOf('hotel '+line.speaker)
    const id=recordingFor(voice,line.ml)
    if(!out.has(id)) out.set(id,{id,voice,scene:'hotel',ml:heard(line.ml),en:line.en})
  }
  for(const [topic,groups] of Object.entries(lines)){
    for(const line of groups.flat()){
      for(const voice of VOICE_PROFILES){
        const id=recordingFor(voice,line)
        if(!out.has(id)) out.set(id,{id,voice,scene:topic,ml:heard(line)})
      }
    }
  }
}else{
  const men=new Set(['milma','cash','smoke','take','give']) // only men say these
  const add=(voice,speed,line)=>out.set(recording(voice,line),{id:recording(voice,line),voice,speed,text:heard(line)})
  for(const [topic,groups] of Object.entries(lines)) for(const line of groups.flat()){
    add('male',1,line)
    if(!men.has(topic)) add('female',1,line)
  }
  // The player hears a recording at the pitch of its speaker, which also changes the speed: make up for that here.
  for(const {voice:[voice,pitch,speed],own} of Object.values(characters))
    for(const line of Object.values(own).flat()) add(voice,Math.round(speed/pitch*100)/100,line)
  for(const line of ALL_LINES){const [voice,pitch,speed]=characters['hotel '+line.speaker].voice;add(voice,Math.round(speed/pitch*100)/100,line.ml)}
}

process.stdout.write(JSON.stringify([...out.values()],null,v2?2:0))
