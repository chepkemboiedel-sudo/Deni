import type { CostModel } from '../lib/finance'

export interface LenderPreset {
  id: string
  name: string
  model: CostModel
  rate: number
  termDays: number
  oneTimePct?: number
  tag: string
  note: string
}

// Last reviewed: 2026-05-26. These are typical figures, not guaranteed rates.
// Update this file whenever lenders change their pricing.
export const LENDERS: LenderPreset[] = [
  {
    id: 'mshwari',
    name: 'M-Shwari',
    model: 'flatTerm',
    rate: 7.5,
    termDays: 30,
    tag: 'Bank-backed',
    note: 'Fixed 30-day term. ~1.5% excise duty applies on the fee.',
  },
  {
    id: 'kcb-mpesa',
    name: 'KCB M-Pesa',
    model: 'flatTerm',
    rate: 9.06,
    termDays: 30,
    tag: 'Bank-backed',
    note: '~9% per 30-day loan.',
  },
  {
    id: 'timiza',
    name: 'Timiza (Absa)',
    model: 'flatTerm',
    rate: 7.25,
    termDays: 30,
    tag: 'Bank-backed',
    note: 'Available via *848#.',
  },
  {
    id: 'fuliza',
    name: 'Fuliza',
    model: 'daily',
    rate: 1,
    termDays: 30,
    oneTimePct: 1,
    tag: 'Overdraft',
    note: '1% access fee + ~1%/day. Clear it as fast as possible.',
  },
  {
    id: 'tala',
    name: 'Tala',
    model: 'daily',
    rate: 0.5,
    termDays: 30,
    tag: 'App lender',
    note: '~0.3–0.6%/day depending on your risk score.',
  },
  {
    id: 'branch',
    name: 'Branch',
    model: 'daily',
    rate: 0.6,
    termDays: 30,
    tag: 'App lender',
    note: 'Limits up to KES 300,000.',
  },
  {
    id: 'zenka',
    name: 'Zenka (Koro)',
    model: 'daily',
    rate: 0.5,
    termDays: 30,
    tag: 'App lender',
    note: 'First loan often at 0% promotional rate.',
  },
  {
    id: 'hustler',
    name: 'Hustler Fund',
    model: 'daily',
    rate: 0.0219,
    termDays: 14,
    tag: 'Government',
    note: '~8% per year — the cheapest credit in Kenya. Dial *254#.',
  },
  {
    id: 'sacco',
    name: 'SACCO Loan',
    model: 'flatTerm',
    rate: 1.5,
    termDays: 30,
    tag: 'Cooperative',
    note: '~1–3%/month. Requires SACCO membership and savings.',
  },
  {
    id: 'custom',
    name: 'Custom',
    model: 'flatTerm',
    rate: 0,
    termDays: 30,
    tag: 'Custom',
    note: 'Enter your own lender details.',
  },
]

export const DISCLAIMER =
  'Figures shown are typical as of May 2026. Confirm current rates with your lender before borrowing. This is not financial advice.'

export function getLenderById(id: string): LenderPreset | undefined {
  return LENDERS.find((l) => l.id === id)
}
