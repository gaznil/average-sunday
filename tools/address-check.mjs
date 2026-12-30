// Does the street speak to who you are (D47)? node tools/address-check.mjs
// Every line that names a man as the one spoken to needs a woman's pair. Then lists, in captures/woman-lines.json,
// the pairs that have no recording yet (the game shows their text and plays no recording). Makes none.
import {existsSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs'
import {characters} from '../src/people/characters.ts'
import {lines} from '../src/people/dialogue.ts'
import {ALL_LINES} from '../src/features/hotel/talk.ts'
import {WOMAN} from '../src/people/address.ts'
import {heard,recording} from '../src/people/spoken.ts'

// എടാ, എടോ, -ടാ, മോനേ, ചേട്ടാ, ബ്രോ, ഓനെ: and in English son, him, he, brother.
const MAN=/എടാ|എടോ|മോനേ|മോനാ|ചേട്ടാ|ബ്രോ|ഓനെ|(?<!്)ടാ(?![ഀ-ൿ])|\bson\b|\bhim\b|\bhe\b|\bbro(ther)?\b/i
// Lines about, or to, somebody else than the player.
// The regular expression also finds ടാ inside ordinary words (ആരോടാ, ചൂടാ); those stand here too.
const OTHERS=['ഇങ്ങേര് ബഴി ചോയിക്കൂല, ഞാൻ ചോയിക്കാ.','എടാ, ഈട ബാ!','ആരോടാ കളിക്ക്ന്നേ നീ?','ഓൻ പറയ്ന്നത് പാതി ബിശ്വസിച്ചാ മതി.',
  'ഇന്ന് ഭയങ്കര ചൂടാ.','അല്ലപ്പാ, നിന്നോടല്ല, ഓളോടാ പറഞ്ഞേ.','മോനെ ട്യൂഷന് ആക്കീറ്റ് ബര്വാ.']

const said=[]
for(const [topic,groups] of Object.entries(lines)) for(const line of groups.flat()) said.push({line,voices:['male','female'],where:topic})
for(const [name,{voice:[voice],own}] of Object.entries(characters)) for(const line of Object.values(own).flat()) said.push({line,voices:[voice],where:name})
for(const l of ALL_LINES) said.push({line:l.ml+'|'+l.en,voices:['male'],where:'hotel'})

const missing=said.filter(({line})=>MAN.test(line)&&!WOMAN[heard(line)]&&!OTHERS.includes(heard(line)))
const stale=Object.keys(WOMAN).filter(key=>!said.some(s=>heard(s.line)===key))
const wrong=Object.values(WOMAN).filter(pair=>MAN.test(pair))
const have=new Set(['public/assets/voice','../../public/assets/voice'].filter(existsSync).flatMap(d=>readdirSync(d)).map(f=>f.replace(/\.mp3$/,'')))
const toRecord=new Map()
for(const {line,voices} of said){
  const pair=WOMAN[heard(line)]
  if(pair) for(const voice of voices){const id=recording(voice,pair);if(!have.has(id)) toRecord.set(id,{id,voice,text:heard(pair)})}
}
mkdirSync('captures',{recursive:true})
writeFileSync('captures/woman-lines.json',JSON.stringify([...toRecord.values()],null,1))
console.log('Lines:',said.length,' with a pair:',Object.keys(WOMAN).length,' without:',missing.length)
for(const m of missing) console.log('  no pair:',m.where,m.line)
for(const key of stale) console.log('  pair for a line nobody says:',key)
for(const pair of wrong) console.log('  the woman\'s form still names a man:',pair)
console.log('Recordings found:',have.size,' still to make:',toRecord.size,'(captures/woman-lines.json)')
if(missing.length||stale.length||wrong.length) process.exitCode=1
