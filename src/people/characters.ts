// Who the people of the junction are, and what each of them says. Written in Kannur Malayalam, English behind the bar.
// Kannur: b for v (ബണ്ടി, ബേണ്ട, ബേഗം), y for zh (മയ, കോയി), ഈട, ആട, ഏട, ഓൻ, ഓള്, ഇങ്ങള്, പീടിയ, പൈശ, കീഞ്ഞ്, പാഞ്ഞ്, കലമ്പ്, പാങ്ങ്.
// The name fits the person: the women who wear a headscarf (bodies 7 and 8 in roster.ts) have Muslim names.
// Annoyance is real, but nothing about religion, caste, sex, looks or origin. The child says nothing.
export type Own='talk'|'tea'|'bye'|'bump'|'angry'
/** `voice`: which recorded voice, how much higher or lower and how much faster than it was recorded. */
export interface Character {name:string;voice:readonly['male'|'female',number,number];own:Partial<Record<Own,readonly string[]>>}
const m=(name:string,pitch:number,speed:number,own:Character['own']):Character=>({name,voice:['male',pitch,speed],own})
const f=(name:string,pitch:number,speed:number,own:Character['own']):Character=>({name,voice:['female',pitch,speed],own})

export const characters:Readonly<Record<string,Character>>={
  'tea seller':m('Raghavettan',.92,1,{
    talk:['ബാ മോനേ, ചായ എടുക്കട്ടെ?|Come, son, shall I pour a tea?','ഇന്ന് മയ പെയ്താ കച്ചോടം പാങ്ങാവും.|If it rains today, business will be good.','ഇരിക്ക്, ബെർതെ നിക്കണ്ട.|Sit, no need to stand around.'],
    tea:['മധുരം കൊറക്കണോ? ഡോക്ടറ് പറഞ്ഞിനാ?|Less sugar? Did the doctor say so?'],bye:['പൈശ പിന്നെ തന്നാ മതി, പോയ്ക്കോ.|Pay me later, off you go.'],
    bump:['ഏയ്, ചൂട് ചായയാ, നോക്ക്!|Hey, hot tea, careful!'],angry:['ഈട കലമ്പ് ബേണ്ട, പോ.|No fighting here, go.']}),
  'tea customer 1':m('Pavithran',.88,.95,{
    talk:['ഉള്ളിക്ക് എന്താ വെല! ചായക്കും കൂട്ടി.|Onions cost what now! Tea went up as well.','ഇന്നത്തെ പത്രം കണ്ടിനാ? ഒന്നും ഇല്ല.|Seen the paper today? Nothing in it.','ഞാൻ ഈട മുപ്പത് കൊല്ലായി ഇരിക്ക്ന്ന്.|I have been sitting here for thirty years.'],
    tea:['ഇത് മൂന്നാമത്തേതാ, ഓളോട് പറയണ്ട.|This is my third. Do not tell my wife.'],bye:['നാളെയും കാണാ, ഈട തന്നെ ഉണ്ടാവും.|See you tomorrow, I will be right here.'],
    bump:['എന്റെ ചായ പോയല്ലാ!|There goes my tea!'],angry:['കണ്ണ് കാണുന്നില്ലേ നിനക്ക്?|Can you not see?']}),
  'tea customer 2':m('Rafeeq',1.06,1.1,{
    talk:['ഇന്നലത്തെ കളി കണ്ടിനാ? എന്തൊരു ഗോളാ!|Saw the match last night? What a goal!','വൈന്നേരം ഗ്രൗണ്ടില് ബാ, ഒരാള് കൊറവാ.|Come to the ground this evening, we are one short.','നീ ഗോളി നിക്ക്വോ? ആരും നിക്ക്ന്നില്ല.|Will you keep goal? Nobody wants to.'],
    tea:['കളി കയിഞ്ഞാ ഒരു ചായ, അതാ രസം.|Tea after the game, that is the best.'],bye:['ബൂട്ട് മറക്കണ്ട കേട്ടാ!|Do not forget your boots!'],
    bump:['എടാ, മെല്ലെ!|Hey, easy!'],angry:['എന്താടാ, അടി ബേണാ?|What, do you want a fight?']}),
  'newspaper reader':m('Narayanan Master',.86,.9,{
    talk:['മിണ്ടാണ്ട് നിക്ക്, ഞാൻ വായിക്ക്വാ.|Quiet please, I am reading.','നീ ഏത് സ്കൂളിലാ പഠിച്ചേ?|Which school did you go to?','ചരമക്കോളം കയിഞ്ഞിറ്റേ ബാക്കി നോക്കൂ.|First the obituaries, then the rest.'],
    tea:['മധുരം ഇല്ലാണ്ട് ഒന്ന് പറ.|Order me one without sugar.'],bye:['ആ, ശരി മോനേ.|All right, son.'],
    bump:['ഏയ്, നോക്കി നടക്ക്.|Hey, look where you walk.'],angry:['മര്യാദക്ക് പെരുമാറ്!|Behave properly!']}),
  'awning conversation 1':m('Sajeevan',.97,1.06,{
    talk:['നീ അറിഞ്ഞിനാ? ഞാൻ പറഞ്ഞൂന്ന് പറയണ്ട.|Have you heard? Do not say it was me.','ഓന്റെ മോള്ടെ മങ്ങലം ഒറപ്പിച്ചു പോലും.|They say his daughter is getting married.','ഈട നടക്ക്ന്നതൊക്കെ ഞാൻ കാണ്ന്ന്ണ്ട്.|I see everything that goes on here.'],
    tea:['ചായ കുടിച്ചോണ്ട് ബാക്കി പറയാ.|I will tell you the rest over tea.'],bye:['ആരോടും പറയല്ലേ കേട്ടാ.|Not a word to anybody.'],
    bump:['എടോ, നോക്കി നടക്ക്!|Hey, look where you walk!'],angry:['ഇത് ഞാൻ എല്ലാരോടും പറയും!|I will tell everybody about this!']}),
  'awning conversation 2':f('Khadeeja',.95,1.02,{
    talk:['ഓൻ പറയ്ന്നത് പാതി ബിശ്വസിച്ചാ മതി.|Believe half of what he says.','മയക്ക് മുമ്പേ തുണി എടുക്കണം.|I must bring in the washing before the rain.','നീ ആരാന്റെ മോനാ? കണ്ട പോലെ ഉണ്ടല്ലാ.|Whose child are you? You look familiar.'],
    tea:['പീടിയേലെ ചായ കൊള്ളൂല, ബീട്ടില് ബാ.|Shop tea is no good, come to our house.'],bye:['അമ്മേനോട് ചോയിച്ചൂന്ന് പറ.|Tell your mother I asked after her.'],
    bump:['ഉയ്യെന്റപ്പാ! മെല്ലെ പോ!|Oh my! Go slowly!'],angry:['നിന്റെ ബീട് ഏടയാ? ഞാൻ ബര്ന്ന്ണ്ട്!|Where do you live? I am coming there!']}),
  'bus queue 1':m('Shyju',1.03,1.16,{
    talk:['ബസ്സ് പോയാ? പോയാ? പറ!|Has the bus gone? Has it? Tell me!','ഇന്നും ലേറ്റാ, മുതലാളി കൊല്ലും.|Late again, the boss will kill me.','അര മണിക്കൂറായി ഈട നിക്ക്ന്ന്.|I have been standing here for half an hour.'],
    tea:['ചായ കുടിച്ചാ ബസ്സ് പോവും, അതാ പതിവ്.|If I have tea the bus goes, always.'],bye:['ബസ്സ് കണ്ടാ കൂക്കണേ!|Shout if you see the bus!'],
    bump:['തള്ളല്ലേ, ക്യൂ ആണ്!|No pushing, there is a queue!'],angry:['മാറെടാ, എനക്ക് സമയം ഇല്ല!|Move, I have no time!']}),
  'bus queue 2':f('Shifana',1.08,1.12,{
    talk:['റീല് എടുക്ക്വാണോ? എന്നെ എടുക്കല്ലേ.|Making a reel? Leave me out of it.','പരീക്ഷയാ നാളെ, ഒന്നും പഠിച്ചിറ്റില്ല.|Exam tomorrow and I have studied nothing.','കോളേജ് ബസ്സ് ഈട നിർത്ത്വോ?|Does the college bus stop here?'],
    tea:['ചായ അല്ല, എനക്ക് ലൈം ജ്യൂസ് മതി.|Not tea, a lime juice for me.'],bye:['ശരി, പിന്നെ കാണാ ട്ടാ.|Okay, see you later.'],
    bump:['അയ്യോ, എന്റെ ഫോണ്!|Oh no, my phone!'],angry:['എന്താ ഈ കാണിക്ക്ന്നേ?|What do you think you are doing?']}),
  'bus queue 3':f('Janaki',.88,.96,{
    talk:['അയില നൂറ്റമ്പതാ ഇന്ന്. കൊള്ളയാ.|Mackerel is 150 today. Robbery.','ഈ സഞ്ചി ഒന്ന് പിടിക്ക്വോ മോനേ?|Will you hold this bag for me, dear?','മുട്ട് ബേദനയാ, മയക്കാലത്ത് കൂടും.|My knee hurts, worse in the rains.'],
    tea:['ചായ ബേണ്ട മോനേ, ചോറ് വെക്കണം.|No tea, dear, I have rice to cook.'],bye:['സൂക്ഷിച്ച് പോണേ മോനേ.|Go carefully, dear.'],
    bump:['അയ്യോ മോനേ, മെല്ലെ!|Oh dear, slowly!'],angry:['ബയസ്സായ ആളെ തള്ള്ന്നാ നീ?|Pushing an old woman, are you?']}),
  'bus queue 4':m('Bineesh',.84,1.04,{
    talk:['ജിമ്മില് പോവാറുണ്ടാ?|Do you go to the gym?','ബസ്സ് ഇനീം ബന്നിറ്റില്ലല്ലാ.|The bus still has not come.','ഇന്ന് ഭയങ്കര ചൂടാ.|It is terribly hot today.'],
    tea:['പാല് മതി, പഞ്ചസാര ബേണ്ട.|Just milk, no sugar.'],bye:['ശരി മോനേ, കാണാ.|Right, see you.'],
    bump:['എന്താടാ, കണ്ടില്ലേ?|What, did you not see me?'],angry:['ബാടാ, നോക്കാ!|Come on then!','ചെപ്പക്കുറ്റിക്ക് ഒന്ന് തരും!|I will give you one on the ear!']}),
  'bus queue 5':m('Ashraf',.95,.98,{
    talk:['ദുബായില് ആണെങ്കില് ബസ്സ് കറക്റ്റ് സമയത്താ.|In Dubai the bus comes on the minute.','ലീവ് പത്ത് ദിവസം കൂടിയേ ഉള്ളൂ.|Only ten days of my leave left.','നാട്ടിലെ മയ, അത് ബേറെ തന്നെയാ.|Rain at home is something else.'],
    tea:['ആടെ ഇതിന് അഞ്ച് ദിർഹമാ!|Over there this costs five dirhams!'],bye:['ദുബായില് ബന്നാ ബിളിക്ക്.|Call me when you come to Dubai.'],
    bump:['ഏയ്, മെല്ലെ ഭായ്!|Hey, easy, bhai!'],angry:['എന്താ നിന്റെ ബിചാരം?|What do you think you are doing?']}),
  'phone call':f('Soumya',1.03,1.14,{
    talk:['ഒരു മിനിറ്റ്, ഫോണിലാ!|One minute, I am on the phone!','ഹലോ? ഹലോ? റേഞ്ച് ഇല്ല ഈട.|Hello? Hello? No signal here.','അല്ലപ്പാ, നിന്നോടല്ല, ഓളോടാ പറഞ്ഞേ.|No, not you, I was talking to her.'],
    tea:['ചായയാ? ഫോണ് കയിയട്ടെ.|Tea? Let me finish this call.'],bye:['ആ, ശരി. ഹലോ? കേക്ക്ന്ന്ണ്ടാ?|Yes, okay. Hello? Can you hear me?'],
    bump:['അയ്യോ, ഫോണ് ബീണേനെ!|Oh, I nearly dropped my phone!'],angry:['എന്താ നിന്റെ പ്രശ്നം?|What is your problem?']}),
  'office guard':m('Balan',.85,.93,{
    talk:['പാസ്സ് ഉണ്ടാ? ഇല്ലെങ്കില് പൊറത്ത് നിക്ക്.|Got a pass? If not, stay outside.','ഞായറാഴ്ച ഓഫീസ് ഇല്ല, നാളെ ബാ.|No office on Sunday, come tomorrow.','പതിനാറ് കൊല്ലായി ഈ ഗേറ്റ് നോക്ക്ന്ന്.|Sixteen years I have watched this gate.'],
    tea:['ഡ്യൂട്ടിയിലാ. ഈട കൊണ്ടത്തന്നാ കുടിക്കാ.|I am on duty. Bring it here and I will drink it.'],bye:['ഗേറ്റ് അടച്ചിറ്റ് പോ.|Close the gate behind you.'],
    bump:['ഏയ്, നോക്കി!|Hey, careful!'],angry:['പൊറത്ത് പോ! ഇപ്പോ പോ!|Out! Go now!']}),
  'shop browser 1':f('Rohini',.97,1.08,{
    talk:['ഇത് ഇരുന്നൂറിന് തര്വോന്ന് ചോയിക്ക്.|Ask if they will give it for two hundred.','ഓണത്തിന് മുമ്പേ പകുതി വെലയാ ഇതിന്.|This was half the price before Onam.','ഈ കളറ് എനക്ക് പാങ്ങ്ണ്ടാ?|Does this colour look nice on me?'],
    tea:['ചായ ബേണ്ട, പോവാൻ ഉണ്ട്.|No tea, I have to go.'],bye:['വേറെ പീടിയ നോക്കട്ടെ.|Let me try another shop.'],
    bump:['തള്ളല്ലേ, തള്ളല്ലേ!|No pushing!'],angry:['മര്യാദ ഇല്ലേ നിനക്ക്?|Have you no manners?']}),
  'shop browser 2':m('Nikhil',1.12,1.18,{
    talk:['ബ്രോ, ചാർജറ് ഉണ്ടാ?|Bro, got a charger?','ഈട റേഞ്ച് കൊറവാ ബ്രോ.|The signal is weak here, bro.','ഈ ഫോണ് എങ്ങനെയുണ്ട്?|What do you think of this phone?'],
    tea:['ബ്രോ പൈശ കൊടുത്താ ഞാൻ റെഡി.|If you pay, bro, I am in.'],bye:['സീൻ ഇല്ല ബ്രോ, പിന്നെ കാണാ.|No worries bro, later.'],
    bump:['ബ്രോ, നോക്കി!|Bro, careful!'],angry:['ബ്രോ, ചൊറയാക്കല്ലേ!|Bro, do not make trouble!']}),
  'apron walker 1':m('Jithin',1.05,1.2,{
    talk:['ഒരു പാർസല് ഉണ്ട്, ലേറ്റായി.|I have a parcel, I am late.','ഈ അഡ്രസ്സ് ഏടയാ, അറിയ്വോ?|Where is this address, do you know?','ഇന്ന് ഓർഡറ് കൂടുതലാ.|There are a lot of orders today.'],
    tea:['ഇപ്പോ ഓട്ടത്തിലാ, പിന്നെ ആവാ.|I am on a run now, later.'],bye:['ശരി ചേട്ടാ, പോട്ടെ.|Right, I am off.'],
    bump:['ചേട്ടാ, പാർസല്!|Brother, the parcel!'],angry:['പാർസല് പൊട്ടിയാ നീ പൈശ തര്വോ?|If it breaks, will you pay?']}),
  'apron walker 2':f('Raseena',1,.98,{
    talk:['നൈറ്റ് ഡ്യൂട്ടി കയിഞ്ഞ് ബര്വാ.|I am coming off night duty.','മയ നനയണ്ട, പനി പിടിക്കും.|Stay out of the rain, you will catch a fever.','നല്ല ക്ഷീണം ഉണ്ടല്ലാ, വെള്ളം കുടിക്ക്.|You look tired, drink some water.'],
    tea:['ആറ് ചായ കുടിച്ചു രാത്രി. മതി.|I had six teas last night. Enough.'],bye:['ഹെൽമറ്റ് ഇടണം കേട്ടാ.|Wear your helmet, all right?'],
    bump:['സാരൂല്ല, ഒന്നും പറ്റീല്ലല്ലാ?|It is all right, you are not hurt?'],angry:['ഇതെന്ത് സ്വഭാവാ?|What kind of behaviour is this?']}),
  'apron walker 3':m('Kunhiraman',.8,.88,{
    talk:['കുരുമുളക് ഉണക്കാൻ ബെയില് ബേണം.|I need sun to dry the pepper.','പണ്ട് ഈട മുഴുവൻ കണ്ടാ മോനേ.|All this used to be paddy field, son.','നാട്ടിലേക്ക് ഒരു ബസ്സേ ഉള്ളൂ.|There is only one bus to my village.'],
    tea:['ചക്കര ചായ കിട്ട്വോ ഈട?|Do they have jaggery tea here?'],bye:['ആ, നന്നായി ബരട്ടെ.|Yes, may all go well with you.'],
    bump:['മെല്ലെ മോനേ, മെല്ലെ.|Slowly, son, slowly.'],angry:['മൂത്തോരെ തള്ള്ന്നാ നീ?|Pushing your elders, are you?']}),
  'apron walker 4':m('Vinod',1,1.12,{
    talk:['എല്ലാ ദിവസോം നടക്കും, ഷുഗറ് ഉണ്ട്.|I walk every day, I have sugar.','പൊറോട്ട നിർത്തി, ഡോക്ടറ് പറഞ്ഞു.|I gave up porotta, the doctor said so.','രാവിലെ നടക്കാൻ പറ്റീല്ല.|I could not walk this morning.'],
    tea:['മധുരം ഇല്ലാണ്ട് ആണെങ്കില് ആവാ.|Yes, if it is without sugar.'],bye:['എന്നാ ഞാൻ നടക്കട്ടെ.|I will walk on then.'],
    bump:['ഏയ്, മെല്ലെ!|Hey, slowly!'],angry:['ബഴീന്ന് മാറെടാ!|Get out of the way!']}),
  'apron walker 5':f('Divya',1.05,1.06,{
    talk:['മോനെ ട്യൂഷന് ആക്കീറ്റ് ബര്വാ.|I just dropped my son at tuition.','ഞായറാഴ്ചയും പണിയാ എനക്ക്.|I work on Sundays too.','നല്ല പഴം ഏട കിട്ടും?|Where can I get good bananas?'],
    tea:['പത്ത് മിനിറ്റ് ഉണ്ട്, വേഗം ആണെങ്കില് ശരി.|I have ten minutes, if it is quick.'],bye:['പോട്ടേ, ചോറ് അടുപ്പത്താ.|I must go, the rice is on the stove.'],
    bump:['അയ്യോ, നോക്കി നടക്ക്!|Oh, look where you walk!'],angry:['നാണം ഇല്ലേ നിനക്ക്?|Are you not ashamed?']}),
  'west walker 1':m('Prasanth',.9,1.02,{
    talk:['രാത്രി തെയ്യം ഉണ്ട്, ബര്ന്നാ?|There is a theyyam tonight, coming?','ചെണ്ട കൊട്ടി കൈ പോയി.|My hands are gone from drumming.','കേട്ടോ? അത് ഞങ്ങളെ മേളാ.|Hear that? That is our drumming.'],
    tea:['കട്ടൻ മതി, രാത്രി ഉറക്കം ഇല്ല.|Black tea, there is no sleep tonight.'],bye:['പുലർച്ചെ നാല് മണിക്ക് കാണാ!|See you at four in the morning!'],
    bump:['എടാ, എന്റെ കൈ!|Hey, my hand!'],angry:['എന്താടാ, പ്രശ്നം ഉണ്ടാക്ക്വാ?|What, are you making trouble?']}),
  'west walker 2':f('Jameela Teacher',.92,.94,{
    talk:['നീ എന്റെ ക്ലാസില് ഉണ്ടായിരുന്നില്ലേ?|Were you not in my class?','ഇപ്പോ എന്താ ചെയ്യ്ന്നേ?|What do you do now?','ബീട്ടില് എല്ലാർക്കും സുഖല്ലേ?|Is everybody well at home?'],
    tea:['ആ, ഒരു ചായ കുടിക്കാ.|Yes, let us have a tea.'],bye:['ശരി മോനേ, നന്നായി ബരട്ടെ.|Right, dear, all the best.'],
    bump:['നോക്കി നടക്ക് മോനേ.|Look where you walk, dear.'],angry:['ഇങ്ങനെയാ പെരുമാറ്ന്നേ?|Is this how you behave?']}),
  'bus pavement walker 1':m('Santhosh',.94,1.05,{
    talk:['ഓട്ടോ ബേണാ? ഇന്ന് ഞാൻ ലീവാ.|Need an auto? I am off today.','മീറ്റർ ഇട്ടാ മൊതലാവൂല മോനേ.|With the meter on it does not pay, son.','ആ റോട്ടില് കുഴിയാ, നോക്കി പോ.|That road is all holes, take care.'],
    tea:['സ്റ്റാൻഡിലെ ചായ, അതാ ചായ.|Tea at the stand, that is tea.'],bye:['ഓട്ടം ഉണ്ടെങ്കില് ബിളിക്ക്.|Call if you need a ride.'],
    bump:['എടോ, നോക്കി!|Hey, careful!'],angry:['സ്റ്റാൻഡിലെ ആള്ക്കാരെ ബിളിക്കണാ?|Shall I call the men from the stand?']}),
  'bus pavement walker 2':f('Fathima',1.02,1.04,{
    talk:['ബിരിയാണീന്റെ മണം, കിട്ട്ന്നില്ലേ?|Biriyani, can you smell it?','മോള്ക്ക് ചെരിപ്പ് ബാങ്ങണം.|I need to buy slippers for my girl.','തലശ്ശേരി ബസ്സ് ഏടയാ നിർത്ത്വാ?|Where does the Thalassery bus stop?'],
    tea:['ചായേന്റെ കൂടെ ഉന്നക്കായ ഉണ്ടെങ്കില് ബരാ.|I will come if there is unnakkaya with it.'],bye:['അസ്സലായി, പോട്ടേ എന്നാ.|Lovely, I will be off then.'],
    bump:['എന്റുമ്മാ! പേടിച്ചു പോയി!|Oh mother! You scared me!'],angry:['എന്ത് പണിയാ ഇത്?|What was that for?']}),
  'bus pavement walker 3':m('Chandran',.89,1,{
    talk:['നാളെയാ നറുക്കെടുപ്പ്, ടിക്കറ്റ് ബേണാ?|The draw is tomorrow, want a ticket?','ഒരു ടിക്കറ്റ് എടുക്ക് മോനേ.|Take a ticket, son.','ഒരു കോടിയാ ഒന്നാം സമ്മാനം.|The first prize is one crore.'],
    tea:['ആ, ബാ, ഒന്ന് കുടിക്കാ.|Yes, come, let us have one.'],bye:['ഒന്ന് എടുത്തിറ്റ് പോ.|Take one before you go.'],
    bump:['അയ്യോ, എന്റെ ടിക്കറ്റ്!|Oh, my tickets!'],angry:['പോടാ ആടുന്ന്!|Get away from here!']}),
  'crossing family 1':m('Shameer',.98,1,{
    talk:['കുട്ടി ഉണ്ട് കൂടെ, മെല്ലെ.|We have a child with us, gently.','ഐസ്ക്രീം ബാങ്ങിക്കൊടുത്തേ പറ്റൂ പോലും.|I hear I have no choice but to buy ice cream.','പയ്യാമ്പലം പോവാൻ ഏതാ ബസ്സ്?|Which bus goes to Payyambalam beach?'],
    tea:['റോഡ് കടന്നിറ്റ് നോക്കാ.|Let us cross the road first.'],bye:['ബാ, ബേഗം കടക്ക്!|Come, cross quickly!'],
    bump:['കുട്ടി ഉണ്ട്, നോക്ക്!|There is a child, careful!'],angry:['കുട്ടി ഉള്ളത് കണ്ടൂടേ?|Can you not see there is a child?']}),
  'crossing family 2':f('Shahana',1.04,1.03,{
    talk:['ഇങ്ങേര് ബഴി ചോയിക്കൂല, ഞാൻ ചോയിക്കാ.|He never asks the way, so I will.','കടല് കാണണം പോലും ഓള്ക്ക്.|She wants to see the sea.','ഒരു ഫോട്ടോ എടുത്ത് തര്വോ?|Would you take a photo of us?'],
    tea:['കുട്ടിക്ക് ബിസ്ക്കറ്റ് കിട്ട്യാ മതി.|A biscuit for the child will do.'],bye:['താങ്ക്സ് ട്ടാ!|Thanks, really!'],
    bump:['അയ്യോ, മോളേ, കൈ പിടിക്ക്!|Oh, hold my hand, dear!'],angry:['പോലീസിനെ ബിളിക്കണാ ഞാൻ?|Shall I call the police?']}),
  driver:m('Suresh',.93,1.08,{
    talk:['ഏട പോണം?|Where to?'],bump:['ഏയ്, ബണ്ടീല് തൊടല്ലേ!|Hey, hands off the vehicle!'],angry:['എന്റെ ബണ്ടിയാ അത്, കീയ്!|That is my vehicle, get out!']}),
  // In the tea shop.
  'hotel maker':m('Dineshan',.95,1.04,{}),'hotel guest':m('Hotel guest',1.02,1.04,{}),
  // At the blue shop, not on the street list.
  milma:m('Milma Babu',.96,1.04,{
    talk:['ചായയാ, സിഗരറ്റാ? ബേഗം പറ.|Tea or cigarette? Say it quick.']}),
}
