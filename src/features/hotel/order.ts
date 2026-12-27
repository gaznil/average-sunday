// Pure state machine for ordering food at the walk-in tea shop (no DOM, no Three.js).
import { HELP_REWARD, type Purse } from './purse'
import {
  HELP_THANKS_LINES,
  PAY_THANKS_LINES,
  SHORT_ON_MONEY_LINES,
  WAIT_LINE,
  pickTalkLines,
  type ShortLine,
  type TalkLine,
} from './talk'

export type MenuItemId = 'chaya' | 'kattan' | 'pazhampori' | 'parippuvada' | 'porotta' | 'sulaimani'
export type ItemKind = 'drink' | 'food'

export interface MenuItem {
  readonly id: MenuItemId
  readonly ml: string
  readonly en: string
  readonly price: number
  readonly kind: ItemKind
  readonly liquid?: string
  readonly foam?: boolean
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { id: 'chaya', ml: 'ചായ', en: 'Chaya', price: 12, kind: 'drink', liquid: '#b76330', foam: true },
  { id: 'kattan', ml: 'കട്ടൻ', en: 'Kattan', price: 10, kind: 'drink', liquid: '#421a0b', foam: false },
  { id: 'pazhampori', ml: 'പഴംപൊരി', en: 'Pazhampori', price: 12, kind: 'food' },
  { id: 'parippuvada', ml: 'പരിപ്പുവട', en: 'Parippuvada', price: 12, kind: 'food' },
  { id: 'porotta', ml: 'പൊറോട്ടയും കറിയും', en: 'Porotta and Curry', price: 60, kind: 'food' },
  { id: 'sulaimani', ml: 'സുലൈമാനി', en: 'Sulaimani', price: 15, kind: 'drink', liquid: '#8c4c19', foam: false },
] as const

export const WATER_COLOR = '#c2dce4'

export type OrderStage = 'idle' | 'menu' | 'waiting' | 'eating' | 'paying'
export type Cart = Record<MenuItemId, number>

export interface OrderSnapshot {
  stage: OrderStage
  cart: Cart
  total: number
  itemCount: number
  bill: number
  hasDrink: boolean
  hasFood: boolean
  drinkColor: string
  drinkFoam: boolean
  waitElapsed: number
  waitDuration: number
  waitProgress: number
  served: boolean
  bitesTaken: number
  totalBites: number
  glassLevel: number
  activeLine: ShortLine | null
  linesShown: number
  shortLine: ShortLine | null
  helpedCount: number
  ordersCompleted: number
}

function emptyCart(): Cart {
  return {
    chaya: 0,
    kattan: 0,
    pazhampori: 0,
    parippuvada: 0,
    porotta: 0,
    sulaimani: 0,
  }
}

export function cartTotal(cart: Readonly<Cart>): number {
  let sum = 0
  for (const item of MENU_ITEMS) sum += item.price * cart[item.id]
  return sum
}

export function cartCount(cart: Readonly<Cart>): number {
  let count = 0
  for (const item of MENU_ITEMS) count += cart[item.id]
  return count
}

export interface OrderOptions {
  rand?: () => number
  biteCooldown?: number
}

export function createOrderMachine(options: OrderOptions = {}) {
  const rand = options.rand ?? Math.random
  const biteCooldown = options.biteCooldown ?? 0.22
  const recentLines = new Set<number>()

  let stage: OrderStage = 'idle'
  let cart: Cart = emptyCart()
  let bill = 0
  let hasDrink = false
  let hasFood = false
  let drinkColor = WATER_COLOR
  let drinkFoam = false
  let waitElapsed = 0
  let waitDuration = 3.8
  let served = false
  let bitesTaken = 0
  let totalBites = 3
  let glassLevel = 1
  let biteLock = 0
  let mealLines: TalkLine[] = []
  let lineIndex = -1
  let lineAge = 0
  let linesShown = 0
  let shortLine: ShortLine | null = null
  let shortSeq = 0
  let helpSeq = 0
  let paySeq = 0
  let helpedCount = 0
  let ordersCompleted = 0

  function currentLine(): ShortLine | null {
    if (stage === 'waiting') return WAIT_LINE
    if (stage === 'eating' && lineIndex >= 0 && lineIndex < mealLines.length) {
      return mealLines[lineIndex]
    }
    return null
  }

  function advanceLine(nextIdx: number): void {
    if (nextIdx >= 0 && nextIdx < mealLines.length && nextIdx !== lineIndex) {
      lineIndex = nextIdx
      lineAge = 0
      linesShown = Math.max(linesShown, lineIndex + 1)
    }
  }

  function resetActive(): void {
    bill = 0
    hasDrink = false
    hasFood = false
    drinkColor = WATER_COLOR
    drinkFoam = false
    waitElapsed = 0
    served = false
    bitesTaken = 0
    glassLevel = 1
    biteLock = 0
    mealLines = []
    lineIndex = -1
    lineAge = 0
    linesShown = 0
    shortLine = null
  }

  return {
    get stage(): OrderStage { return stage },
    get cart(): Readonly<Cart> { return cart },
    get total(): number { return cartTotal(cart) },
    get itemCount(): number { return cartCount(cart) },
    get bill(): number { return bill },
    get hasDrink(): boolean { return hasDrink },
    get hasFood(): boolean { return hasFood },
    get drinkColor(): string { return drinkColor },
    get drinkFoam(): boolean { return drinkFoam },
    get waitProgress(): number { return stage === 'waiting' ? Math.min(1, waitElapsed / Math.max(0.01, waitDuration)) : served ? 1 : 0 },
    get served(): boolean { return served },
    get bitesTaken(): number { return bitesTaken },
    get totalBites(): number { return totalBites },
    get glassLevel(): number { return glassLevel },
    get activeLine(): ShortLine | null { return currentLine() },
    get linesShown(): number { return linesShown },
    get shortLine(): ShortLine | null { return shortLine },
    get helpedCount(): number { return helpedCount },
    get ordersCompleted(): number { return ordersCompleted },

    openMenu(): boolean {
      if (stage !== 'idle') return false
      cart = emptyCart()
      shortLine = null
      stage = 'menu'
      return true
    },

    add(id: MenuItemId, delta = 1): number {
      if (stage !== 'menu') return 0
      const next = Math.max(0, Math.min(9, cart[id] + delta))
      cart[id] = next
      shortLine = null
      return next
    },

    toggle(id: MenuItemId): number {
      if (stage !== 'menu') return 0
      return this.add(id, cart[id] > 0 ? -cart[id] : 1)
    },

    clearCart(): void {
      if (stage !== 'menu') return
      cart = emptyCart()
      shortLine = null
    },

    submit(purse: Purse): { ok: true; bill: number } | { ok: false; reason: 'stage' | 'empty' | 'short'; line?: ShortLine } {
      if (stage !== 'menu') return { ok: false, reason: 'stage' }
      const count = cartCount(cart)
      if (count === 0) return { ok: false, reason: 'empty' }
      const sum = cartTotal(cart)
      if (!purse.canAfford(sum)) {
        shortLine = SHORT_ON_MONEY_LINES[shortSeq++ % SHORT_ON_MONEY_LINES.length]
        return { ok: false, reason: 'short', line: shortLine }
      }
      resetActive()
      bill = sum
      for (const item of MENU_ITEMS) {
        if (cart[item.id] <= 0) continue
        if (item.kind === 'drink') {
          if (!hasDrink) {
            drinkColor = item.liquid ?? '#b76330'
            drinkFoam = !!item.foam
          }
          hasDrink = true
        } else {
          hasFood = true
        }
      }
      waitDuration = 3.2 + rand() * 1.4 // 3.2 to 4.6 seconds (within 3 to 5 s)
      totalBites = count >= 2 || hasFood ? 4 : 3
      const lineCount = totalBites >= 4 ? 3 : 2 + (rand() < 0.5 ? 0 : 1)
      mealLines = pickTalkLines(lineCount, recentLines, rand)
      stage = 'waiting'
      return { ok: true, bill }
    },

    tick(dt: number): void {
      if (dt <= 0) return
      if (biteLock > 0) biteLock = Math.max(0, biteLock - dt)
      if (stage === 'waiting') {
        waitElapsed += dt
        if (waitElapsed >= waitDuration) {
          waitElapsed = waitDuration
          served = true
          glassLevel = 1
          stage = 'eating'
          advanceLine(0)
        }
      } else if (stage === 'eating') {
        lineAge += dt
        if (lineAge >= 3.4 && lineIndex + 1 < mealLines.length) {
          advanceLine(lineIndex + 1)
        }
      }
    },

    consume(): { ok: boolean; finished: boolean; glassLevel: number } {
      if (stage !== 'eating' || biteLock > 0) return { ok: false, finished: false, glassLevel }
      biteLock = biteCooldown
      bitesTaken++
      glassLevel = Math.max(0.08, 1 - (bitesTaken / totalBites) * 0.92)
      if (bitesTaken >= totalBites) {
        stage = 'paying'
        return { ok: true, finished: true, glassLevel }
      }
      if (lineIndex + 1 < mealLines.length) {
        advanceLine(lineIndex + 1)
      }
      return { ok: true, finished: false, glassLevel }
    },

    pay(purse: Purse): { ok: boolean; paid: number; line: ShortLine | null } {
      if (stage !== 'paying') return { ok: false, paid: 0, line: null }
      const amount = bill
      if (!purse.spend(amount)) {
        shortLine = SHORT_ON_MONEY_LINES[shortSeq++ % SHORT_ON_MONEY_LINES.length]
        return { ok: false, paid: 0, line: shortLine }
      }
      ordersCompleted++
      const line = PAY_THANKS_LINES[paySeq++ % PAY_THANKS_LINES.length]
      cart = emptyCart()
      resetActive()
      stage = 'idle'
      return { ok: true, paid: amount, line }
    },

    help(purse: Purse): { ok: boolean; earned: number; line: ShortLine | null } {
      if (stage !== 'idle') return { ok: false, earned: 0, line: null }
      purse.earn(HELP_REWARD)
      helpedCount++
      const line = HELP_THANKS_LINES[helpSeq++ % HELP_THANKS_LINES.length]
      return { ok: true, earned: HELP_REWARD, line }
    },

    cancel(): boolean {
      if (stage === 'idle') return false
      cart = emptyCart()
      resetActive()
      stage = 'idle'
      return true
    },

    snapshot(): OrderSnapshot {
      return {
        stage,
        cart: { ...cart },
        total: cartTotal(cart),
        itemCount: cartCount(cart),
        bill,
        hasDrink,
        hasFood,
        drinkColor,
        drinkFoam,
        waitElapsed,
        waitDuration,
        waitProgress: this.waitProgress,
        served,
        bitesTaken,
        totalBites,
        glassLevel,
        activeLine: currentLine(),
        linesShown,
        shortLine,
        helpedCount,
        ordersCompleted,
      }
    },
  }
}

export type OrderMachine = ReturnType<typeof createOrderMachine>
