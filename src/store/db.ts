import Dexie, { type EntityTable } from 'dexie'
import type { CostModel } from '../lib/finance'

export interface TrackedDebt {
  id: string
  label: string
  lenderId: string
  principal: number
  currentBalance: number
  model: CostModel
  rate: number
  termDays: number
  oneTimePct?: number
  apr: number
  startDate: string // ISO date
  paid: 0 | 1  // stored as number so IndexedDB range queries work reliably
  createdAt: number
}

export interface Payment {
  id: string
  debtId: string
  amount: number
  date: string // ISO date
  note?: string
  createdAt: number
}

export interface AppSettings {
  id: 'singleton'
  monthlyBudget: number
  monthlyIncome?: number
}

class DeniDB extends Dexie {
  debts!: EntityTable<TrackedDebt, 'id'>
  payments!: EntityTable<Payment, 'id'>
  settings!: EntityTable<AppSettings, 'id'>

  constructor() {
    super('deni')
    this.version(1).stores({
      debts: 'id, paid, createdAt',
      payments: 'id, debtId, date, createdAt',
      settings: 'id',
    })
  }
}

export const db = new DeniDB()

export async function getSettings(): Promise<AppSettings> {
  const s = await db.settings.get('singleton')
  return s ?? { id: 'singleton', monthlyBudget: 0 }
}

export async function saveSettings(patch: Partial<Omit<AppSettings, 'id'>>): Promise<void> {
  const current = await getSettings()
  await db.settings.put({ ...current, ...patch })
}
