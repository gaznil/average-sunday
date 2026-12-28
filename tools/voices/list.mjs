// node tools/voices/list.mjs > lines.json   Every line that has to be spoken: file name, voice, speed, text.
import {characters} from '../../src/people/characters.ts'
import {lines} from '../../src/people/dialogue.ts'
import {ALL_LINES} from '../../src/features/hotel/talk.ts'
import {heard,recording} from '../../src/people/spoken.ts'

const men=new Set(['milma','cash','smoke','take','give']) // only men say these
const out=new Map()
const add=(voice,speed,line)=>out.set(recording(voice,line),{id:recording(voice,line),voice,speed,text:heard(line)})
for(const [topic,groups] of Object.entries(lines)) for(const line of groups.flat()){
  add('male',1,line)
  if(!men.has(topic)) add('female',1,line)
}
// The player hears a recording at the pitch of its speaker, which also changes the speed: make up for that here.
for(const {voice:[voice,pitch,speed],own} of Object.values(characters))
  for(const line of Object.values(own).flat()) add(voice,Math.round(speed/pitch*100)/100,line)
for(const line of ALL_LINES){const [voice,pitch,speed]=characters['hotel '+line.speaker].voice;add(voice,Math.round(speed/pitch*100)/100,line.ml)}
process.stdout.write(JSON.stringify([...out.values()]))
