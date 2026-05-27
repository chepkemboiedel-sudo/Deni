// All monetary values are in KES. No floating-point rounding shortcuts —
// use precise arithmetic and only round at the display boundary.

export type CostModel = 'flatTerm' | 'daily'

export interface LoanInput {
  principal: number
  model: CostModel
  /** Percentage, e.g. 7.5 means 7.5% */
  rate: number
  termDays: number
  /** One-time fee percentage (daily model only), e.g. 1 means 1% */
  oneTimePct?: number
}

export interface LoanResult {
  fee: number
  total: number
  apr: number
  costPerDay: number
  severity: Severity
}

export type Severity = 'fair' | 'expensive' | 'very-expensive' | 'debt-trap'

export interface EarlyRepayResult {
  savings: number
  feePaid: number
  totalPaid: number
}

// ── Core loan math ────────────────────────────────────────────────────────────

export function calcLoan(input: LoanInput): LoanResult {
  const { principal, model, rate, termDays, oneTimePct = 0 } = input

  if (principal <= 0) throw new RangeError('principal must be positive')
  if (termDays <= 0) throw new RangeError('termDays must be positive')
  if (rate < 0) throw new RangeError('rate must be non-negative')

  let fee: number
  if (model === 'flatTerm') {
    fee = principal * (rate / 100)
  } else {
    // daily: accrues per day + optional one-time access fee
    fee = principal * (rate / 100) * termDays + principal * (oneTimePct / 100)
  }

  const total = principal + fee
  const apr = (fee / principal) * (365 / termDays) * 100
  const costPerDay = fee / termDays

  return { fee, total, apr, costPerDay, severity: severityOf(apr) }
}

// ── Severity classification ───────────────────────────────────────────────────

export function severityOf(apr: number): Severity {
  if (apr < 25) return 'fair'
  if (apr < 100) return 'expensive'
  if (apr < 250) return 'very-expensive'
  return 'debt-trap'
}

export const SEVERITY_LABELS: Record<Severity, string> = {
  fair: 'Fair',
  expensive: 'Expensive',
  'very-expensive': 'Very Expensive',
  'debt-trap': 'Debt-trap Zone',
}

export const SEVERITY_COLORS: Record<Severity, { bg: string; text: string; border: string }> = {
  fair: { bg: 'bg-green-light', text: 'text-green-dark', border: 'border-green' },
  expensive: { bg: 'bg-amber-light', text: 'text-amber-dark', border: 'border-amber' },
  'very-expensive': { bg: 'bg-red-light', text: 'text-red-dark', border: 'border-red' },
  'debt-trap': { bg: 'bg-crimson-light', text: 'text-crimson-dark', border: 'border-crimson' },
}

// ── Early-repayment savings (daily model only) ────────────────────────────────

export function calcEarlyRepay(
  input: Pick<LoanInput, 'principal' | 'rate' | 'termDays' | 'oneTimePct'>,
  repayInDays: number,
): EarlyRepayResult {
  const { principal, rate, termDays, oneTimePct = 0 } = input
  if (repayInDays <= 0) throw new RangeError('repayInDays must be positive')
  if (repayInDays >= termDays) return { savings: 0, feePaid: calcLoan({ ...input, model: 'daily' }).fee, totalPaid: principal + calcLoan({ ...input, model: 'daily' }).fee }

  const daysSaved = termDays - repayInDays
  const savings = principal * (rate / 100) * daysSaved

  const feePaid =
    principal * (rate / 100) * repayInDays + principal * (oneTimePct / 100)
  const totalPaid = principal + feePaid

  return { savings, feePaid, totalPaid }
}

// ── Avalanche payoff simulation ───────────────────────────────────────────────

export interface DebtInput {
  id: string
  label: string
  balance: number
  apr: number
}

export interface PayoffMonth {
  month: number
  /** Remaining balance on each debt after this month, keyed by id */
  balances: Record<string, number>
  interestPaid: number
  principalPaid: number
}

export type AvalancheResult =
  | {
      feasible: true
      months: number
      totalInterest: number
      projectedDate: Date
      schedule: PayoffMonth[]
    }
  | {
      feasible: false
      minNeeded: number
    }

export interface NudgeResult {
  extraPerMonth: number
  monthsSaved: number
  interestSaved: number
  newMonths: number
}

const MAX_MONTHS = 600

export function simulateAvalanche(
  debts: DebtInput[],
  monthlyBudget: number,
): AvalancheResult {
  if (debts.length === 0) {
    return { feasible: true, months: 0, totalInterest: 0, projectedDate: new Date(), schedule: [] }
  }

  // Check feasibility: budget must exceed total starting interest
  const startingInterest = debts.reduce((sum, d) => {
    return sum + d.balance * (d.apr / 100 / 12)
  }, 0)

  if (monthlyBudget <= startingInterest) {
    return { feasible: false, minNeeded: startingInterest }
  }

  // Work on mutable copies sorted highest APR first (avalanche)
  let balances = Object.fromEntries(debts.map((d) => [d.id, d.balance]))
  const aprs = Object.fromEntries(debts.map((d) => [d.id, d.apr]))

  let totalInterest = 0
  let month = 0
  const schedule: PayoffMonth[] = []

  while (month < MAX_MONTHS) {
    const remaining = Object.entries(balances).filter(([, b]) => b > 0)
    if (remaining.length === 0) break
    month++

    // 1. Accrue interest on each debt
    let monthInterest = 0
    for (const [id, balance] of remaining) {
      const interest = balance * (aprs[id]! / 100 / 12)
      balances[id] = balance + interest
      monthInterest += interest
    }
    totalInterest += monthInterest

    // 2. Pay: avalanche — sort remaining by APR descending, apply budget
    const sortedIds = remaining
      .map(([id]) => id)
      .sort((a, b) => aprs[b]! - aprs[a]!)

    let budgetLeft = monthlyBudget
    let principalPaid = 0

    for (const id of sortedIds) {
      if (budgetLeft <= 0) break
      const payment = Math.min(balances[id]!, budgetLeft)
      balances[id] = balances[id]! - payment
      principalPaid += payment - (balances[id]! < 0 ? balances[id]! : 0)
      budgetLeft -= payment
      if (balances[id]! < 0.005) balances[id] = 0 // clear floating dust
    }

    schedule.push({
      month,
      balances: { ...balances },
      interestPaid: monthInterest,
      principalPaid,
    })
  }

  if (month >= MAX_MONTHS) {
    // Effectively infeasible (will take > 50 years)
    return { feasible: false, minNeeded: startingInterest }
  }

  const projectedDate = new Date()
  projectedDate.setMonth(projectedDate.getMonth() + month)

  return { feasible: true, months: month, totalInterest, projectedDate, schedule }
}

export function calcNudge(
  debts: DebtInput[],
  monthlyBudget: number,
  extra = 1000,
): NudgeResult | null {
  const base = simulateAvalanche(debts, monthlyBudget)
  if (!base.feasible) return null

  const boosted = simulateAvalanche(debts, monthlyBudget + extra)
  if (!boosted.feasible) return null

  const monthsSaved = base.months - boosted.months
  if (monthsSaved <= 0) return null

  return {
    extraPerMonth: extra,
    monthsSaved,
    interestSaved: base.totalInterest - boosted.totalInterest,
    newMonths: boosted.months,
  }
}

// ── Blended APR across a portfolio ───────────────────────────────────────────

export function blendedApr(debts: DebtInput[]): number {
  const totalBalance = debts.reduce((s, d) => s + d.balance, 0)
  if (totalBalance === 0) return 0
  return debts.reduce((s, d) => s + d.apr * (d.balance / totalBalance), 0)
}

// ── Daily "bleed" cost ────────────────────────────────────────────────────────

/** Sum of costPerDay for all daily-rate debts in the portfolio */
export function dailyBleed(
  debts: Array<DebtInput & { model: CostModel; rate: number }>,
): number {
  return debts
    .filter((d) => d.model === 'daily')
    .reduce((sum, d) => sum + d.balance * (d.rate / 100), 0)
}

// ── KES formatter (used across the app) ──────────────────────────────────────

export function fmtKES(amount: number): string {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(Math.round(amount))
}

export function fmtMonths(months: number): string {
  if (months === 1) return '1 month'
  if (months < 12) return `${months} months`
  const years = Math.floor(months / 12)
  const rem = months % 12
  const yPart = years === 1 ? '1 year' : `${years} years`
  return rem === 0 ? yPart : `${yPart}, ${rem} mo`
}
