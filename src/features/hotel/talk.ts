export type Speaker = 'maker' | 'guest'
export interface ShortLine {
  readonly speaker: Speaker
  readonly ml: string
  readonly en: string
}

export const SPEAKER_LABEL = {maker:'Tea maker', guest:'Guest'}

const exchanges: ShortLine[][] = [
  [
    {speaker:'guest', ml:'മഴ തോരാൻ കയറിയതാ.', en:'I came in to wait out the rain.'},
    {speaker:'maker', ml:'ഇത് മൂന്നാമത്തെ ചായയല്ലേ?', en:'Isn’t that your third tea?'},
    {speaker:'guest', ml:'മഴയ്ക്ക് എന്താ ഇത്ര തിരക്ക്?', en:'Why rush the rain?'},
  ],
  [
    {speaker:'guest', ml:'ഞായറാഴ്ച അലാറം വെക്കാറില്ല.', en:'No alarm for me on Sundays.'},
    {speaker:'maker', ml:'പിന്നെ എങ്ങനെ ഇത്ര നേരത്തേ എത്തി?', en:'How did you get here so early?'},
    {speaker:'guest', ml:'പഴംപൊരിയുടെ മണം കിട്ടി!', en:'I could smell the fritters!'},
  ],
  [
    {speaker:'guest', ml:'പാലിന് പിന്നെയും വില കൂടിയല്ലേ?', en:'Milk’s gone up again, hasn’t it?'},
    {speaker:'maker', ml:'ഇവിടെ ഇനിയും ഒന്ന് സൗജന്യമാ.', en:'One thing’s still free here.'},
    {speaker:'guest', ml:'അറിയാം, ഉപദേശം!', en:'I know. Advice!'},
  ],
]

export function pickTalkLines(recent: Set<number>, rand: () => number) {
  if (recent.size === exchanges.length) recent.clear()
  const available = exchanges.map((_,i)=>i).filter(i=>!recent.has(i))
  const next = available[Math.floor(rand()*available.length)]
  recent.add(next)
  return exchanges[next]
}

export const SHORT_ON_MONEY_LINES: readonly ShortLine[] = [
  {
    speaker: 'maker',
    ml: 'പേഴ്സ് ഇന്ന് ഡയറ്റിലാണോ? മേശയിലെ ഗ്ലാസ്സ് എടുത്തു സഹായിച്ചാൽ 40 രൂപ തരാം!',
    en: 'Wallet on a diet today? Help carry the glasses at the table for ₹40!',
  },
  {
    speaker: 'maker',
    ml: 'കൈയിൽ ഇത്തിരി കുറവാണല്ലേ? സാരമില്ല, മേശയിലെ ഗ്ലാസ്സ് കൊണ്ടുതന്നാൽ 40 രൂപ കിട്ടും.',
    en: 'A little short? No worries — carry the glasses at the table for ₹40.',
  },
  {
    speaker: 'maker',
    ml: 'ചില്ലറ കുറവാണോ മോനേ? മേശയിലെ ഗ്ലാസ്സ് എടുത്തു തന്നാൽ 40 രൂപ തരാം!',
    en: 'Short on change, friend? Carry the glasses at the table for ₹40!',
  },
  {
    speaker: 'maker',
    ml: 'ഇന്ന് കടം വേണ്ട, മേശയിലെ ഗ്ലാസ്സ് സഹായിച്ചാൽ 40 രൂപയും ചൂട് ചായയും!',
    en: 'No tab needed — help with the glasses at the table for ₹40 and hot tea awaits!',
  },
] as const
export const HELP_THANKS_LINES: readonly ShortLine[] = [
  {
    speaker: 'maker',
    ml: 'നന്ദി മോനേ! ഇതാ 40 രൂപ — ഇനി ഇഷ്ടമുള്ളത് ഓർഡർ ചെയ്തോ.',
    en: 'Thanks a ton! Here is ₹40 — now order whatever you like.',
  },
  {
    speaker: 'maker',
    ml: 'വലിയ സഹായം! ഇതാ 40 രൂപ, ചൂട് ചായ കാത്തിരിക്കുന്നു.',
    en: 'Big help! Here is ₹40 — hot tea is waiting at the counter.',
  },
] as const
export const WAIT_LINE: ShortLine = {
  speaker: 'maker',
  ml: 'ഇരിക്കൂ, ഇപ്പൊ കൊണ്ടുവരാം.',
  en: 'Have a seat. I’ll bring it over.',
}

export const PAY_THANKS_LINES: readonly ShortLine[] = [
  {
    speaker: 'maker',
    ml: 'നന്ദി! പിന്നെ കാണാം, നല്ല ഞായറാഴ്ച ആശംസിക്കുന്നു.',
    en: 'Thank you! Come again, have a lovely Sunday.',
  },
  {
    speaker: 'maker',
    ml: 'ബാക്കി ശരിയാക്കി, നന്ദി മോനേ! വീണ്ടും വരണേ.',
    en: 'All settled, thank you! Drop by again.',
  },
] as const
