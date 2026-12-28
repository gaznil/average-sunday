// Rupee purse for the walk-in tea shop: starts at 250, persists in localStorage inside try/catch.
export const STARTING_RUPEES = 250
export const HELP_REWARD = 40
export const PURSE_STORAGE_KEY = 'sunday-hotel-purse'

export interface PurseStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export interface Purse {
  readonly balance: number
  readonly lastChange: number
  readonly changeSeq: number
  canAfford(amount: number): boolean
  spend(amount: number): boolean
  earn(amount: number): number
  set(amount: number): number
}

function defaultStorage(): PurseStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

function readBalance(storage: PurseStorage | null): number {
  if (!storage) return STARTING_RUPEES
  try {
    const raw = storage.getItem(PURSE_STORAGE_KEY)
    if (raw === null) return STARTING_RUPEES
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed)
  } catch {
    /* private browsing or blocked storage */
  }
  return STARTING_RUPEES
}

function writeBalance(storage: PurseStorage | null, value: number): void {
  if (!storage) return
  try {
    storage.setItem(PURSE_STORAGE_KEY, String(value))
  } catch {
    /* private browsing or quota */
  }
}

export function createPurse(storage: PurseStorage | null = defaultStorage()): Purse {
  let balance = readBalance(storage)
  let lastChange = 0
  let changeSeq = 0

  function commit(next: number): void {
    const clamped = Math.max(0, Math.round(next))
    const delta = clamped - balance
    balance = clamped
    lastChange = delta
    if (delta !== 0) changeSeq++
    writeBalance(storage, balance)
  }

  return {
    get balance() { return balance },
    get lastChange() { return lastChange },
    get changeSeq() { return changeSeq },
    canAfford(amount: number): boolean {
      return amount >= 0 && balance >= Math.round(amount)
    },
    spend(amount: number): boolean {
      const cost = Math.round(amount)
      if (cost < 0 || balance < cost) return false
      if (cost === 0) return true
      commit(balance - cost)
      return true
    },
    earn(amount: number): number {
      const gain = Math.round(amount)
      if (gain > 0) commit(balance + gain)
      return balance
    },
    set(amount: number): number {
      commit(amount)
      return balance
    },
  }
}

let shared: Purse | undefined

/** The player's live balance for every shop in this game session. */
export function playerPurse(): Purse {
  return shared ??= createPurse()
}
