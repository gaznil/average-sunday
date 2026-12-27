// Player character choice: options, curated defaults, local persistence, and a compact <=24-char text code for online sharing.
import {bodies, type Garment} from '../people/routines.ts'

export interface BodyOption {
  readonly label: string
  /** Index into `bodies` in src/people/routines.ts. */
  readonly index: number
  readonly file: (typeof bodies)[number]
  readonly height: number
  readonly female: boolean
}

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
  hair: number
  cap: number
  top: number
  topColor: number
  bottom: number
  helmet: number
  name: string
}

/** Eight distinct Rocketbox bodies (5 men, 3 women), reusing the crowd assets. */
export const AVATAR_BODIES: readonly BodyOption[] = [
  {label: 'Arjun', index: 2, file: bodies[2], height: 1.73, female: false},
  {label: 'Rajan', index: 0, file: bodies[0], height: 1.70, female: false},
  {label: 'Sujith', index: 3, file: bodies[3], height: 1.68, female: false},
  {label: 'Nikhil', index: 5, file: bodies[5], height: 1.75, female: false},
  {label: 'Biju', index: 6, file: bodies[6], height: 1.76, female: false},
  {label: 'Meera', index: 7, file: bodies[7], height: 1.63, female: true},
  {label: 'Ananya', index: 8, file: bodies[8], height: 1.61, female: true},
  {label: 'Devika', index: 10, file: bodies[10], height: 1.64, female: true},
]

export const SKIN_TONES: readonly SwatchOption[] = [
  {label: 'Deep', color: '#4d352a'},
  {label: 'Umber', color: '#5b3e30'},
  {label: 'Bronze', color: '#664636'},
  {label: 'Warm', color: '#74523f'},
  {label: 'Honey', color: '#846049'},
  {label: 'Sand', color: '#967158'},
]

export const HAIR_TONES: readonly SwatchOption[] = [
  {label: 'Jet', color: '#1b1817'},
  {label: 'Espresso', color: '#2b201b'},
  {label: 'Chestnut', color: '#463226'},
  {label: 'Silver', color: '#6d6b69'},
]

export const CAP_STYLES: readonly {readonly label: string; readonly color: string}[] = [
  {label: 'None', color: '#262422'},
  {label: 'Cap', color: '#20242b'},
  {label: 'Beanie', color: '#2e333a'},
  {label: 'Flat cap', color: '#4b3f33'},
]

export const TOP_STYLES: readonly {readonly label: string}[] = [
  {label: 'Shirt'},
  {label: 'Jacket'},
]

export const TOP_COLORS: readonly SwatchOption[] = [
  {label: 'Slate', color: '#3f4d5f'},
  {label: 'Ivory', color: '#d8d0c2'},
  {label: 'Mango', color: '#d08320'},
  {label: 'Teal', color: '#2e5d5b'},
  {label: 'Maroon', color: '#6d2d37'},
  {label: 'Olive', color: '#4b5e47'},
  {label: 'Charcoal', color: '#24262b'},
  {label: 'Indigo', color: '#33446f'},
]

export const BOTTOM_STYLES: readonly BottomOption[] = [
  {label: 'Trousers', color: '#252930', garment: null, folded: false},
  {label: 'Chinos', color: '#84745f', garment: null, folded: false},
  {label: 'Mundu', color: '#e4decb', garment: 'white', folded: false},
  {label: 'Folded', color: '#e4decb', garment: 'white', folded: true},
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

const MALE_NAMES = ['Kiran', 'Aju', 'Shyam', 'Rafi', 'Nikhil', 'Arjun', 'Sree', 'Rohan', 'Biju', 'Vishnu'] as const
const FEMALE_NAMES = ['Meera', 'Nila', 'Diya', 'Ananya', 'Devika', 'Maya', 'Zara', 'Lakshmi', 'Neha', 'Revathi'] as const

const STORAGE_KEY = 'average-sunday.avatar'
const VERSION = '1'
const BASE36 = '0123456789abcdefghijklmnopqrstuvwxyz'
/** Encoded text is 9 header chars + '.' + up to 14 name chars = 24 chars max. */
export const MAX_AVATAR_TEXT = 24
export const MAX_NAME_LENGTH = 14

const clampIndex = (n: number, max: number) => Number.isFinite(n) ? Math.max(0, Math.min(max - 1, Math.trunc(n))) : 0

export function cleanName(raw: string, fallback = 'Rider'): string {
  const cleaned = raw.replace(/[^\p{L}\p{N} _-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH)
  return cleaned || fallback
}

export function normalizeAvatar(input: Partial<Avatar>): Avatar {
  const body = clampIndex(input.body ?? 0, AVATAR_BODIES.length)
  const fallback = AVATAR_BODIES[body].label
  return {
    body,
    skin: clampIndex(input.skin ?? 3, SKIN_TONES.length),
    hair: clampIndex(input.hair ?? 0, HAIR_TONES.length),
    cap: clampIndex(input.cap ?? 0, CAP_STYLES.length),
    top: clampIndex(input.top ?? 0, TOP_STYLES.length),
    topColor: clampIndex(input.topColor ?? 0, TOP_COLORS.length),
    bottom: clampIndex(input.bottom ?? 0, BOTTOM_STYLES.length),
    helmet: clampIndex(input.helmet ?? 0, HELMET_COLORS.length),
    name: cleanName(input.name ?? fallback, fallback),
  }
}

/** Encodes the full avatar choice + name into a single string of at most 24 characters. */
export function encodeAvatar(avatar: Avatar): string {
  const a = normalizeAvatar(avatar)
  const fields = [a.body, a.skin, a.hair, a.cap, a.top, a.topColor, a.bottom, a.helmet]
  const header = VERSION + fields.map(v => BASE36[v] ?? '0').join('')
  const text = `${header}.${a.name}`.slice(0, MAX_AVATAR_TEXT)
  return text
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

/** Generates a curated, Kannur-authentic random character so nobody has to customize before playing. */
export function randomAvatar(rand = Math.random): Avatar {
  const pick = (n: number) => Math.floor(rand() * n) % n
  const body = pick(AVATAR_BODIES.length)
  const info = AVATAR_BODIES[body]
  const pool = info.female ? FEMALE_NAMES : MALE_NAMES
  const name = pool[pick(pool.length)]
  // Favour natural dark hair and realistic everyday clothing mixes.
  const hair = rand() < 0.72 ? pick(2) : pick(HAIR_TONES.length)
  const cap = rand() < 0.65 ? 0 : 1 + pick(CAP_STYLES.length - 1)
  const top = rand() < 0.62 ? 0 : 1
  const bottom = info.female
    ? (rand() < 0.45 ? 5 : pick(2))
    : pick(BOTTOM_STYLES.length)
  return normalizeAvatar({
    body,
    skin: pick(SKIN_TONES.length),
    hair,
    cap,
    top,
    topColor: pick(TOP_COLORS.length),
    bottom,
    helmet: pick(HELMET_COLORS.length),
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
    if (parsed) return parsed
  } catch { /* storage unavailable */ }
  const created = randomAvatar()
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
