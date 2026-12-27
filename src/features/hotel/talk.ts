// Warm, funny tea-shop dialogue tables: Malayalam first, English below.
// Topics: rain, prices, Sunday, buses, football. Never religion, caste, looks, or insults.

export type Speaker = 'maker' | 'guest'
export type TalkTopic = 'rain' | 'prices' | 'sunday' | 'buses' | 'football'

export interface TalkLine {
  readonly speaker: Speaker
  readonly topic: TalkTopic
  readonly ml: string
  readonly en: string
}

export interface ShortLine {
  readonly speaker: Speaker
  readonly ml: string
  readonly en: string
}

export const SPEAKER_LABEL: Readonly<Record<Speaker, string>> = {
  maker: 'Tea maker',
  guest: 'Guest',
}

export const HOTEL_LINES: readonly TalkLine[] = [
  // Rain (6)
  {
    speaker: 'maker',
    topic: 'rain',
    ml: 'മഴ വരുമ്പോൾ ചായയ്ക്ക് ഇരട്ടി രുചിയാ!',
    en: 'Tea tastes twice as good when the rain hits the tin roof.',
  },
  {
    speaker: 'guest',
    topic: 'rain',
    ml: 'കുട എടുത്താൽ മഴയില്ല, മറന്നാൽ പെരുമഴ!',
    en: 'Bring an umbrella and it stays dry; forget it and the sky opens up.',
  },
  {
    speaker: 'maker',
    topic: 'rain',
    ml: 'കണ്ണൂർ മഴയ്ക്ക് ടൈംടേബിൾ ഒന്നുമില്ല മോനേ.',
    en: 'Kannur rain never reads a timetable, friend.',
  },
  {
    speaker: 'guest',
    topic: 'rain',
    ml: 'മഴ തോരട്ടെ എന്ന് പറഞ്ഞ് മൂന്നാമത്തെ ചായയായി!',
    en: "Waiting for the rain to stop — I'm already on my third tea.",
  },
  {
    speaker: 'maker',
    topic: 'rain',
    ml: 'മഴക്കാലത്ത് ഗ്ലാസ്സ് കഴുകാൻ വെള്ളം കുറവില്ലല്ലോ!',
    en: 'At least the monsoon never leaves us short of water for the glasses.',
  },
  {
    speaker: 'guest',
    topic: 'rain',
    ml: 'റോഡിലെ വെള്ളം കണ്ടാൽ തോണി ഇറക്കാം!',
    en: 'One more shower and we can take a boat round Caltex Circle.',
  },

  // Prices (5)
  {
    speaker: 'guest',
    topic: 'prices',
    ml: 'പണ്ട് പത്തു രൂപയ്ക്ക് ചായയും രണ്ട് കടിയും കിട്ടുമായിരുന്നു.',
    en: 'Ten rupees used to buy a tea and two snacks — good old days.',
  },
  {
    speaker: 'maker',
    topic: 'prices',
    ml: 'പഞ്ചസാരയുടെ വില കേട്ടാൽ ചായയുടെ മധുരം പോകും!',
    en: 'Hear the price of sugar and even the tea loses its sweetness.',
  },
  {
    speaker: 'guest',
    topic: 'prices',
    ml: 'വിലയൊക്കെ കൂടിയാലും ഇവിടുത്തെ പഴംപൊരി മാത്രം ചെറുതായില്ല!',
    en: 'Prices went up everywhere, but your pazhampori stayed generous.',
  },
  {
    speaker: 'maker',
    topic: 'prices',
    ml: 'കൃത്യം ചില്ലറ തന്നാൽ എന്റെ പകുതി പണി കുറയും.',
    en: "Hand me exact change and you cut half my afternoon's work.",
  },
  {
    speaker: 'guest',
    topic: 'prices',
    ml: 'ശമ്പളം വരാൻ ഒരാഴ്ച കൂടി, അതുവരെ കട്ടൻ തന്നെ ശരണം.',
    en: 'Payday is a week away — black tea is my best friend till then.',
  },

  // Sunday (6)
  {
    speaker: 'maker',
    topic: 'sunday',
    ml: 'ഞായറാഴ്ച ആയതുകൊണ്ട് എല്ലാവർക്കും ധൃതി കുറവാ.',
    en: "It's Sunday — nobody here is pretending to be in a hurry.",
  },
  {
    speaker: 'guest',
    topic: 'sunday',
    ml: 'ഞായറാഴ്ച വൈകുന്നേരം ഒരു ചായ ഇല്ലാതെ എന്ത് ജീവിതം!',
    en: 'What is a Sunday evening without one good hot glass of tea?',
  },
  {
    speaker: 'maker',
    topic: 'sunday',
    ml: 'തിങ്കളാഴ്ചയെ പറ്റി ഇന്ന് മിണ്ടരുത്, ചായ തണുക്കും.',
    en: "Don't mention Monday in here — it makes the tea go cold.",
  },
  {
    speaker: 'guest',
    topic: 'sunday',
    ml: 'വീട്ടിൽ ചെന്നാൽ പണി പറയും, ഇവിടെ ഇത്തിരി നേരം ഇരിക്കാം.',
    en: "Go home early and there's a chore list waiting; I'll sit five more minutes.",
  },
  {
    speaker: 'maker',
    topic: 'sunday',
    ml: 'ഞായറാഴ്ച പൊറോട്ട പെട്ടെന്ന് തീരും, നേരത്തെ വന്നത് നന്നായി.',
    en: 'Sunday porotta goes fast — good thing you walked in early.',
  },
  {
    speaker: 'guest',
    topic: 'sunday',
    ml: 'ഒരു കടി കഴിച്ച് ജംഗ്ഷൻ നോക്കിയിരിക്കാൻ നല്ല രസാ.',
    en: 'Nothing beats a hot snack while watching Caltex roll by.',
  },

  // Buses (5)
  {
    speaker: 'guest',
    topic: 'buses',
    ml: 'സ്റ്റോപ്പിൽ നിൽക്കുമ്പോൾ ബസ്സ് വരില്ല, ചായ കുടിക്കുമ്പോൾ മൂന്നെണ്ണം വരും!',
    en: 'Wait at the stop and no bus comes; order tea and three pass at once.',
  },
  {
    speaker: 'maker',
    topic: 'buses',
    ml: 'ആ പ്രൈവറ്റ് ബസ്സിന്റെ ഹോൺ കേട്ടാൽ കടയിലെ ഗ്ലാസ്സ് വരെ വിറയ്ക്കും!',
    en: 'That private bus horn rattles every glass on my shelf.',
  },
  {
    speaker: 'guest',
    topic: 'buses',
    ml: 'കണ്ണൂർ ബസ്സ് പിടിക്കണമെങ്കിൽ ഓട്ടമത്സരം പഠിക്കണം.',
    en: "To catch a Kannur bus you need a sprinter's start.",
  },
  {
    speaker: 'maker',
    topic: 'buses',
    ml: 'കാൽടെക്സിൽ ബസ്സ് കാത്ത് നിൽക്കുന്നവർക്ക് ചായ നിർബന്ധമാ.',
    en: 'Waiting for a bus at Caltex? A hot tea is practically the ticket.',
  },
  {
    speaker: 'guest',
    topic: 'buses',
    ml: 'സീറ്റ് കിട്ടിയാൽ ഭാഗ്യം, വിൻഡോ സീറ്റ് കിട്ടിയാൽ ലോട്ടറി!',
    en: 'Getting a bus seat is luck; getting a window seat is the lottery.',
  },

  // Football (6)
  {
    speaker: 'guest',
    topic: 'football',
    ml: 'ഇന്ന് വൈകുന്നേരം ഗ്രൗണ്ടിൽ സെവൻസ് കളി ഉണ്ട്, കാണാൻ പോകുന്നോ?',
    en: "There's a sevens match at the ground this evening — heading over?",
  },
  {
    speaker: 'maker',
    topic: 'football',
    ml: 'കണ്ണൂരിൽ ഫുട്ബോൾ പറഞ്ഞാൽ ചായ വരെ മറന്നുപോകും ആളുകൾ!',
    en: 'Mention football in Kannur and folks forget the tea in their hand.',
  },
  {
    speaker: 'guest',
    topic: 'football',
    ml: 'മഴയത്ത് ചെളിയിൽ കളിച്ചാലേ ഫുട്ബോളിന് ഒരു ആവേശം ഉള്ളൂ.',
    en: 'Football only gets exciting once the rain turns the pitch to mud.',
  },
  {
    speaker: 'maker',
    topic: 'football',
    ml: 'ഇന്നലെ ഗോൾ അടിച്ച കഥ ഇതുവരെ ഇവിടെ തീർന്നിട്ടില്ല!',
    en: "They're still replaying yesterday's goal from every table in here.",
  },
  {
    speaker: 'guest',
    topic: 'football',
    ml: 'അവസാന മിനിറ്റിൽ ഒരു ഗോൾ — സ്റ്റേഡിയം മുഴുവൻ ഇളകി!',
    en: 'A last-minute winner — the whole ground shook.',
  },
  {
    speaker: 'maker',
    topic: 'football',
    ml: 'കളി കഴിഞ്ഞാൽ പിള്ളേര് മുഴുവൻ പഴംപൊരിക്ക് ഇവിടെ എത്തും.',
    en: 'Full-time whistle blows and the whole team lands here for pazhampori.',
  },
] as const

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
  ml: 'ഒരു നിമിഷം, ചൂട് ചായ അടിച്ചെടുക്കട്ടെ!',
  en: 'One moment, pulling your tea nice and hot!',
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

/** Picks `count` non-repeating lines, preferring alternating speakers and fresh entries. */
export function pickTalkLines(count: number, recent: Set<number>, rand = Math.random): TalkLine[] {
  if (recent.size > HOTEL_LINES.length - count - 2) recent.clear()
  const chosen: TalkLine[] = []
  let wantSpeaker: Speaker = rand() < 0.5 ? 'maker' : 'guest'
  for (let k = 0; k < count; k++) {
    const candidates: number[] = []
    for (let i = 0; i < HOTEL_LINES.length; i++) {
      if (!recent.has(i) && HOTEL_LINES[i].speaker === wantSpeaker) candidates.push(i)
    }
    if (!candidates.length) {
      for (let i = 0; i < HOTEL_LINES.length; i++) {
        if (!recent.has(i)) candidates.push(i)
      }
    }
    if (!candidates.length) break
    const idx = candidates[Math.floor(rand() * candidates.length)]
    recent.add(idx)
    chosen.push(HOTEL_LINES[idx])
    wantSpeaker = wantSpeaker === 'maker' ? 'guest' : 'maker'
  }
  return chosen
}
