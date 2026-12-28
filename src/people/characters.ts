// Who the people of the junction are, and what each of them says. Written in Kannur Malayalam, English behind the bar.
// Kannur: b for v (ബണ്ടി, ബേണ്ട, ബേഗം), y for zh (മയ, കോയി), ഈട, ആട, ഏട, ഓൻ, ഓള്, ഇങ്ങള്, പീടിയ, പൈശ, കീഞ്ഞ്, പാഞ്ഞ്, കലമ്പ്, പാങ്ങ്.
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
    bump:['ഏയ്, ചൂട് ചായ! പൊള്ളും!|Hey, hot tea! You will get burnt!'],angry:['പീടിയേന്റെ മുമ്പിന്ന് കലമ്പ് ബേണ്ട!|No quarrels in front of my shop!']}),
  'tea customer 1':m('Pavithran',.88,.95,{
    talk:['ഉള്ളിക്ക് എന്താ വെല! ചായക്കും കൂട്ടി.|Onions cost what now! Tea went up as well.','ഇന്നത്തെ പത്രം കണ്ടിനാ? ഒന്നും ഇല്ല.|Seen the paper today? Nothing in it.','ഞാൻ ഈട മുപ്പത് കൊല്ലായി ഇരിക്ക്ന്ന്.|I have been sitting here for thirty years.'],
    tea:['ഇത് മൂന്നാമത്തേതാ, ഓളോട് പറയണ്ട.|This is my third. Do not tell my wife.'],bye:['നാളെയും കാണാ, ഈട തന്നെ ഉണ്ടാവും.|See you tomorrow, I will be right here.'],
    bump:['ചായ പോയല്ലോ ചെങ്ങായീ!|There goes my tea, my friend!'],angry:['കണ്ണ് കാണുന്നില്ലേ നിനക്ക്?|Can you not see?']}),
  'tea customer 2':m('Rafeeq',1.06,1.1,{
    talk:['ഇന്നലത്തെ കളി കണ്ടിനാ? എന്തൊരു ഗോളാ!|Saw the match last night? What a goal!','വൈന്നേരം ഗ്രൗണ്ടില് ബാ, ഒരാള് കൊറവാ.|Come to the ground this evening, we are one short.','നീ ഗോളി നിക്ക്വോ? ആരും നിക്ക്ന്നില്ല.|Will you keep goal? Nobody wants to.'],
    tea:['കളി കയിഞ്ഞാ ഒരു ചായ, അതാ രസം.|Tea after the game, that is the best.'],bye:['ബൂട്ട് മറക്കണ്ട കേട്ടാ!|Do not forget your boots!'],
    bump:['ഫൗള്! ഫൗള്! റഫറി ഏട?|Foul! Foul! Where is the referee?'],angry:['ചുവപ്പ് കാർഡ് തരും ഞാൻ, പോടാ!|I will give you a red card, get lost!']}),
  'newspaper reader':m('Narayanan Master',.86,.9,{
    talk:['മിണ്ടാണ്ട് നിക്ക്, ഞാൻ വായിക്ക്വാ.|Quiet please, I am reading.','നീ ഏത് സ്കൂളിലാ പഠിച്ചേ?|Which school did you go to?','ചരമക്കോളം കയിഞ്ഞിറ്റേ ബാക്കി നോക്കൂ.|First the obituaries, then the rest.'],
    tea:['പഠിപ്പിക്കുമ്പോ ചായ ഇല്ല, അതാ നിയമം.|No tea while teaching, that is the rule.'],bye:['പോയി നാലക്ഷരം പഠിക്ക്.|Go and learn something.'],
    bump:['പത്രം കീറിയാ പൈശ തരണം!|Tear my paper and you pay for it!'],angry:['ക്ലാസിന് പൊറത്ത് പോടാ!|Get out of my class!']}),
  'awning conversation 1':m('Sajeevan',.97,1.06,{
    talk:['നീ അറിഞ്ഞിനാ? ഞാൻ പറഞ്ഞൂന്ന് പറയണ്ട.|Have you heard? Do not say it was me.','ഓന്റെ മോള്ടെ മങ്ങലം ഒറപ്പിച്ചു പോലും.|They say his daughter is getting married.','ഈട നടക്ക്ന്നതൊക്കെ ഞാൻ കാണ്ന്ന്ണ്ട്.|I see everything that goes on here.'],
    tea:['ചായ കുടിച്ചോണ്ട് ബാക്കി പറയാ.|I will tell you the rest over tea.'],bye:['ആരോടും പറയല്ലേ കേട്ടാ.|Not a word to anybody.'],
    bump:['കഥ പറയുമ്പോ ഇടിക്കല്ലപ്പാ!|Do not bump a man in the middle of his story!'],angry:['നിന്റെ കാര്യം ഞാൻ നാട്ടില് പാട്ടാക്കും!|The whole town will hear about you!']}),
  'awning conversation 2':f('Leela',.95,1.02,{
    talk:['ഓൻ പറയ്ന്നത് പാതി ബിശ്വസിച്ചാ മതി.|Believe half of what he says.','മയക്ക് മുമ്പേ തുണി എടുക്കണം.|I must bring in the washing before the rain.','നീ ആരാന്റെ മോനാ? കണ്ട പോലെ ഉണ്ടല്ലാ.|Whose child are you? You look familiar.'],
    tea:['പീടിയേലെ ചായ കൊള്ളൂല, ബീട്ടില് ബാ.|Shop tea is no good, come to our house.'],bye:['അമ്മേനോട് ചോയിച്ചൂന്ന് പറ.|Tell your mother I asked after her.'],
    bump:['ഉയ്യെന്റപ്പാ! മെല്ലെ പോ!|Oh my! Go slowly!'],angry:['നിന്റെ അമ്മേനെ ഞാൻ കാണട്ടെ!|Wait till I see your mother!']}),
  'bus queue 1':m('Shyju',1.03,1.16,{
    talk:['ബസ്സ് പോയാ? പോയാ? പറ!|Has the bus gone? Has it? Tell me!','ഇന്നും ലേറ്റാ, മുതലാളി കൊല്ലും.|Late again, the boss will kill me.','അര മണിക്കൂറായി ഈട നിക്ക്ന്ന്.|I have been standing here for half an hour.'],
    tea:['ചായ കുടിച്ചാ ബസ്സ് പോവും, അതാ പതിവ്.|If I have tea the bus goes, always.'],bye:['ബസ്സ് കണ്ടാ കൂക്കണേ!|Shout if you see the bus!'],
    bump:['ക്യൂവില് നിക്ക് ചെങ്ങായീ!|Stand in line, friend!'],angry:['എനക്ക് സമയം ഇല്ല, മാറ് അങ്ങോട്ട്!|I have no time, move it!']}),
  'bus queue 2':f('Anjali',1.08,1.12,{
    talk:['റീല് എടുക്ക്വാണോ? എന്നെ എടുക്കല്ലേ.|Making a reel? Leave me out of it.','പരീക്ഷയാ നാളെ, ഒന്നും പഠിച്ചിറ്റില്ല.|Exam tomorrow and I have studied nothing.','കോളേജ് ബസ്സ് ഈട നിർത്ത്വോ?|Does the college bus stop here?'],
    tea:['ചായ അല്ല, എനക്ക് ലൈം ജ്യൂസ് മതി.|Not tea, a lime juice for me.'],bye:['ശരി, പിന്നെ കാണാ ട്ടാ.|Okay, see you later.'],
    bump:['അയ്യോ, എന്റെ ഫോണ്!|Oh no, my phone!'],angry:['ഞാൻ വീഡിയോ എടുക്കും കേട്ടാ!|I am going to film this!']}),
  'bus queue 3':f('Janaki',.88,.96,{
    talk:['അയില നൂറ്റമ്പതാ ഇന്ന്. കൊള്ളയാ.|Mackerel is 150 today. Robbery.','ഈ സഞ്ചി ഒന്ന് പിടിക്ക്വോ മോനേ?|Will you hold this bag for me, dear?','മുട്ട് ബേദനയാ, മയക്കാലത്ത് കൂടും.|My knee hurts, worse in the rains.'],
    tea:['ചായ ബേണ്ട മോനേ, ചോറ് വെക്കണം.|No tea, dear, I have rice to cook.'],bye:['സൂക്ഷിച്ച് പോണേ മോനേ.|Go carefully, dear.'],
    bump:['മീൻ സഞ്ചിയാ! നാറും നിനക്ക്!|That is my fish bag! You will stink!'],angry:['ഈ കൊട കൊണ്ട് ഒന്ന് തരും ഞാൻ!|You will get one with this umbrella!']}),
  'bus queue 4':m('Bineesh',.84,1.04,{
    talk:['ജിമ്മില് പോവാറുണ്ടാ? കണ്ടാ തോന്നൂല.|You go to the gym? It does not show.','നോക്ക്, ഇന്ന് നൂറ് കിലോ പൊക്കി.|Look, I lifted a hundred kilos today.','ആരോടും ബഴക്കിന് പോവൂല, പക്ഷേ ബന്നാ ബിടൂല.|I start no fights. But I finish them.'],
    tea:['പാല് മതി, പഞ്ചസാര ബേണ്ട.|Just milk, no sugar.'],bye:['മൊട്ട തിന്ന്, നന്നാവും.|Eat eggs, it helps.'],
    bump:['ആരോടാ കളിക്ക്ന്നേന്ന് അറിയ്വാ?|Do you know who you are playing with?'],angry:['ബാടാ, ഒന്ന് നോക്കാ!|Come on then, let us see!','ചെപ്പക്കുറ്റിക്ക് ഒന്ന് തരും!|I will give you one on the ear!']}),
  'bus queue 5':m('Ashraf',.95,.98,{
    talk:['ദുബായില് ആണെങ്കില് ബസ്സ് കറക്റ്റ് സമയത്താ.|In Dubai the bus comes on the minute.','ലീവ് പത്ത് ദിവസം കൂടിയേ ഉള്ളൂ.|Only ten days of my leave left.','നാട്ടിലെ മയ, അത് ബേറെ തന്നെയാ.|Rain at home is something else.'],
    tea:['ആടെ ഇതിന് അഞ്ച് ദിർഹമാ!|Over there this costs five dirhams!'],bye:['ദുബായില് ബന്നാ ബിളിക്ക്.|Call me when you come to Dubai.'],
    bump:['ഹബീബീ, മെല്ലെ!|Habibi, slowly!'],angry:['ആട ആയിരുന്നെങ്കില് ഫൈനാ നിനക്ക്!|Over there you would be fined for that!']}),
  'phone call':f('Soumya',1.03,1.14,{
    talk:['ഒരു മിനിറ്റ്, ഫോണിലാ!|One minute, I am on the phone!','ഹലോ? ഹലോ? റേഞ്ച് ഇല്ല ഈട.|Hello? Hello? No signal here.','അല്ലപ്പാ, നിന്നോടല്ല, ഓളോടാ പറഞ്ഞേ.|No, not you, I was talking to her.'],
    tea:['ചായയാ? ഫോണ് കയിയട്ടെ.|Tea? Let me finish this call.'],bye:['ആ, ശരി. ഹലോ? കേക്ക്ന്ന്ണ്ടാ?|Yes, okay. Hello? Can you hear me?'],
    bump:['അയ്യോ, കട്ടായി പോയി!|Oh no, I got cut off!'],angry:['എന്താ നിന്റെ പ്രശ്നം?|What is your problem?']}),
  'office guard':m('Balan',.85,.93,{
    talk:['പാസ്സ് ഉണ്ടാ? ഇല്ലെങ്കില് പൊറത്ത് നിക്ക്.|Got a pass? If not, stay outside.','ഞായറാഴ്ച ഓഫീസ് ഇല്ല, നാളെ ബാ.|No office on Sunday, come tomorrow.','പതിനാറ് കൊല്ലായി ഈ ഗേറ്റ് നോക്ക്ന്ന്.|Sixteen years I have watched this gate.'],
    tea:['ഡ്യൂട്ടിയിലാ. ഈട കൊണ്ടത്തന്നാ കുടിക്കാ.|I am on duty. Bring it here and I will drink it.'],bye:['ഗേറ്റ് അടച്ചിറ്റ് പോ.|Close the gate behind you.'],
    bump:['നിക്ക് ആട! ഏടയാ പോന്നേ?|Stop there! Where are you going?'],angry:['ബിസില് അടിക്കും ഞാൻ!|I will blow the whistle!']}),
  'shop browser 1':f('Rohini',.97,1.08,{
    talk:['ഇത് ഇരുന്നൂറിന് തര്വോന്ന് ചോയിക്ക്.|Ask if they will give it for two hundred.','ഓണത്തിന് മുമ്പേ പകുതി വെലയാ ഇതിന്.|This was half the price before Onam.','ഈ കളറ് എനക്ക് പാങ്ങ്ണ്ടാ?|Does this colour look nice on me?'],
    tea:['ചായക്കും ഡിസ്കൗണ്ട് ഉണ്ടാ?|Is there a discount on tea too?'],bye:['വേറെ പീടിയ നോക്കട്ടെ.|Let me try another shop.'],
    bump:['തള്ളണ്ട, സാധനം തീരൂല!|No pushing, they will not run out!'],angry:['മര്യാദ ഇല്ലേ നിനക്ക്?|Have you no manners?']}),
  'shop browser 2':m('Nikhil',1.12,1.18,{
    talk:['ബ്രോ, ചാർജറ് ഉണ്ടാ? മൂന്ന് ശതമാനേ ഉള്ളൂ.|Bro, got a charger? I am at three per cent.','ഗെയിമിലാ, മിണ്ടല്ലേ, മിണ്ടല്ലേ!|In a game, do not talk, do not talk!','ഈ ഫോണ് ഇ എം ഐ ആണ്, തൊടല്ലേ.|This phone is on instalments, do not touch.'],
    tea:['ബ്രോ പൈശ കൊടുത്താ ഞാൻ റെഡി.|If you pay, bro, I am in.'],bye:['സീൻ ഇല്ല ബ്രോ, പിന്നെ കാണാ.|No worries bro, later.'],
    bump:['ബ്രോ! ചത്തു പോയി ഞാൻ ഗെയിമില്!|Bro! I just died in the game!'],angry:['ബ്രോ, ചൊറയാക്കല്ലേ!|Bro, do not make trouble!']}),
  'apron walker 1':m('Jithin',1.05,1.2,{
    talk:['പാർസല് ആണ്, ആറ് മിനിറ്റേ ഉള്ളൂ!|It is a parcel, I have six minutes!','ഈ അഡ്രസ്സ് ഏടയാ, അറിയ്വോ?|Where is this address, do you know?','വൺ സ്റ്റാർ തന്നാ എന്റെ പണി പോവും.|One star and I lose my job.'],
    tea:['ചായയും കൊണ്ടോവണാ? ആപ്പില് ഇട്.|Deliver tea too? Put it in the app.'],bye:['ഫൈവ് സ്റ്റാർ തരണേ!|Give me five stars!'],
    bump:['സാധനം പൊട്ടും ചേട്ടാ!|That is fragile, brother!'],angry:['പൈശ നീ കൊടുക്ക്വോ? പോടാ!|Will you pay for it? Get lost!']}),
  'apron walker 2':f('Sindhu',1,.98,{
    talk:['നൈറ്റ് ഡ്യൂട്ടി കയിഞ്ഞ് ബര്വാ.|I am coming off night duty.','മയ നനയണ്ട, പനി പിടിക്കും.|Stay out of the rain, you will catch a fever.','നല്ല ക്ഷീണം ഉണ്ടല്ലാ, വെള്ളം കുടിക്ക്.|You look tired, drink some water.'],
    tea:['ആറ് ചായ കുടിച്ചു രാത്രി. മതി.|I had six teas last night. Enough.'],bye:['ഹെൽമറ്റ് ഇടണം കേട്ടാ.|Wear your helmet, all right?'],
    bump:['നിനക്ക് ബേദനിച്ചാ?|Did you hurt yourself?'],angry:['ആശുപത്രീല് എത്തും നീ, നോക്കിക്കോ!|You will end up in hospital, watch it!']}),
  'apron walker 3':m('Kunhiraman',.8,.88,{
    talk:['കുരുമുളക് ഉണക്കാൻ ബെയില് ബേണം.|I need sun to dry the pepper.','പണ്ട് ഈട മുഴുവൻ കണ്ടാ മോനേ.|All this used to be paddy field, son.','നാട്ടിലേക്ക് ഒരു ബസ്സേ ഉള്ളൂ.|There is only one bus to my village.'],
    tea:['ചക്കര ചായ കിട്ട്വോ ഈട?|Do they have jaggery tea here?'],bye:['ആ, നന്നായി ബരട്ടെ.|Yes, may all go well with you.'],
    bump:['മെല്ലെ മോനേ, വയസ്സായി എനക്ക്.|Slowly, son, I am old.'],angry:['മൂത്തോരെ തള്ള്വാ? കഴുതേ!|Pushing your elders? You donkey!']}),
  'apron walker 4':m('Vinod',1,1.12,{
    talk:['നടന്നോണ്ട് പറ, ഹാർട്ട് റേറ്റ് താഴും.|Walk while you talk, my heart rate drops.','പതിനായിരം സ്റ്റെപ്പ്, അതാ ലക്ഷ്യം.|Ten thousand steps, that is the goal.','ഇന്ന് പൊറോട്ട ഇല്ല. ഒന്ന് മാത്രം.|No porotta today. Just one.'],
    tea:['പഴംപൊരി ഇല്ലാതെ ആണെങ്കില് ബരാ.|I will come if there are no fritters.'],bye:['ഇനി നാലായിരം സ്റ്റെപ്പ് ബാക്കി!|Four thousand steps to go!'],
    bump:['വാച്ച് നിന്ന് പോയല്ലാ!|My watch has stopped counting!'],angry:['ബഴീന്ന് മാറ്, ഇല്ലെങ്കില് മാറ്റും!|Out of the way or I will move you!']}),
  'apron walker 5':f('Divya',1.05,1.06,{
    talk:['മോനെ ട്യൂഷന് ആക്കീറ്റ് ബര്വാ.|I just dropped my son at tuition.','ഞായറാഴ്ചയും പണിയാ എനക്ക്.|I work on Sundays too.','നല്ല പഴം ഏട കിട്ടും?|Where can I get good bananas?'],
    tea:['പത്ത് മിനിറ്റ് ഉണ്ട്, വേഗം ആണെങ്കില് ശരി.|I have ten minutes, if it is quick.'],bye:['പോട്ടേ, ചോറ് അടുപ്പത്താ.|I must go, the rice is on the stove.'],
    bump:['കൊട കണ്ണില് കൊള്ളും, നോക്ക്!|Mind the umbrella, your eye!'],angry:['നാണം ഇല്ലേ നിനക്ക്?|Are you not ashamed?']}),
  'west walker 1':m('Prasanth',.9,1.02,{
    talk:['രാത്രി തെയ്യം ഉണ്ട്, ബര്ന്നാ?|There is a theyyam tonight, coming?','ചെണ്ട കൊട്ടി കൈ പോയി.|My hands are gone from drumming.','കേട്ടോ? അത് ഞങ്ങളെ മേളാ.|Hear that? That is our drumming.'],
    tea:['കട്ടൻ മതി, രാത്രി ഉറക്കം ഇല്ല.|Black tea, there is no sleep tonight.'],bye:['പുലർച്ചെ നാല് മണിക്ക് കാണാ!|See you at four in the morning!'],
    bump:['കൈ സൂക്ഷിക്കണം, കൊട്ടാൻ ഉള്ളതാ!|Mind my hands, I drum with them!'],angry:['ചെണ്ട പോലെ കൊട്ടും നിന്നെ!|I will play you like a drum!']}),
  'west walker 2':f('Usha Teacher',.92,.94,{
    talk:['നീ എന്റെ ക്ലാസില് ഉണ്ടായിരുന്നില്ലേ?|Were you not in my class?','ഹോംവർക്ക് ചെയ്തിനാ? തമാശയാ.|Done your homework? Just joking.','നേരെ നിക്ക്. ആ, അങ്ങനെ.|Stand up straight. Yes, like that.'],
    tea:['സ്റ്റാഫ് റൂമിലെ ചായേനേക്കാളും നല്ലതാ.|Better than the staff room tea.'],bye:['നന്നായി പഠിക്കണം കേട്ടോ.|Study well, all right?'],
    bump:['വരിയായി നടക്ക്!|Walk in a line!'],angry:['അച്ഛനെ കൂട്ടീറ്റ് ബന്നാ മതി ഇനി!|Do not come back without your father!']}),
  'bus pavement walker 1':m('Santhosh',.94,1.05,{
    talk:['ഓട്ടോ ബേണാ? ഇന്ന് ഞാൻ ലീവാ.|Need an auto? I am off today.','മീറ്റർ ഇട്ടാ മൊതലാവൂല മോനേ.|With the meter on it does not pay, son.','ആ റോട്ടില് കുഴിയാ, നോക്കി പോ.|That road is all holes, take care.'],
    tea:['സ്റ്റാൻഡിലെ ചായ, അതാ ചായ.|Tea at the stand, that is tea.'],bye:['ഓട്ടം ഉണ്ടെങ്കില് ബിളിക്ക്.|Call if you need a ride.'],
    bump:['ഹോണടിച്ചൂടേ നിനക്ക്?|Could you not honk?'],angry:['സ്റ്റാൻഡിലെ ആള്ക്കാരെ ബിളിക്കണാ?|Shall I call the men from the stand?']}),
  'bus pavement walker 2':f('Fathima',1.02,1.04,{
    talk:['ബിരിയാണീന്റെ മണം, കിട്ട്ന്നില്ലേ?|Biriyani, can you smell it?','മോള്ക്ക് ചെരിപ്പ് ബാങ്ങണം.|I need to buy slippers for my girl.','തലശ്ശേരി ബസ്സ് ഏടയാ നിർത്ത്വാ?|Where does the Thalassery bus stop?'],
    tea:['ചായേന്റെ കൂടെ ഉന്നക്കായ ഉണ്ടെങ്കില് ബരാ.|I will come if there is unnakkaya with it.'],bye:['അസ്സലായി, പോട്ടേ എന്നാ.|Lovely, I will be off then.'],
    bump:['എന്റുമ്മാ! പേടിച്ചു പോയി!|Oh mother! You scared me!'],angry:['നടക്കാൻ അറിയില്ലേ നിനക്ക്?|Do you not know how to walk?']}),
  'bus pavement walker 3':m('Chandran',.89,1,{
    talk:['ലോട്ടറി! നാളെയാ നറുക്കെടുപ്പ്!|Lottery! The draw is tomorrow!','നിന്റെ മോന്ത കണ്ടാ അറിയാ, ഭാഗ്യം ഉണ്ട്.|I can tell from your face, you are lucky.','ഒരു കോടിയാ മോനേ, ഒരു കോടി!|One crore, son, one crore!'],
    tea:['അടിച്ചാ നിനക്ക് ചായ എന്റെ ബക.|If I win, your tea is on me.'],bye:['നാളെ നീ ലക്ഷപ്രഭുവാ, നോക്കിക്കോ.|Tomorrow you will be rich, you will see.'],
    bump:['ടിക്കറ്റ് പാറി പോവും!|My tickets will fly away!'],angry:['നിനക്ക് ഒരിക്കലും അടിക്കൂല!|You will never win anything!']}),
  'crossing family 1':m('Manoj',.98,1,{
    talk:['കുട്ടി ഉണ്ട് കൂടെ, മെല്ലെ.|We have a child with us, gently.','ഐസ്ക്രീം ബാങ്ങിക്കൊടുത്തേ പറ്റൂ പോലും.|I hear I have no choice but to buy ice cream.','പയ്യാമ്പലം പോവാൻ ഏതാ ബസ്സ്?|Which bus goes to Payyambalam beach?'],
    tea:['റോഡ് കടന്നിറ്റ് നോക്കാ.|Let us cross the road first.'],bye:['ബാ, ബേഗം കടക്ക്!|Come, cross quickly!'],
    bump:['കുട്ടീന്റെ മേത്ത് തട്ടല്ലേ!|Do not knock into the child!'],angry:['കുട്ടികളെ മുമ്പിന്നാ കളി?|You do this in front of children?']}),
  'crossing family 2':f('Reshma',1.04,1.03,{
    talk:['ഇങ്ങേര് ബഴി ചോയിക്കൂല, ഞാൻ ചോയിക്കാ.|He never asks the way, so I will.','കടല് കാണണം പോലും ഓള്ക്ക്.|She wants to see the sea.','ഒരു ഫോട്ടോ എടുത്ത് തര്വോ?|Would you take a photo of us?'],
    tea:['കുട്ടിക്ക് ബിസ്ക്കറ്റ് കിട്ട്യാ മതി.|A biscuit for the child will do.'],bye:['താങ്ക്സ് ട്ടാ!|Thanks, really!'],
    bump:['അയ്യോ, മോളേ, കൈ പിടിക്ക്!|Oh, hold my hand, dear!'],angry:['പോലീസിനെ ബിളിക്കണാ ഞാൻ?|Shall I call the police?']}),
  driver:m('Suresh',.93,1.08,{
    talk:['ഏട പോണം?|Where to?'],bump:['ഏയ്, ബണ്ടീല് തൊടല്ലേ!|Hey, hands off the vehicle!'],angry:['എന്റെ ബണ്ടിയാ അത്, കീയ്!|That is my vehicle, get out!']}),
  // At the blue shop, not on the street list.
  milma:m('Milma Babu',.96,1.04,{
    talk:['ചായയാ, സിഗരറ്റാ? ബേഗം പറ.|Tea or cigarette? Say it quick.']}),
}
