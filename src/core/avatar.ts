// Player character choice: options, curated Kannur outfits, headscarf support, local persistence, and <=24-char online code.
import {bodies, type Garment} from '../people/roster.ts'

export interface BodyOption {
  readonly label: string
  /** Index into `bodies` in src/people/routines.ts. */
  readonly index: number
  readonly file: (typeof bodies)[number]
  readonly height: number
  readonly female: boolean
  /** True for bodies that wear a headscarf (gets scarf colours instead of hair/caps, never a cap over it). */
  readonly headscarf?: boolean
  /** A character: the clothes, hair and beard come with the person (src/core/costumes.ts). */
  readonly costume?: CostumeId
  /** What the costume settles. These cannot be changed; the rest and the name can. */
  readonly fixed?: Partial<Omit<Avatar, 'name' | 'body'>>
}

export type CostumeId = 'gandhiji' | 'ezhuthachan' | 'modi' | 'escobar' | 'binladen'

export interface SwatchOption {
  readonly label: string
  readonly color: string
}

export interface BottomOption {
  readonly label: string
  readonly color: string
  /** Rocketbox cloth wrap from src/people/clothes.ts, or null for trousers. */
  readonly garment: Garment | null
  readonly folded: boolean
  /** Optional female variant (e.g., kasavu sari drape). */
  readonly femaleGarment?: Garment
}

export interface HelmetOption {
  readonly label: string
  readonly color: string
  readonly stripe: string
}

export interface Avatar {
  body: number
  skin: number
  /** Hair tone index for non-headscarf bodies, or scarf colour index for headscarf bodies. */
  hair: number
  cap: number
  top: number
  topColor: number
  bottom: number
  helmet: number
  name: string
}

/**
 * Eight Rocketbox bodies (5 men, 3 women) from the crowd, then the characters made from some of them.
 * Only ever add at the end: saved and online codes hold the number.
 */
export const AVATAR_BODIES: readonly BodyOption[] = [
  {label: 'Arjun', index: 2, file: bodies[2], height: 1.73, female: false},
  {label: 'Rajan', index: 0, file: bodies[0], height: 1.70, female: false},
  {label: 'Sujith', index: 3, file: bodies[3], height: 1.68, female: false},
  {label: 'Nikhil', index: 5, file: bodies[5], height: 1.75, female: false},
  {label: 'Biju', index: 6, file: bodies[6], height: 1.76, female: false},
  {label: 'Fathima', index: 7, file: bodies[7], height: 1.63, female: true, headscarf: true},
  {label: 'Ayisha', index: 8, file: bodies[8], height: 1.61, female: true, headscarf: true},
  {label: 'Devika', index: 10, file: bodies[10], height: 1.64, female: true},
  {label: 'Gandhiji', index: 3, file: bodies[3], height: 1.65, female: false, costume: 'gandhiji', fixed: {hair: 3, cap: 0, top: 0, topColor: 1, bottom: 3}},
  {label: 'Ezhuthachan', index: 3, file: bodies[3], height: 1.69, female: false, costume: 'ezhuthachan', fixed: {hair: 3, cap: 0, top: 0, topColor: 1, bottom: 2}},
  {label: 'Modi', index: 0, file: bodies[0], height: 1.70, female: false, costume: 'modi', fixed: {hair: 3, cap: 0, top: 1, topColor: 1, bottom: 0}},
  {label: 'Pablo Escobar', index: 2, file: bodies[2], height: 1.71, female: false, costume: 'escobar', fixed: {hair: 0, cap: 0, top: 0, topColor: 3, bottom: 0}},
  {label: 'Bin Laden', index: 6, file: bodies[6], height: 1.86, female: false, costume: 'binladen', fixed: {hair: 0, cap: 0, top: 1, topColor: 1, bottom: 0}},
]

/** The order people are offered in: characters first. */
export const PERSON_ORDER: readonly number[] = AVATAR_BODIES.map((_, i) => i)
  .sort((a, b) => Number(!AVATAR_BODIES[a].costume) - Number(!AVATAR_BODIES[b].costume) || a - b)
const CHARACTERS = PERSON_ORDER.filter(i => AVATAR_BODIES[i].costume)

/** A character as it first appears. */
const CHARACTER_LOOKS: Record<CostumeId, Partial<Avatar>> = {
  gandhiji: {skin: 3, helmet: 5},
  ezhuthachan: {skin: 3, helmet: 4},
  modi: {skin: 4, helmet: 1},
  escobar: {skin: 4, helmet: 0, topColor: 3},
  binladen: {skin: 4, helmet: 4},
}

function characterAvatar(body: number): Avatar {
  const info = AVATAR_BODIES[body]
  return normalizeAvatar({...CHARACTER_LOOKS[info.costume!], body, name: info.label})
}

export const SKIN_TONES: readonly SwatchOption[] = [
  {label: 'Deep', color: '#4c3429'},
  {label: 'Umber', color: '#5c3e30'},
  {label: 'Bronze', color: '#694837'},
  {label: 'Warm', color: '#775440'},
  {label: 'Honey', color: '#87624b'},
  {label: 'Sand', color: '#99735a'},
]

export const HAIR_TONES: readonly SwatchOption[] = [
  {label: 'Jet', color: '#191716'},
  {label: 'Espresso', color: '#2c201a'},
  {label: 'Chestnut', color: '#473226'},
  {label: 'Silver', color: '#706e6c'},
]

/** Headscarf colours shown in place of hair and caps for headscarf-wearing bodies. */
export const SCARF_COLORS: readonly SwatchOption[] = [
  {label: 'Ivory', color: '#e6dfd2'},
  {label: 'Sage', color: '#658073'},
  {label: 'Rose', color: '#a2646b'},
  {label: 'Indigo', color: '#2b3e5e'},
  {label: 'Ochre', color: '#be8538'},
  {label: 'Charcoal', color: '#2b2d33'},
]

export const CAP_STYLES: readonly {readonly label: string; readonly color: string}[] = [
  {label: 'No cap', color: '#262422'},
  {label: 'Cap', color: '#20242b'},
  {label: 'Beanie', color: '#2e333a'},
  {label: 'Flat cap', color: '#4b3f33'},
]

export const TOP_STYLES: readonly {readonly label: string}[] = [
  {label: 'Shirt'},
  {label: 'Jacket'},
]

export const TOP_COLORS: readonly SwatchOption[] = [
  {label: 'Slate', color: '#39485b'},
  {label: 'Ivory', color: '#ded6c7'},
  {label: 'Mango', color: '#d4841e'},
  {label: 'Teal', color: '#255c5a'},
  {label: 'Maroon', color: '#6e2834'},
  {label: 'Olive', color: '#465c43'},
  {label: 'Charcoal', color: '#23252a'},
  {label: 'Indigo', color: '#2c3f6e'},
]

export const BOTTOM_STYLES: readonly BottomOption[] = [
  {label: 'Trousers', color: '#23272e', garment: null, folded: false},
  {label: 'Chinos', color: '#8a7860', garment: null, folded: false},
  {label: 'Mundu', color: '#e4decb', garment: 'white', folded: false},
  {label: 'Folded mundu', color: '#e4decb', garment: 'white', folded: true},
  {label: 'Lungi', color: '#3d4c60', garment: 'blue', folded: false},
  {label: 'Kasavu', color: '#d5c49d', garment: 'cream', folded: false, femaleGarment: 'drape'},
]

export const HELMET_COLORS: readonly HelmetOption[] = [
  {label: 'Obsidian', color: '#1b1d21', stripe: '#ffb02e'},
  {label: 'Mango', color: '#e59216', stripe: '#18191c'},
  {label: 'Crimson', color: '#9c2624', stripe: '#efe4d0'},
  {label: 'Ocean', color: '#244c7a', stripe: '#e6ecf2'},
  {label: 'Forest', color: '#26533c', stripe: '#e5c678'},
  {label: 'Ivory', color: '#ddd6c8', stripe: '#c24822'},
]

interface CuratedOutfit {
  readonly base: Omit<Avatar, 'name'>
  /** Harmonious top colour alternatives for subtle random variations. */
  readonly topAlts: readonly number[]
  /** Harmonious scarf/hair alternatives. */
  readonly hairAlts?: readonly number[]
  /** Harmonious helmet colour alternatives. */
  readonly helmetAlts: readonly number[]
  readonly defaultName: string
}

/**
 * Twelve hand-picked Kannur outfits. The first six are the best showcase looks for first-time visitors.
 * Random picks among all twelve with gentle harmonious colour shifts.
 */
export const CURATED_OUTFITS: readonly CuratedOutfit[] = [
  // ---- Six best (first-visitor pool) ----
  {
    base: {body: 0, skin: 3, hair: 0, cap: 0, top: 0, topColor: 1, bottom: 2, helmet: 1},
    topAlts: [1, 3, 7], helmetAlts: [1, 0, 5], defaultName: 'Arjun',
  },
  {
    base: {body: 5, skin: 3, hair: 0, cap: 0, top: 0, topColor: 3, bottom: 0, helmet: 5},
    topAlts: [3, 7, 4], hairAlts: [0, 1, 4], helmetAlts: [5, 3, 0], defaultName: 'Fathima',
  },
  {
    base: {body: 4, skin: 2, hair: 0, cap: 0, top: 1, topColor: 0, bottom: 1, helmet: 0},
    topAlts: [0, 5, 6], helmetAlts: [0, 1, 4], defaultName: 'Kiran',
  },
  {
    base: {body: 6, skin: 4, hair: 0, cap: 0, top: 0, topColor: 4, bottom: 5, helmet: 2},
    topAlts: [4, 3, 7], helmetAlts: [2, 5, 1], defaultName: 'Ayisha',
  },
  {
    base: {body: 2, skin: 1, hair: 0, cap: 0, top: 0, topColor: 7, bottom: 3, helmet: 3},
    topAlts: [7, 1, 4], helmetAlts: [3, 1, 0], defaultName: 'Aju',
  },
  {
    base: {body: 7, skin: 3, hair: 1, cap: 0, top: 1, topColor: 5, bottom: 0, helmet: 4},
    topAlts: [5, 0, 4], helmetAlts: [4, 0, 5], defaultName: 'Diya',
  },
  // ---- Six additional curated looks for Random ----
  {
    base: {body: 1, skin: 2, hair: 3, cap: 0, top: 0, topColor: 6, bottom: 5, helmet: 0},
    topAlts: [6, 1, 0], helmetAlts: [0, 5, 1], defaultName: 'Rajan',
  },
  {
    base: {body: 5, skin: 4, hair: 2, cap: 0, top: 0, topColor: 4, bottom: 5, helmet: 5},
    topAlts: [4, 5, 7], hairAlts: [2, 0, 4], helmetAlts: [5, 2, 1], defaultName: 'Zara',
  },
  {
    base: {body: 0, skin: 2, hair: 1, cap: 1, top: 1, topColor: 5, bottom: 0, helmet: 4},
    topAlts: [5, 6, 0], helmetAlts: [4, 0, 1], defaultName: 'Rafi',
  },
  {
    base: {body: 3, skin: 3, hair: 0, cap: 0, top: 0, topColor: 3, bottom: 4, helmet: 3},
    topAlts: [3, 1, 6], helmetAlts: [3, 0, 1], defaultName: 'Shyam',
  },
  {
    base: {body: 6, skin: 2, hair: 0, cap: 2, top: 1, topColor: 7, bottom: 1, helmet: 1},
    topAlts: [7, 6, 3], helmetAlts: [1, 3, 5], defaultName: 'Hiba',
  },
  {
    base: {body: 4, skin: 1, hair: 0, cap: 3, top: 0, topColor: 2, bottom: 0, helmet: 0},
    topAlts: [2, 1, 5], helmetAlts: [0, 1, 2], defaultName: 'Rohan',
  },
]

const MALE_NAMES = ['Kiran', 'Aju', 'Shyam', 'Rafi', 'Nikhil', 'Arjun', 'Sree', 'Rohan', 'Biju', 'Vishnu'] as const
const FEMALE_NAMES = ['Meera', 'Nila', 'Diya', 'Ananya', 'Devika', 'Maya', 'Lakshmi', 'Neha', 'Revathi'] as const
/** For the women with a headscarf: a name has to fit the person (the owner, 29 December 2026). */
const SCARF_NAMES = ['Fathima', 'Ayisha', 'Zara', 'Hiba', 'Safa', 'Raseena', 'Nafeesa', 'Shifana'] as const

const STORAGE_KEY = 'average-sunday.avatar'
const VERSION = '1'
const BASE36 = '0123456789abcdefghijklmnopqrstuvwxyz'
/** Encoded text is 9 header chars + '.' + up to 14 name chars = 24 chars max. */
export const MAX_AVATAR_TEXT = 24
export const MAX_NAME_LENGTH = 14

const clampIndex = (n: number, max: number) => Number.isFinite(n) ? Math.max(0, Math.min(max - 1, Math.trunc(n))) : 0

export function hasHeadscarf(bodyIdx: number): boolean {
  return !!AVATAR_BODIES[clampIndex(bodyIdx, AVATAR_BODIES.length)].headscarf
}

/** A name the game gave, which makes way for the next person's own. */
export function isStockName(name: string): boolean {
  return [...AVATAR_BODIES.map(b => b.label), ...MALE_NAMES, ...FEMALE_NAMES, ...SCARF_NAMES, ...CURATED_OUTFITS.map(o => o.defaultName), 'Rider'].includes(name)
}

export function cleanName(raw: string, fallback = 'Rider'): string {
  const cleaned = raw.replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
  return cleaned || fallback
}

export function normalizeAvatar(input: Partial<Avatar>): Avatar {
  const body = clampIndex(input.body ?? 0, AVATAR_BODIES.length)
  const info = AVATAR_BODIES[body]
  const fallback = info.label
  const scarf = !!info.headscarf
  return {
    body,
    skin: clampIndex(input.skin ?? 3, SKIN_TONES.length),
    hair: clampIndex(input.hair ?? 0, scarf ? SCARF_COLORS.length : HAIR_TONES.length),
    // Never place a cap over a headscarf.
    cap: scarf ? 0 : clampIndex(input.cap ?? 0, CAP_STYLES.length),
    top: clampIndex(input.top ?? 0, TOP_STYLES.length),
    topColor: clampIndex(input.topColor ?? 0, TOP_COLORS.length),
    bottom: clampIndex(input.bottom ?? 0, BOTTOM_STYLES.length),
    helmet: clampIndex(input.helmet ?? 0, HELMET_COLORS.length),
    name: cleanName(input.name ?? fallback, fallback),
    ...info.fixed,
  }
}

/** Encodes the full avatar choice + name into a single string of at most 24 characters. */
export function encodeAvatar(avatar: Avatar): string {
  const a = normalizeAvatar(avatar)
  const fields = [a.body, a.skin, a.hair, a.cap, a.top, a.topColor, a.bottom, a.helmet]
  const header = VERSION + fields.map(v => BASE36[v] ?? '0').join('')
  return `${header}.${a.name}`.slice(0, MAX_AVATAR_TEXT)
}

/** Decodes a <=24-char avatar string back into a normalized Avatar. Never throws. */
export function decodeAvatar(code: string | null | undefined): Avatar | null {
  if (!code || typeof code !== 'string') return null
  const trimmed = code.trim()
  if (trimmed.length < 9 || trimmed[0] !== VERSION) return null
  const read = (pos: number) => {
    const idx = BASE36.indexOf(trimmed[pos].toLowerCase())
    return idx < 0 ? 0 : idx
  }
  const dot = trimmed.indexOf('.')
  const rawName = dot >= 9 ? trimmed.slice(dot + 1) : ''
  return normalizeAvatar({
    body: read(1),
    skin: read(2),
    hair: read(3),
    cap: read(4),
    top: read(5),
    topColor: read(6),
    bottom: read(7),
    helmet: read(8),
    name: rawName || undefined,
  })
}

/** A first-time visitor is one of the characters. */
export function initialAvatar(rand = Math.random): Avatar {
  return characterAvatar(CHARACTERS[Math.floor(rand() * CHARACTERS.length) % CHARACTERS.length])
}

/** A character half of the time, otherwise one of the 12 hand-picked outfits with small colour changes. */
export function randomAvatar(rand = Math.random): Avatar {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length) % list.length]
  if (rand() < 0.5) return characterAvatar(pick(CHARACTERS))
  const outfit = pick(CURATED_OUTFITS)
  const info = AVATAR_BODIES[outfit.base.body]
  const skinShift = rand() < 0.34 ? -1 : rand() < 0.68 ? 0 : 1
  const skin = clampIndex(outfit.base.skin + skinShift, SKIN_TONES.length)
  const topColor = rand() < 0.55 ? outfit.base.topColor : pick(outfit.topAlts)
  const hair = outfit.hairAlts && rand() < 0.48 ? pick(outfit.hairAlts) : outfit.base.hair
  const helmet = rand() < 0.5 ? outfit.base.helmet : pick(outfit.helmetAlts)
  const names = info.headscarf ? SCARF_NAMES : info.female ? FEMALE_NAMES : MALE_NAMES
  const name = rand() < 0.45 ? outfit.defaultName : pick(names)
  return normalizeAvatar({
    ...outfit.base,
    skin,
    hair,
    topColor,
    helmet,
    name,
  })
}

/** Resolves the Rocketbox cloth garment for a given avatar, respecting female kasavu drape. */
export function garmentOf(avatar: Avatar): {garment: Garment | null; folded: boolean} {
  const opt = BOTTOM_STYLES[clampIndex(avatar.bottom, BOTTOM_STYLES.length)]
  const info = AVATAR_BODIES[clampIndex(avatar.body, AVATAR_BODIES.length)]
  const garment = info.female && opt.femaleGarment ? opt.femaleGarment : opt.garment
  const folded = garment === opt.garment ? opt.folded : false
  return {garment, folded}
}

export function loadSavedAvatar(): Avatar {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = decodeAvatar(raw)
    if (parsed) {
      // Saved while the women with a headscarf still had the wrong names.
      const {label, headscarf} = AVATAR_BODIES[parsed.body]
      return headscarf && (FEMALE_NAMES as readonly string[]).includes(parsed.name) ? {...parsed, name: label} : parsed
    }
  } catch { /* storage unavailable */ }
  const created = initialAvatar()
  saveAvatar(created)
  return created
}

export function saveAvatar(avatar: Avatar): string {
  const code = encodeAvatar(avatar)
  try {
    localStorage.setItem(STORAGE_KEY, code)
  } catch { /* storage unavailable */ }
  return code
}
