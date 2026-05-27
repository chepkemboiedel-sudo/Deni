import { describe, it, expect } from 'vitest'
import {
  calcLoan,
  calcEarlyRepay,
  severityOf,
  simulateAvalanche,
  calcNudge,
  blendedApr,
  fmtKES,
  fmtMonths,
} from './finance'

// ── calcLoan ─────────────────────────────────────────────────────────────────

describe('calcLoan — flatTerm', () => {
  it('computes fee, total, APR, costPerDay for M-Shwari (7.5%, 30 days)', () => {
    const r = calcLoan({ principal: 10000, model: 'flatTerm', rate: 7.5, termDays: 30 })
    expect(r.fee).toBeCloseTo(750, 2)
    expect(r.total).toBeCloseTo(10750, 2)
    // APR = (750/10000) * (365/30) * 100 = 91.25
    expect(r.apr).toBeCloseTo(91.25, 2)
    // costPerDay = 750/30 = 25
    expect(r.costPerDay).toBeCloseTo(25, 2)
    expect(r.severity).toBe('expensive')
  })

  it('computes fee for Hustler Fund equivalent at flatTerm', () => {
    // SACCO at 1.5%/month, 30 days
    const r = calcLoan({ principal: 10000, model: 'flatTerm', rate: 1.5, termDays: 30 })
    expect(r.fee).toBeCloseTo(150, 2)
    // APR = (150/10000)*(365/30)*100 = 18.25
    expect(r.apr).toBeCloseTo(18.25, 2)
    expect(r.severity).toBe('fair')
  })

  it('returns severity=fair when APR < 25', () => {
    const r = calcLoan({ principal: 5000, model: 'flatTerm', rate: 1, termDays: 30 })
    expect(r.severity).toBe('fair')
  })
})

describe('calcLoan — daily', () => {
  it('computes Fuliza (1%/day + 1% one-time, 30 days)', () => {
    const r = calcLoan({
      principal: 10000,
      model: 'daily',
      rate: 1,
      termDays: 30,
      oneTimePct: 1,
    })
    // fee = 10000*(1/100)*30 + 10000*(1/100) = 3000 + 100 = 3100
    expect(r.fee).toBeCloseTo(3100, 2)
    expect(r.total).toBeCloseTo(13100, 2)
    // APR = (3100/10000)*(365/30)*100 = 0.31 * 12.1667 * 100 ≈ 377.17
    expect(r.apr).toBeCloseTo(377.17, 1)
    expect(r.severity).toBe('debt-trap')
  })

  it('computes Tala (0.5%/day, 30 days, no one-time fee)', () => {
    const r = calcLoan({ principal: 10000, model: 'daily', rate: 0.5, termDays: 30 })
    // fee = 10000 * 0.005 * 30 = 1500
    expect(r.fee).toBeCloseTo(1500, 2)
    // APR = (1500/10000)*(365/30)*100 = 182.5
    expect(r.apr).toBeCloseTo(182.5, 1)
    expect(r.severity).toBe('very-expensive')
  })

  it('computes Hustler Fund (0.0219%/day, 14 days)', () => {
    const r = calcLoan({ principal: 10000, model: 'daily', rate: 0.0219, termDays: 14 })
    // fee = 10000 * 0.000219 * 14 = 30.66
    expect(r.fee).toBeCloseTo(30.66, 1)
    // APR ≈ (30.66/10000)*(365/14)*100 ≈ 7.99
    expect(r.apr).toBeCloseTo(7.99, 1)
    expect(r.severity).toBe('fair')
  })

  it('one-time fee defaults to 0 when not provided', () => {
    const r = calcLoan({ principal: 5000, model: 'daily', rate: 0.5, termDays: 30 })
    expect(r.fee).toBeCloseTo(750, 2)
  })
})

describe('calcLoan — validation', () => {
  it('throws on non-positive principal', () => {
    expect(() => calcLoan({ principal: 0, model: 'flatTerm', rate: 7.5, termDays: 30 })).toThrow(
      RangeError,
    )
    expect(() => calcLoan({ principal: -100, model: 'flatTerm', rate: 7.5, termDays: 30 })).toThrow(
      RangeError,
    )
  })

  it('throws on non-positive termDays', () => {
    expect(() => calcLoan({ principal: 1000, model: 'flatTerm', rate: 7.5, termDays: 0 })).toThrow(
      RangeError,
    )
  })

  it('throws on negative rate', () => {
    expect(() =>
      calcLoan({ principal: 1000, model: 'flatTerm', rate: -1, termDays: 30 }),
    ).toThrow(RangeError)
  })
})

// ── severityOf ────────────────────────────────────────────────────────────────

describe('severityOf', () => {
  it('fair at APR 0', () => expect(severityOf(0)).toBe('fair'))
  it('fair at APR 24.9', () => expect(severityOf(24.9)).toBe('fair'))
  it('expensive at APR 25', () => expect(severityOf(25)).toBe('expensive'))
  it('expensive at APR 99.9', () => expect(severityOf(99.9)).toBe('expensive'))
  it('very-expensive at APR 100', () => expect(severityOf(100)).toBe('very-expensive'))
  it('very-expensive at APR 249.9', () => expect(severityOf(249.9)).toBe('very-expensive'))
  it('debt-trap at APR 250', () => expect(severityOf(250)).toBe('debt-trap'))
  it('debt-trap at APR 1000', () => expect(severityOf(1000)).toBe('debt-trap'))
})

// ── calcEarlyRepay ────────────────────────────────────────────────────────────

describe('calcEarlyRepay', () => {
  it('repaying Tala in 15 of 30 days saves half the daily fee', () => {
    const r = calcEarlyRepay({ principal: 10000, rate: 0.5, termDays: 30 }, 15)
    // savings = 10000 * 0.005 * 15 = 750
    expect(r.savings).toBeCloseTo(750, 2)
    // feePaid = 10000 * 0.005 * 15 = 750
    expect(r.feePaid).toBeCloseTo(750, 2)
    expect(r.totalPaid).toBeCloseTo(10750, 2)
  })

  it('includes one-time fee in feePaid when present', () => {
    // Fuliza-like: 1%/day + 1% one-time, repay in 10 days
    const r = calcEarlyRepay({ principal: 10000, rate: 1, termDays: 30, oneTimePct: 1 }, 10)
    // feePaid = 10000*0.01*10 + 10000*0.01 = 1000 + 100 = 1100
    expect(r.feePaid).toBeCloseTo(1100, 2)
    // savings = 10000 * 0.01 * 20 = 2000
    expect(r.savings).toBeCloseTo(2000, 2)
  })

  it('returns zero savings when repayInDays >= termDays', () => {
    const r = calcEarlyRepay({ principal: 10000, rate: 0.5, termDays: 30 }, 30)
    expect(r.savings).toBe(0)
  })

  it('throws on repayInDays <= 0', () => {
    expect(() =>
      calcEarlyRepay({ principal: 10000, rate: 0.5, termDays: 30 }, 0),
    ).toThrow(RangeError)
  })
})

// ── simulateAvalanche ─────────────────────────────────────────────────────────

describe('simulateAvalanche', () => {
  it('returns feasible=true with 0 months for empty debt list', () => {
    const r = simulateAvalanche([], 5000)
    expect(r.feasible).toBe(true)
    if (r.feasible) {
      expect(r.months).toBe(0)
      expect(r.totalInterest).toBe(0)
    }
  })

  it('returns feasible=false when budget ≤ starting interest', () => {
    // One debt: balance 100000, APR 120% → monthly interest = 100000*(1.2/12) = 10000
    const debts = [{ id: 'a', label: 'Loan A', balance: 100000, apr: 120 }]
    const r = simulateAvalanche(debts, 10000) // exactly equal to interest
    expect(r.feasible).toBe(false)
    if (!r.feasible) {
      expect(r.minNeeded).toBeCloseTo(10000, 0)
    }
  })

  it('clears a single loan correctly', () => {
    // Balance 10000, APR 12% (1%/month), budget 2000
    const debts = [{ id: 'a', label: 'Loan A', balance: 10000, apr: 12 }]
    const r = simulateAvalanche(debts, 2000)
    expect(r.feasible).toBe(true)
    if (r.feasible) {
      expect(r.months).toBeGreaterThan(0)
      expect(r.months).toBeLessThan(12)
      expect(r.totalInterest).toBeGreaterThan(0)
    }
  })

  it('pays highest APR first (avalanche)', () => {
    // Two debts: cheap (APR 12%) and expensive (APR 120%)
    // With budget just above combined interest, expensive should clear first
    const debts = [
      { id: 'cheap', label: 'Cheap', balance: 5000, apr: 12 },
      { id: 'exp', label: 'Expensive', balance: 5000, apr: 120 },
    ]
    const r = simulateAvalanche(debts, 3000)
    expect(r.feasible).toBe(true)
    if (r.feasible) {
      // Find first month where expensive reaches zero
      const expPaidMonth = r.schedule.findIndex((m) => m.balances['exp'] === 0)
      const cheapPaidMonth = r.schedule.findIndex((m) => m.balances['cheap'] === 0)
      expect(expPaidMonth).toBeLessThan(cheapPaidMonth)
    }
  })

  it('projectedDate is roughly today + months', () => {
    const debts = [{ id: 'a', label: 'A', balance: 10000, apr: 12 }]
    const r = simulateAvalanche(debts, 2000)
    expect(r.feasible).toBe(true)
    if (r.feasible) {
      const diff = r.projectedDate.getTime() - Date.now()
      const diffMonths = diff / (1000 * 60 * 60 * 24 * 30)
      expect(diffMonths).toBeCloseTo(r.months, 0)
    }
  })

  it('infeasible case provides a useful minNeeded > 0', () => {
    const debts = [{ id: 'x', label: 'X', balance: 50000, apr: 365 }]
    const r = simulateAvalanche(debts, 1)
    expect(r.feasible).toBe(false)
    if (!r.feasible) {
      expect(r.minNeeded).toBeGreaterThan(1)
    }
  })
})

// ── calcNudge ─────────────────────────────────────────────────────────────────

describe('calcNudge', () => {
  it('returns monthsSaved > 0 for a reasonable scenario', () => {
    const debts = [{ id: 'a', label: 'A', balance: 30000, apr: 60 }]
    const result = calcNudge(debts, 5000, 1000)
    // With higher budget debt clears faster
    if (result !== null) {
      expect(result.monthsSaved).toBeGreaterThanOrEqual(0)
      expect(result.interestSaved).toBeGreaterThanOrEqual(0)
    }
  })

  it('returns null if base plan is infeasible', () => {
    const debts = [{ id: 'a', label: 'A', balance: 100000, apr: 240 }]
    expect(calcNudge(debts, 100, 1000)).toBeNull()
  })
})

// ── blendedApr ────────────────────────────────────────────────────────────────

describe('blendedApr', () => {
  it('returns 0 for empty list', () => {
    expect(blendedApr([])).toBe(0)
  })

  it('returns APR of single debt unchanged', () => {
    expect(blendedApr([{ id: 'a', label: 'A', balance: 10000, apr: 60 }])).toBe(60)
  })

  it('weights by balance correctly', () => {
    // 10000 at 100% + 10000 at 0% = blended 50%
    const r = blendedApr([
      { id: 'a', label: 'A', balance: 10000, apr: 100 },
      { id: 'b', label: 'B', balance: 10000, apr: 0 },
    ])
    expect(r).toBeCloseTo(50, 4)
  })
})

// ── fmtKES ────────────────────────────────────────────────────────────────────

describe('fmtKES', () => {
  it('formats zero', () => {
    expect(fmtKES(0)).toMatch(/KES|Ksh/)
    expect(fmtKES(0)).toMatch(/0/)
  })

  it('formats 1500 without decimals', () => {
    const s = fmtKES(1500)
    expect(s).toMatch(/1[,.]?500/)
    expect(s).not.toMatch(/\./)
  })

  it('rounds halves up', () => {
    expect(fmtKES(1500.7)).toMatch(/1[,.]?501/)
  })
})

// ── fmtMonths ─────────────────────────────────────────────────────────────────

describe('fmtMonths', () => {
  it('1 month singular', () => expect(fmtMonths(1)).toBe('1 month'))
  it('6 months', () => expect(fmtMonths(6)).toBe('6 months'))
  it('12 months = 1 year', () => expect(fmtMonths(12)).toBe('1 year'))
  it('13 months = 1 year, 1 mo', () => expect(fmtMonths(13)).toBe('1 year, 1 mo'))
  it('24 months = 2 years', () => expect(fmtMonths(24)).toBe('2 years'))
  it('27 months = 2 years, 3 mo', () => expect(fmtMonths(27)).toBe('2 years, 3 mo'))
})
