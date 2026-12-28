import {characters,type Own} from './characters.ts'

// What anybody may say when his own lines (characters.ts) are used up or do not fit. Four groups: kind, joking, worried, annoyed;
// or one group for all. Kannur Malayalam, English behind the bar.
const shared = {
  bump: [
    ["ആ, സാരൂല്ല.|It is all right.","സാരൂല്ല, നീ പോയ്ക്കോ.|It is all right, go on."],
    ["ഏട നോക്കീറ്റാ നടക്ക്ന്നേ?|Where are you looking when you walk?","മെല്ലെ, ഏടക്കാ ഇത്ര തെരക്ക്?|Slowly, what is the hurry?"],
    ["ഉയ്യെന്റപ്പാ, മെല്ലെ!|Oh my, slowly!","അയ്യോ, ഇപ്പോ ബീണേനെ!|Oh, I nearly fell!"],
    ["നോക്കി നടക്കെടാ!|Look where you walk!","കണ്ണ് കാണുന്നില്ലേ?|Can you not see?"]
  ],
  block: [
    ["ഒന്ന് മാറ്വോ?|Would you move a little?","ഒന്ന് പോട്ടെ.|Let me pass."],
    ["ഈടത്തന്നെ നിക്ക്വാ?|Are you going to stand right here?","ഒന്ന് ബഴി താ.|Give me some room."],
    ["ബസ്സ് പോവും, ഒന്ന് മാറ്.|I will miss my bus, move a little.","എനക്ക് തെരക്കുണ്ട്.|I am in a hurry."],
    ["ബഴീന്ന് മാറ്!|Out of the way!","എന്താ, മാറൂലേ?|What, will you not move?"]
  ],
  horn: [
    ["ആ, മാറാ.|Yes, I am moving.","പോയ്ക്കോ, പോയ്ക്കോ.|Go on, go on."],
    ["കേട്ടു, കേട്ടു!|I heard you!","എന്തിനാ ഇങ്ങനെ അടിക്ക്ന്നേ?|Why honk like that?"],
    ["ഉയ്യെന്റപ്പാ, പേടിച്ചു പോയി!|Oh my, that scared me!","എന്താ, എന്താ?|What, what?"],
    ["ഹോണടി നിർത്തെടാ!|Stop honking!","ചെവി പൊട്ടിപ്പോവും!|My ears will burst!"]
  ],
  close: [
    ["മെല്ലെ പോ മോനേ.|Go slowly, son.","നോക്കി പോ.|Go carefully."],
    ["ഏടക്കാ ഈ പാച്ചില്?|Where are you racing to?","മെല്ലെ പോയാലും എത്തും.|You will get there slowly too."],
    ["അയ്യോ, ഇപ്പോ ഇടിച്ചേനെ!|Oh, you nearly hit me!","ഏയ്, ഏയ്, നിർത്ത്!|Hey, hey, stop!"],
    ["ആളെ കൊല്ല്വാ നീ?|Are you trying to kill somebody?","നോക്കി ഓടിക്കെടാ!|Look where you drive!"]
  ],
  talk: [
    ["എന്തെല്ലാ ബിശേഷം?|How are things?","സുഖല്ലേ?|All well?"],
    ["ഏട പോയിറ്റാ ബര്ന്നേ?|Where are you coming from?","കൊറേ ആയല്ലാ കണ്ടിറ്റ്!|Long time no see!"],
    ["എന്താ, എന്ത് പറ്റി?|What is it, what happened?","ആരെയാ നോക്ക്ന്നേ?|Who are you looking for?"],
    ["എന്താ, പറ.|What is it?","എനക്ക് കൊറച്ച് തെരക്കുണ്ട്.|I am a bit busy."]
  ],
  tea: [
    ["ആ, ഒരു ചായ ആവാ.|Yes, a tea would be nice.","ബാ, കുടിക്കാ.|Come, let us have one."],
    ["നീ ബാങ്ങിത്തര്വോ?|Are you buying?","ചായ ആണെങ്കില് ഞാൻ റെഡി.|If it is tea, I am ready."],
    ["ഇപ്പോ ബേണ്ട, പോവാൻ ഉണ്ട്.|Not now, I have to go.","ഇപ്പോ കുടിച്ചേ ഉള്ളൂ.|I just had one."],
    ["ഇപ്പോ ബേണ്ട.|Not now.","ബേണ്ട, ഞാൻ കുടിച്ചിനി.|No, I have had mine."]
  ],
  bye: [
    ["ശരി, പിന്നെ കാണാ.|Right, see you later.","ആ, എന്നാ ശരി.|All right then."],
    ["ഇത്ര പെട്ടെന്ന് പോവ്വാ?|Going so soon?","എന്നാ പോയ്ക്കോ.|Off you go then."],
    ["നോക്കി പോണേ.|Go carefully.","ശരി, മെല്ലെ പോ.|Okay, go slowly."],
    ["ആ, ശരി ശരി.|Yes, okay.","എന്നാ ശരി, പോ.|Right, go."]
  ],
  laugh: [["എന്താടാ, കളിക്ക്വാ?|What, are you playing?","പോടാ ആടുന്ന്!|Get away, you!","നീ ആള് കൊള്ളാലാ!|You are something!","മതി, മതി കളിച്ചത്.|Enough playing.","നിനക്ക് ബേറെ പണി ഒന്നും ഇല്ലേ?|Have you nothing else to do?"]],
  shove: [["എന്താടാ, എന്താ?|What? What is it?","തൊട്ട് കളിക്കല്ലേ!|Keep your hands off!","കയ്യെടുക്കെടാ!|Take your hand away!","നിനക്കെന്താ, ഭ്രാന്താ?|Are you mad?","എന്താ നിന്റെ പ്രശ്നം?|What is your problem?","പോടാ തെണ്ടീ!|Get lost, you good-for-nothing!"]],
  hold: [["ബിട്, ബിട്! മതി!|Let go, let go! Enough!","നിർത്ത്, രണ്ടാളും നിർത്ത്!|Stop it, both of you!","പോട്ടെ, ബിട്ടേക്ക്.|Let it go.","എന്താ ഈട പ്രശ്നം?|What is going on here?","ആള്ക്കാര് കാണ്ന്ന്ണ്ട്!|People are watching!","അടിക്കല്ലേ, അടിക്കല്ലേ!|Do not hit, do not hit!"]],
  take: [["എടാ, എന്റെ ബണ്ടി!|Hey, my vehicle!","ഏയ്! ഇറങ്ങെടാ!|Hey! Get out!","കള്ളൻ! പിടിക്ക് ഓനെ!|Thief! Catch him!","ഏട കൊണ്ടോവ്വാ ബണ്ടി?|Where are you taking it?","നിർത്തെടാ! നിർത്ത്!|Stop! Stop!","താക്കോല് താടാ!|Give me the keys!"]],
  give: [["ഇനി തൊട്ടാ കാണാ!|Touch it again and you will see!","ബണ്ടിക്ക് എന്തെങ്കിലും പറ്റിയാ?|Did anything happen to it?","ചോയിച്ചാ പോരേ?|Could you not just ask?","ഇനി ഇങ്ങനെ ചെയ്യല്ലേ.|Do not do that again."]],
  dare: [["ബാടാ, ബാ!|Come on!","ഒന്നൂടെ തൊട്ട് നോക്ക്!|Touch me once more and see!","ആരോടാ കളിക്ക്ന്നേ നീ?|Who do you think you are playing with?","നിനക്ക് കിട്ടണാ?|Do you want some?","ഞാൻ കാണിച്ച് തരാടാ!|I will show you!"]],
  hit: [["ഇന്നാ, പിടിച്ചോ!|Here, take that!","മതിയാ നിനക്ക്?|Enough for you?","ഇനി കളിക്ക്വോ?|Will you do it again?","ഒന്നൂടെ ബേണാ?|Want one more?"]],
  hurt: [["ആഹ്, എന്റമ്മേ!|Ah, oh mother!","അയ്യോ, അയ്യോ!|Oh, oh!","ഉയ്യെന്റപ്പാ!|Oh my!","അയ്യോ, എന്റെ കാല്!|Oh, my leg!","അയ്യോ, നടു പോയി!|Oh, my back!"]],
  struck: [["എടാ! കണ്ണ് കാണുന്നില്ലേ നിനക്ക്?|Hey! Can you not see?","ഇറങ്ങെടാ ബണ്ടീന്ന്!|Get out of that vehicle!","നിർത്തെടാ ബണ്ടി!|Stop the vehicle!","നോക്കി ഓടിച്ചൂടേ നിനക്ക്?|Can you not look when you drive?","എന്നെ കൊല്ലാൻ നോക്ക്വാ?|Are you trying to kill me?"]],
  crash: [["അയ്യോ! ആളെ ഇടിച്ചു!|Oh no! He hit somebody!","ബണ്ടി നിർത്തെടാ!|Stop the vehicle!","എന്തെങ്കിലും പറ്റിയാ?|Are you hurt?","നമ്പറ് നോക്കിക്കോ!|Look at the number!"]],
  chase: [["നിക്കെടാ ആട!|Stop right there!","പിടിക്ക് ഓനെ!|Catch him!","ഏടക്കാടാ പായ്ന്നേ?|Where are you running to?","നിന്നെ ഞാൻ ബിടൂല!|I will not let you go!"]],
  flee: [["എന്നെ ഒന്നും ചെയ്യല്ലേ!|Do not hurt me!","അയ്യോ, അടിക്കല്ലേ!|Oh, do not hit me!","ഞാൻ പോയ്ക്കോളാ!|I am going!","ആരെങ്കിലും ബാ!|Somebody come!"]],
  call: [["എടാ, ഈട ബാ!|Hey, come here!","ഓടി ബാ, ഓടി ബാ!|Come quickly!","ഇത് കണ്ടാ ഇങ്ങള്?|Did you see that?","പോലീസിനെ ബിളിക്ക്!|Call the police!"]],
  won: [["മതി, മതി.|Enough.","ഇനി ബരല്ലേ ഇങ്ങോട്ട്!|Do not come here again!","എണീറ്റ് പോടാ!|Get up and go!"]],
  calm: [["പോട്ടെ, ബിട്ടു.|All right, forget it.","ഇനി ഇങ്ങനെ ചെയ്യല്ലേ കേട്ടാ.|Do not do it again, all right?","ശരി, പോ നീ.|All right, go."]],
  poop: [["ഹ ഹ! തലേല് തൂറി!|Ha ha! Right on the head!","അയ്യേ! പോയി കഴുകിക്കോ.|Ugh! Go and wash.","പണി കിട്ടിയല്ലാ!|You got it!","ഈ മരത്തിന്റെ ചോട്ടില് നിക്കല്ലേ.|Do not stand under this tree.","ഇന്നലെ എനക്കും കിട്ടി.|I got mine yesterday."]],
  milma: [["ചായയാ, സിഗരറ്റാ?|Tea or cigarette?","എന്താ ബേണ്ടേ?|What will it be?","ചൂട് ചായ ഉണ്ട്.|There is hot tea.","ബിസ്ക്കറ്റ് ബേണാ?|Would you like a biscuit?"]],
  cash: [["ജി പേ ഇല്ല, പൈശ താ.|No GPay, give me cash.","ജി പേ ബേണ്ട, ക്യാഷ് മതി.|Not GPay, cash only.","ചില്ലറ ഉണ്ടാ?|Have you got change?","നെറ്റ് ഇല്ല, പൈശ ആയിറ്റ് താ.|No net here, pay in cash."]],
  smoke: [["ഇരിക്ക്, സ്ഥലം ഉണ്ട്.|Sit, there is room.","തീപ്പെട്ടി ഉണ്ടാ?|Got a match?","ഇത് നിർത്തണം എന്ന്ണ്ട്.|I do mean to give this up.","ഒരു ചായ കൂടി പറയട്ടെ?|Shall I order one more tea?"]]
}
export type Topic = keyof typeof shared
export type Mood = 'kind'|'joking'|'worried'|'annoyed'
const moods: Mood[] = ['kind','joking','worried','annoyed']
/** On the screen: what is said, and what it means. */
const shown = (line:string) => line.replace('|',' · ')
const own = (id:string|undefined,topic:Topic) => {
  const lines=id?characters[id]?.own:undefined
  return lines?.[(topic==='shove'||topic==='dare'?'angry':topic) as Own]
}
/** Every line of the game, by topic. The online room only passes on what stands here. */
export const lines = Object.fromEntries((Object.keys(shared) as Topic[]).map(topic=>
  [topic,shared[topic].map(group=>group.map(shown))])) as Record<Topic,string[][]>
export const ownLines = Object.values(characters).flatMap(c=>Object.values(c.own).flat()).map(shown)

export function dialogue(random = Math.random) {
  const last = new Map<string,number>()
  /** `who`: his own words come first. */
  return (topic:Topic, mood:Mood, now:number, who?:string) => {
    const first=(who&&own(who,topic)||[]).map(shown)
    // Keep the meaning even if another speaker used every line in this voice.
    const groups=lines[topic]
    for(let i=-1;i<groups.length;i++){
      const voice=(moods.indexOf(mood)+i+groups.length)%groups.length
      const options=i<0?first:groups[voice], start=Math.floor(random()*options.length)
      for(let j=0;j<options.length;j++){
        const text=options[(start+j)%options.length]
        if(now-(last.get(text)??-Infinity)<60) continue
        last.set(text,now)
        return {text,mood:i<0||groups.length===1?mood:moods[voice]}
      }
    }
    return null // Exhausted by repeated input. Never echo a line.
  }
}
