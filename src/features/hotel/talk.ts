export type Speaker = 'maker' | 'guest'
export interface ShortLine {
  readonly speaker: Speaker
  readonly ml: string
  readonly en: string
}

export const SPEAKER_LABEL = {maker:'Tea maker', guest:'Guest'}

const exchanges: ShortLine[][] = [
  [
    {speaker:'guest', ml:'ഇന്ന് നല്ല തെരക്കാണല്ലാ.', en:'Busy today, is it not?'},
    {speaker:'maker', ml:'ഞായറാഴ്ചയല്ലേ.', en:'It is Sunday.'},
    {speaker:'guest', ml:'ഒരു ചായ കൂടി എടുക്ക്.', en:'One more tea, please.'},
  ],
  [
    {speaker:'guest', ml:'പഴംപൊരി ചൂടുണ്ടാ?', en:'Are the fritters hot?'},
    {speaker:'maker', ml:'ഇപ്പോ എടുത്തതാ.', en:'Just made.'},
    {speaker:'guest', ml:'എന്നാ രണ്ടെണ്ണം താ.', en:'Give me two then.'},
  ],
  [
    {speaker:'guest', ml:'പാലിന് പിന്നേം വെല കൂടിയാ?', en:'Has milk gone up again?'},
    {speaker:'maker', ml:'കൂടി, എല്ലാത്തിനും കൂടി.', en:'It has, everything has.'},
    {speaker:'guest', ml:'ചായക്ക് കൂട്ടല്ലേ!', en:'Do not raise the tea!'},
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
  {speaker:'maker', ml:'പൈശ തികയൂലല്ലാ. ആ ഗ്ലാസ് എടുത്ത് തന്നാ നാപ്പത് രൂപ തരാ.', en:'You are short. Bring me those glasses and I will give you ₹40.'},
  {speaker:'maker', ml:'പൈശ കൊറവാ? ആ മേശേലെ ഗ്ലാസ് ഇങ്ങ് എടുത്തോ, നാപ്പത് രൂപ തരാ.', en:'Not enough? Bring the glasses from that table, I will give you ₹40.'},
]
export const HELP_THANKS_LINES: readonly ShortLine[] = [
  {speaker:'maker', ml:'ആ, നന്നായി. ഇതാ നാപ്പത് രൂപ.', en:'Good. Here is ₹40.'},
  {speaker:'maker', ml:'ഇന്നാ, നാപ്പത് രൂപ. ഇനി പറ, എന്താ ബേണ്ടേ?', en:'Here, ₹40. Now tell me, what will it be?'},
]
export const WAIT_LINE: ShortLine =
  {speaker:'maker', ml:'ഇരിക്ക്, ഇപ്പോ കൊണ്ടരാ.', en:'Sit, I will bring it.'}

export const PAY_THANKS_LINES: readonly ShortLine[] = [
  {speaker:'maker', ml:'ശരി, പിന്നെ ബാ.', en:'Right, come again.'},
  {speaker:'maker', ml:'ആ, ശരിയായി. കാണാ.', en:'That is right. See you.'},
]

/** Everything said in the shop, for the recordings. */
export const ALL_LINES: readonly ShortLine[] = [...exchanges.flat(), ...SHORT_ON_MONEY_LINES, ...HELP_THANKS_LINES, WAIT_LINE, ...PAY_THANKS_LINES]
