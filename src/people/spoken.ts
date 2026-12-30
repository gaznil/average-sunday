import {characters,type Character} from './characters.ts'

export type VoiceProfile =
  | 'puck'
  | 'charon'
  | 'fenrir'
  | 'orus'
  | 'enceladus'
  | 'kore'
  | 'aoede'
  | 'leda'
  | 'zephyr'
  | 'sulafat'

export const VOICE_PROFILES: readonly VoiceProfile[] = [
  'puck',
  'charon',
  'fenrir',
  'orus',
  'enceladus',
  'kore',
  'aoede',
  'leda',
  'zephyr',
  'sulafat',
]

export const MALE_PROFILES: readonly VoiceProfile[] = ['puck', 'charon', 'fenrir', 'orus', 'enceladus']
export const FEMALE_PROFILES: readonly VoiceProfile[] = ['kore', 'aoede', 'leda', 'zephyr', 'sulafat']

const GEMINI_VOICES: Readonly<Record<string, VoiceProfile>> = {
  'tea seller': 'orus',           // Raghavettan — warm middle-aged tea-shop owner
  'tea customer 1': 'charon',     // Pavithran — gruff older regular
  'tea customer 2': 'puck',       // Rafeeq — upbeat young football fan
  'newspaper reader': 'enceladus', // Narayanan Master — calm elderly retired teacher
  'awning conversation 1': 'puck', // Sajeevan — lively gossipy local
  'awning conversation 2': 'sulafat', // Khadeeja — expressive middle-aged woman
  'bus queue 1': 'fenrir',        // Shyju — hurried commuter
  'bus queue 2': 'aoede',         // Shifana — young college student
  'bus queue 3': 'leda',          // Janaki — elderly woman
  'bus queue 4': 'fenrir',        // Bineesh — tough gym regular
  'bus queue 5': 'orus',          // Ashraf — composed Gulf returnee
  'phone call': 'kore',           // Soumya — brisk young woman on phone
  'office guard': 'charon',       // Balan — stern older security guard
  'shop browser 1': 'zephyr',     // Rohini — chatty shopper
  'shop browser 2': 'puck',       // Nikhil — casual young guy
  'apron walker 1': 'fenrir',     // Jithin — hurried delivery rider
  'apron walker 2': 'zephyr',     // Raseena — warm nurse off night duty
  'apron walker 3': 'enceladus',  // Kunhiraman — elderly village man
  'apron walker 4': 'orus',       // Vinod — middle-aged morning walker
  'apron walker 5': 'kore',       // Divya — busy mother
  'west walker 1': 'charon',      // Prasanth — theyyam drummer
  'west walker 2': 'leda',        // Jameela Teacher — warm older teacher
  'bus pavement walker 1': 'orus', // Santhosh — auto driver
  'bus pavement walker 2': 'sulafat', // Fathima — cheerful shopper
  'bus pavement walker 3': 'enceladus', // Chandran — older lottery seller
  'crossing family 1': 'charon',  // Shameer — protective father
  'crossing family 2': 'aoede',   // Shahana — cheerful mother
  driver: 'fenrir',               // Suresh — firm bus/auto driver
  'hotel maker': 'orus',          // Dineshan — tea maker
  'hotel guest': 'puck',          // Hotel guest
  milma: 'orus',                  // Milma Babu — shopkeeper
}

/** The part of a line that is heard: Malayalam, without the English behind it. */
export const heard=(line:string)=>line.split(/\s·\s|\|/)[0].trim()

/** Name of the recording of a line in any named voice profile. */
export function recordingFor(voice:string,line:string){
  let h=0x811c9dc5
  for(const c of new TextEncoder().encode(voice+heard(line))) h=Math.imul(h^c,0x01000193)>>>0
  return h.toString(36)
}

/** Name of the recording of a line in one of the two legacy recorded voices. */
export function recording(voice:'male'|'female',line:string){
  return recordingFor(voice,line)
}

const stranger:Character={name:'',voice:['male',1,1],own:{}}
const maidanFemale:Character={name:'',voice:['female',1,1],own:{}}
export const voiceOf=(id:string)=>{
  const m=id.match(/^maidan-(\d+)$/)
  if(m) return (Number(m[1])%2===0?stranger:maidanFemale).voice
  return (characters[id]??stranger).voice
}

/** Deterministic 5-voice spread for shared street/Maidan lines by speaker gender. */
export function sharedGeminiVoice(gender:'male'|'female',line:string):VoiceProfile{
  let h=0x811c9dc5
  for(const c of new TextEncoder().encode(heard(line))) h=Math.imul(h^c,0x01000193)>>>0
  const pool=gender==='female'?FEMALE_PROFILES:MALE_PROFILES
  return pool[h%pool.length]
}

/** Distinct Gemini TTS voice profile for a character or Maidan crowd NPC. */
export function geminiVoiceOf(id:string):VoiceProfile{
  const mapped=GEMINI_VOICES[id]
  if(mapped) return mapped
  const maidan=id.match(/^maidan-(\d+)$/)
  if(maidan) return VOICE_PROFILES[Number(maidan[1])%VOICE_PROFILES.length]
  return 'orus'
}
