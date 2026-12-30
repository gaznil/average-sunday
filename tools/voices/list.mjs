// node tools/voices/list.mjs > lines.json          Legacy 2-voice manifest.
// node tools/voices/list.mjs --gemini > gemini.json   Complete 10-voice Gemini TTS manifest for 100% in-game coverage.
import {characters} from '../../src/people/characters.ts'
import {lines} from '../../src/people/dialogue.ts'
import {ALL_LINES} from '../../src/features/hotel/talk.ts'
import {addressed} from '../../src/people/address.ts'
import {geminiVoiceOf,heard,recording,recordingFor,sharedGeminiVoice} from '../../src/people/spoken.ts'

const geminiMode=process.argv.includes('--gemini')
const men=new Set(['milma','cash','smoke','take','give']) // only men say these
const out=new Map()

const STYLE_BY_TOPIC={
  bump:'Surprised Kannur pedestrian reacting naturally on a busy street in North Kerala Malayalam',
  block:'Impatient Kannur commuter asking someone to step aside in North Kerala Malayalam',
  horn:'Startled Kannur pedestrian reacting to a vehicle horn in North Kerala Malayalam',
  close:'Alarmed Kannur local warning a fast driver to slow down in North Kerala Malayalam',
  talk:'Friendly Kannur local chatting warmly in casual North Kerala Malayalam',
  tea:'Casual Kannur local talking about having tea at a junction stall',
  bye:'Warm Kannur local saying goodbye politely',
  laugh:'Amused Kannur local laughing off a playful nudge',
  shove:'Irritated Kannur local snapping back after being pushed',
  hold:'Concerned bystander trying to stop a street scuffle in Kannur',
  take:'Shocked Kannur driver shouting as someone takes his vehicle',
  give:'Annoyed Kannur driver warning someone after getting his vehicle back',
  dare:'Tough Kannur local challenging someone to a fight',
  hit:'Angry Kannur fighter throwing a punch',
  hurt:'Pained gasp and shout after being knocked down',
  struck:'Furious Kannur pedestrian shouting at a reckless driver',
  crash:'Shocked bystander calling out after a street crash',
  chase:'Angry Kannur local chasing someone down the street',
  flee:'Frightened Kannur local running away in panic',
  call:'Urgent bystander shouting for help or police',
  won:'Dismissive winner ending a street fight',
  calm:'Cooling-down Kannur local telling someone to leave',
  poop:'Amused bystander laughing when a bird drops on someone',
  milma:'Brisk Kannur Milma booth owner refusing GPay and asking for cash',
  cash:'Matter-of-fact Kannur shopkeeper asking for cash instead of GPay',
  smoke:'Relaxed Kannur local chatting on a bench with tea and a smoke',
  maidan_tree:'Excited Kannur festival visitor admiring the giant Kochi-style lit Christmas tree',
  maidan_stall:'Cheerful Kannur festival stall vendor or customer talking about jalebi, tea, and toys',
  maidan_horn:'Annoyed Kannur festival crowd member telling a driver not to honk in the crowd',
  maidan_hit:'Shocked Kannur festival crowd member yelling after a vehicle hits someone',
  hotel:'Warm Kannur tea-shop owner or regular chatting over tea and snacks',
  character:'Expressive Kannur local speaking in their own distinct North Kerala personality',
}

if(geminiMode){
  const addGemini=(voice,text,scene)=>{
    const clean=heard(text)
    if(!clean) return
    const id=recordingFor(voice,clean)
    if(out.has(id)) return
    out.set(id,{
      id,
      voice,
      scene,
      ml:clean,
      style:STYLE_BY_TOPIC[scene]??STYLE_BY_TOPIC.character,
    })
  }
  const addPair=(voice,line,scene)=>{
    addGemini(voice,line,scene)
    const fem=addressed(line,true)
    if(heard(fem)!==heard(line)) addGemini(voice,fem,scene)
  }
  for(const [charId,{own}] of Object.entries(characters)){
    const voice=geminiVoiceOf(charId)
    for(const line of Object.values(own).flat()) addPair(voice,line,'character')
  }
  for(const line of ALL_LINES){
    const voice=geminiVoiceOf('hotel '+line.speaker)
    addPair(voice,line.ml,'hotel')
  }
  for(const [topic,groups] of Object.entries(lines)){
    for(const line of groups.flat()){
      addPair(sharedGeminiVoice('male',line),line,topic)
      if(!men.has(topic)) addPair(sharedGeminiVoice('female',line),line,topic)
    }
  }
}else{
  const add=(voice,speed,line)=>out.set(recording(voice,line),{id:recording(voice,line),voice,speed,text:heard(line)})
  for(const [topic,groups] of Object.entries(lines)) for(const line of groups.flat()){
    add('male',1,line)
    if(!men.has(topic)) add('female',1,line)
  }
  for(const {voice:[voice,pitch,speed],own} of Object.values(characters))
    for(const line of Object.values(own).flat()) add(voice,Math.round(speed/pitch*100)/100,line)
  for(const line of ALL_LINES){const [voice,pitch,speed]=characters['hotel '+line.speaker].voice;add(voice,Math.round(speed/pitch*100)/100,line.ml)}
}

process.stdout.write(JSON.stringify([...out.values()],null,geminiMode?2:0))
