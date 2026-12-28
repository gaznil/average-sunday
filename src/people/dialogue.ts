import {characters,type Own} from './characters.ts'

// What anybody may say when his own lines (characters.ts) are used up or do not fit. Four groups: kind, joking, worried, annoyed;
// or one group for all. Kannur Malayalam, English behind the bar.
const shared = {
  bump: [
    ["സാരമില്ല, പോയ്ക്കോ.|It is all right, go on.","നിനക്ക് ബേദനിച്ചാ?|Are you hurt?"],
    ["ഡാൻസ് പഠിക്ക്വാ?|Learning to dance?","എന്റെ കാലിന് ടിക്കറ്റ് എടുത്തിനാ?|Got a ticket for my foot?"],
    ["അയ്യോ, എന്റെ കാല്!|Oh, my foot!","ഇപ്പോ ബീണേനെ!|I nearly fell!"],
    ["നോക്കി നടക്കെടാ!|Look where you walk!","റോഡ് നിന്റെ തറവാടാ?|Is this your family's road?"]
  ],
  block: [
    ["ഒന്ന് മാറ്വോ മോനേ?|Would you move a little?","ഞാൻ ഇതിലേ പോട്ടെ.|Let me go this way."],
    ["ഈട പുതിയ ബസ്സ് സ്റ്റോപ്പാ?|Is this a new bus stop?","ഗേറ്റ് പാസ്സ് ബേണാ?|Do I need a pass?"],
    ["ബഴി അടച്ചിനാ?|Is the way closed?","ബസ്സ് പോവും, മാറ്!|I will miss my bus, move!"],
    ["ബഴീന്ന് മാറെടോ!|Get out of the way!","തൂണ് പോലെ നിക്കണ്ട!|Do not stand there like a post!"]
  ],
  horn: [
    ["കേട്ടു കേട്ടു, പോയ്ക്കോ.|I heard you, go on.","ഞാൻ മാറിക്കോളാ.|I will step aside."],
    ["മങ്ങലത്തിന്റെ ബാൻഡാ?|Is it a wedding band?","ഹോണ്‍ ഉണ്ട്, ബ്രേക്ക് ഉണ്ടാ?|There is a horn. Is there a brake?"],
    ["ഉയ്യന്റപ്പാ, പേടിച്ചു!|Oh my, what a fright!","എന്താ, തീ പിടിച്ചിനാ?|What, is there a fire?"],
    ["ചെവി പൊട്ടും, നിർത്തെടാ!|My ears! Stop it!","ഹോണ്‍ നിന്റെ ബായേല് ബെക്ക്!|Put that horn in your own mouth!"]
  ],
  close: [
    ["മെല്ലെ മോനേ, മെല്ലെ.|Slowly, son, slowly.","ബളവാ, നോക്കി പോ.|There is a bend, take care."],
    ["ലിഫ്റ്റ് തര്ന്നാ?|Giving me a lift?","വിമാനം ആണാ ഇത്?|Is this an aeroplane?"],
    ["അയ്യോ, ഇപ്പോ തട്ടിയേനെ!|Oh, you nearly hit me!","ബ്രേക്ക്! ബ്രേക്ക്!|Brake! Brake!"],
    ["ആളെ കൊല്ല്വാ നീ?|Are you trying to kill somebody?","ലൈസൻസ് ഏടന്ന് കിട്ടി?|Where did you get that licence?"]
  ],
  talk: [
    ["എന്തെല്ലാ ബിശേഷം?|How are things?","സുഖല്ലേ?|All well?"],
    ["ഞായറാഴ്ചയും പാച്ചിലാ?|Running about on a Sunday too?","ബഴി തെറ്റിയാ?|Lost your way?"],
    ["എന്തേ, എന്താ പറ്റിയേ?|What is it, what happened?","ആരെയാ നോക്ക്ന്നേ?|Who are you looking for?"],
    ["എന്താ? ബേഗം പറ.|What? Say it quick.","ഇപ്പോ സമയം ഇല്ല.|I have no time now."]
  ],
  tea: [
    ["ആ, ഒരു ചായ ആവാ.|Yes, a tea would be nice.","പഴംപൊരിയും കൂട്ടി കഴിക്ക്.|Have a banana fritter with it."],
    ["പൈശ നീ കൊടുക്ക്വോ?|Are you paying?","രണ്ട് ചായ, ഒരു കഥ.|Two teas and one story."],
    ["ഗ്ലാസ് ചൂടാ, സൂക്ഷിക്ക്.|The glass is hot, careful.","റോഡ് നോക്കി കടക്ക്.|Mind the road when you cross."],
    ["ഇപ്പോ ബേണ്ട.|Not now.","ഞാൻ കുടിച്ചിനി.|I have had mine."]
  ],
  bye: [
    ["പിന്നെ കാണാ!|See you later!","നന്നായി പോ.|Go well."],
    ["പൈശ തരാണ്ട് പോവ്വാ?|Leaving without paying?","നീ ബല്യ തിരക്കുകാരൻ!|What a busy person you are!"],
    ["റോഡ് നോക്കണേ.|Watch the road.","മയ ബരും, ബേഗം പോ.|Rain is coming, go quickly."],
    ["ആ, പോ പോ.|Yes, go, go.","ശരി, എനക്ക് പണി ഉണ്ട്.|Right, I have work to do."]
  ],
  laugh: [["കബഡി കളിക്ക്വാ?|Playing kabaddi?","അത്രേ ഉള്ളൂ നിന്റെ ശക്തി?|Is that all the strength you have?","ചോറ് തിന്നിറ്റ് ബാ!|Eat some rice and come back!","ഇക്കിളി ആക്കല്ലേ!|Do not tickle me!","എന്റെ കൊച്ചുമോൻ ഇതിലും നന്നായി തള്ളും.|My grandson pushes harder than that.","പൊളിച്ചു മോനേ, ഒന്നൂടെ!|Great, son, once more!"]],
  shove: [["എന്താടാ, ചൊറയാ?|What, looking for trouble?","തൊട്ട് കളി ബേണ്ട!|Keep your hands off!","പോടാ തെണ്ടീ!|Get lost, you good-for-nothing!","കയ്യെടുക്കെടാ!|Take your hand away!","ഭ്രാന്താണോ നിനക്ക്?|Are you mad?","മര്യാദക്ക് നിന്നോ!|Behave yourself!"]],
  hold: [["ബിട്, ബിട്! മതി!|Let go, let go! Enough!","രണ്ടാളും നിർത്ത്!|Stop it, both of you!","ഞായറാഴ്ചയായിറ്റ് കലമ്പ് ബേണ്ട!|No fighting on a Sunday!","പോലീസ് ബര്ന്ന്ണ്ട്!|The police are coming!","പോട്ടെ ചെങ്ങായീ, ബിട്ടേക്ക്.|Let it go, friend.","നാട്ടാര് കാണ്ന്ന്ണ്ട്!|Everybody is watching!"]],
  take: [["എടാ, എന്റെ ബണ്ടി!|Hey, my vehicle!","കള്ളൻ! പിടിച്ചോ!|Thief! Catch him!","ഏടയാ കൊണ്ടോന്നേ?|Where are you taking it?","ചോറ് അതിലാ, നിർത്തെടാ!|My lunch is in there, stop!","നിന്നെ ഞാൻ ബിടൂല!|I will not let you get away!","താക്കോല് താടാ!|Give me the keys!"]],
  give: [["ഇനി തൊട്ടാ കാണാ!|Touch it again and you will see!","ബണ്ടിക്ക് ഒന്നും പറ്റീറ്റില്ലല്ലാ?|Nothing broken, I hope?","പെട്രോളിന്റെ പൈശ?|And the money for the petrol?","ചോയിച്ചാ തര്വായിരുന്നു.|You could have asked."]],
  dare: [["ബാടാ, ധൈര്യം ഉണ്ടെങ്കില്!|Come on, if you dare!","ഒന്നൂടെ തൊട്ട് നോക്ക്!|Touch me once more and see!","നിനക്ക് കിട്ടാനുള്ളത് ഞാൻ തരാ!|I will give you what you deserve!","ആരാന്നാ നിന്റെ ബിചാരം?|Who do you think you are?","മോന്ത ഞാൻ തിരിക്കും!|I will turn your face round!"]],
  hit: [["ഇന്നാ പിടിച്ചോ!|Here, take that!","ഇത് പലിശ!|That is the interest!","മതിയായാ?|Had enough?","ഒന്നൂടെ ബേണാ?|Want one more?"]],
  hurt: [["ആഹ്! എന്റമ്മേ!|Ah! Oh mother!","അയ്യോ, നടു പോയി!|Oh, my back!","ഉയ്യന്റപ്പാ!|Oh my!","കൈ, കൈ!|My arm, my arm!","ആരെങ്കിലും പിടിക്കപ്പാ!|Somebody help me up!"]],
  chase: [["നിക്കെടാ ആട!|Stop right there!","പാഞ്ഞിറ്റ് ഏട പോവ്വാ?|Where will you run to?","പിടിച്ചോ ഓനെ!|Catch him!","നിന്നെ ഞാൻ കാണിച്ചു തരാടാ!|I will show you!","കീഞ്ഞ് പായ്ന്നോ, പേടിത്തൊണ്ടാ!|Running off, you coward!"]],
  flee: [["എന്നെ ബിട്! ഞാൻ ഒന്നും ചെയ്തില്ല!|Leave me! I did nothing!","അയ്യോ, രക്ഷിക്കണേ!|Oh, help me!","ഞാൻ പോയി, ഞാൻ പോയി!|I am gone, I am gone!","ഓന് ഭ്രാന്താ!|He is mad!"]],
  call: [["എടാ, എല്ലാരും ഈട ബാ!|Hey, everybody come here!","ഓടി ബാ, ഓൻ അടിക്ക്ന്ന്!|Come quickly, he is hitting me!","സ്റ്റാൻഡിലുള്ളോരെ ബിളിക്ക്!|Call the men from the stand!","ഇതൊന്ന് നോക്കിയേ!|Come and look at this!"]],
  won: [["ഇനി മിണ്ടരുത്!|Not another word!","പോയി മോത്ത് ബെള്ളം ഒയിക്ക്.|Go and pour water on your face.","മതി, പാവം.|Enough, poor thing.","ഇത്രേ ഉള്ളൂ നീ!|That is all you are!"]],
  calm: [["പോട്ടെ, ബിട്ടു.|All right, forget it.","ചായ കുടിക്കാ, കലമ്പ് ബേണ്ട.|Let us have tea, no more quarrel.","ഇനി ആവർത്തിക്കരുത്.|Do not do it again.","പോ, ബീട്ടില് പോ.|Go, go home."]],
  struck: [["എടാ! ആളെ കാണുന്നില്ലേ നിനക്ക്?|Hey! Can you not see a person?","ഇറങ്ങെടാ ബണ്ടീന്ന്!|Get out of that vehicle!","എന്റെ കാല് പോയേനെ!|I nearly lost my leg!","നിക്കെടാ ആട, പോവല്ലേ!|Stop there, do not drive off!","ബണ്ടി ഓടിക്കാൻ അറിയില്ലേല് നടന്ന് പോടാ!|If you cannot drive, walk!"]],
  crash: [["അയ്യോ! ആളെ ഇടിച്ചു!|Oh no! He hit somebody!","ബണ്ടി നിർത്തെടാ!|Stop the vehicle!","എന്തെങ്കിലും പറ്റിയാ?|Are you hurt?","നമ്പറ് നോക്കി ബെച്ചോ!|Note down the number!"]],
  poop: [["ഹ ഹ! തലേല് തൂറി!|Ha ha! Right on the head!","ഭാഗ്യാ മോനേ, ലോട്ടറി എടുക്ക്!|That is luck, son, buy a lottery ticket!","ഈ മരത്തിന്റെ ചോട്ടില് ആരെങ്കിലും നിക്ക്വോ?|Who stands under this tree?","ഷാംപൂ ഫ്രീ!|Free shampoo!","അയ്യേ! തൊടല്ലേ എന്നെ!|Ugh! Do not touch me!","ഇന്നലെ എനക്കും കിട്ടി.|I got mine yesterday.","ബാ, പൈപ്പ് ആടയാ.|Come, the tap is over there."]],
  milma: [["ചായയാ, സിഗരറ്റാ?|Tea or cigarette?","മോനേ, എന്താ ബേണ്ടേ?|What will it be, son?","ചൂട് ചായ, ഇപ്പോ എടുത്തതാ.|Hot tea, just made.","ബിസ്ക്കറ്റും ഉണ്ട് കേട്ടാ.|There are biscuits as well."]],
  cash: [["ജി പേ ഇല്ല മോനേ, പൈശ!|No GPay, son, cash!","ഫോണ് കീശേല് ബെക്ക്, നോട്ട് എടുക്ക്.|Put the phone away, take out a note.","നെറ്റ് ഇല്ല, സ്കാനറ് കേടാ, മൊതലാളിക്ക് ഇഷ്ടും അല്ല.|No net, scanner broken, and the boss hates it.","ചില്ലറ ഉണ്ടാ? അല്ലെങ്കില് മിഠായി തരും.|Got change? If not you get sweets.","ജി പേ കാണിക്കാണ്ട് പോ, ബാക്കി കടക്കാരും ഇല്ല.|Do not show me GPay, none of us take it."]],
  smoke: [["ഇരിക്ക് ചെങ്ങായീ, സ്ഥലം ഉണ്ട്.|Sit, friend, there is room.","തീപ്പെട്ടി ഉണ്ടാ?|Got a match?","ഇത് അവസാനത്തേതാ. എല്ലാ ദിവസും പറയും.|This is my last one. I say so every day.","ഓള് കണ്ടാ കയിഞ്ഞു കാര്യം.|If my wife sees me I am finished.","ഡോക്ടറ് നിർത്താൻ പറഞ്ഞു. ഡോക്ടറ് മാറി.|The doctor said stop. I changed doctors.","ചായേം പൊകേം, ഞായറാഴ്ച കയിഞ്ഞു.|Tea and a smoke, and Sunday is gone."]]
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
