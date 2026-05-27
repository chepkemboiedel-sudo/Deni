import { useState, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db, getSettings, saveSettings, type TrackedDebt } from '../store/db'
import {
  simulateAvalanche,
  calcNudge,
  blendedApr,
  fmtKES,
  fmtMonths,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  severityOf,
} from '../lib/finance'
import type { DebtInput } from '../lib/finance'

function toDebtInput(d: TrackedDebt): DebtInput {
  return { id: d.id, label: d.label, balance: d.currentBalance, apr: d.apr }
}

export default function PlanScreen() {
  const debts = useLiveQuery(() => db.debts.where('paid').equals(0).sortBy('createdAt'), [])
  const settings = useLiveQuery(() => getSettings(), [])

  const [budgetInput, setBudgetInput] = useState('')
  const [editingBudget, setEditingBudget] = useState(false)

  const activeDebts = debts ?? []
  const budget = settings?.monthlyBudget ?? 0
  const income = settings?.monthlyIncome

  const debtInputs = activeDebts.map(toDebtInput)
  const totalOwed = debtInputs.reduce((s, d) => s + d.balance, 0)
  const blended = blendedApr(debtInputs)
  const plan = debtInputs.length > 0 ? simulateAvalanche(debtInputs, budget) : null
  const nudge = plan?.feasible ? calcNudge(debtInputs, budget) : null

  const sortedByApr = [...debtInputs].sort((a, b) => b.apr - a.apr)
  const debtBudgetRatio = income && budget > 0 ? budget / income : null
  const budgetWarning = debtBudgetRatio !== null && debtBudgetRatio > 0.35

  const saveBudget = useCallback(async () => {
    const val = parseFloat(budgetInput.replace(/,/g, ''))
    if (!isNaN(val) && val >= 0) await saveSettings({ monthlyBudget: val })
    setEditingBudget(false)
  }, [budgetInput])

  const saveIncome = useCallback(async (raw: string) => {
    const val = parseFloat(raw.replace(/,/g, ''))
    if (!isNaN(val) && val > 0) await saveSettings({ monthlyIncome: val })
  }, [])

  const markPaid = useCallback(async (id: string) => {
    await db.debts.update(id, { paid: 1 })
  }, [])

  if (!debts || !settings) {
    return <div className="p-6 text-ink-muted">Loading…</div>
  }

  return (
    <div className="p-4 space-y-5">
      {/* Header */}
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold text-ink">Your Plan</h1>
        <p className="text-ink-muted text-sm mt-0.5">Pay off the most expensive debt first.</p>
      </header>

      {activeDebts.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {/* Portfolio summary */}
          <section className="card space-y-3" aria-label="Portfolio summary">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Total owed" value={fmtKES(totalOwed)} />
              <Stat label="Blended APR" value={`${blended.toFixed(1)}%`} sub={SEVERITY_LABELS[severityOf(blended)]} />
            </div>
          </section>

          {/* Budget input */}
          <section className="card space-y-3" aria-label="Monthly budget">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-ink">Monthly repayment budget</h2>
              {!editingBudget && (
                <button
                  className="text-sm text-green underline"
                  onClick={() => {
                    setBudgetInput(budget > 0 ? String(budget) : '')
                    setEditingBudget(true)
                  }}
                >
                  {budget > 0 ? 'Edit' : 'Set budget'}
                </button>
              )}
            </div>

            {editingBudget ? (
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="e.g. 5000"
                  className="flex-1 border border-black/20 rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-green"
                  aria-label="Monthly budget in KES"
                />
                <button className="btn-primary text-sm" onClick={() => void saveBudget()}>
                  Save
                </button>
              </div>
            ) : budget > 0 ? (
              <p className="text-2xl font-bold text-ink">{fmtKES(budget)}</p>
            ) : null}

            {/* Optional income check */}
            <div className="space-y-1">
              <label className="text-xs text-ink-muted" htmlFor="income-input">
                Monthly net income (optional — checks the 35% rule)
              </label>
              <input
                id="income-input"
                type="number"
                inputMode="numeric"
                defaultValue={income ?? ''}
                onBlur={(e) => void saveIncome(e.target.value)}
                placeholder="e.g. 30000"
                className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-green"
              />
            </div>

            {budgetWarning && (
              <p className="text-xs text-amber bg-amber-light px-3 py-2 rounded-lg">
                Your debt budget is {((debtBudgetRatio ?? 0) * 100).toFixed(0)}% of income — above
                the recommended 35%. Try to reduce expenses.
              </p>
            )}
          </section>

          {/* Freedom projection */}
          {budget > 0 && plan && (
            <FreedomCard plan={plan} nudge={nudge} totalInterest={plan.feasible ? plan.totalInterest : 0} />
          )}

          {/* Ranked payoff list */}
          <section aria-label="Debt list">
            <h2 className="font-semibold text-ink mb-3">Pay off in this order</h2>
            <ol className="space-y-3">
              {sortedByApr.map((d, i) => {
                const sev = severityOf(d.apr)
                const colors = SEVERITY_COLORS[sev]
                return (
                  <li key={d.id} className="card flex items-center gap-4">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${colors.bg} ${colors.text}`}
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-ink truncate">{d.label}</p>
                      <p className="text-sm text-ink-muted">
                        {fmtKES(d.balance)} · {d.apr.toFixed(0)}% APR
                      </p>
                    </div>
                    <button
                      className="text-xs text-ink-faint border border-black/10 rounded-lg px-2 py-1 shrink-0"
                      onClick={() => void markPaid(d.id)}
                      aria-label={`Mark ${d.label} as paid`}
                    >
                      Paid ✓
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>

          <ResetSection />
        </>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="text-xl font-bold text-ink">{value}</p>
      {sub && <p className="text-xs text-ink-muted">{sub}</p>}
    </div>
  )
}

function FreedomCard({
  plan,
  nudge,
  totalInterest,
}: {
  plan: ReturnType<typeof simulateAvalanche>
  nudge: ReturnType<typeof calcNudge>
  totalInterest: number
}) {
  if (!plan.feasible) {
    return (
      <section
        className="bg-crimson-light border border-crimson rounded-2xl p-5 space-y-2"
        aria-label="Debt trap warning"
      >
        <h2 className="font-display text-lg font-bold text-crimson-dark">Debt-trap warning</h2>
        <p className="text-sm text-crimson-dark">
          Your current budget only covers interest — your balance will{' '}
          <strong>never shrink</strong>. You need at least{' '}
          <strong>{fmtKES(plan.minNeeded)}</strong> per month just to stop growing.
        </p>
      </section>
    )
  }

  const { months, projectedDate } = plan
  const projStr = projectedDate.toLocaleDateString('en-KE', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <section
      className="bg-green-light border border-green rounded-2xl p-5 space-y-3"
      aria-label="Freedom projection"
    >
      <h2 className="font-display text-lg font-bold text-green-dark">
        Debt-free in {fmtMonths(months)}
      </h2>
      <p className="text-sm text-green-dark">
        Projected: <strong>{projStr}</strong> · Total fees paid:{' '}
        <strong>{fmtKES(totalInterest)}</strong>
      </p>
      {nudge && nudge.monthsSaved > 0 && (
        <p className="text-sm text-ink-muted border-t border-green/30 pt-3">
          Add <strong>{fmtKES(nudge.extraPerMonth)}</strong>/month → free in{' '}
          <strong>{fmtMonths(nudge.newMonths)}</strong>, saving{' '}
          <strong>{fmtKES(nudge.interestSaved)}</strong> in fees.
        </p>
      )}
    </section>
  )
}

function ResetSection() {
  const [confirming, setConfirming] = useState(false)

  const handleReset = useCallback(async () => {
    await db.debts.clear()
    await db.payments.clear()
    await db.settings.clear()
    setConfirming(false)
  }, [])

  return (
    <section className="pt-2 pb-4 text-center">
      {!confirming ? (
        <button
          className="text-xs text-ink-faint underline"
          onClick={() => setConfirming(true)}
        >
          Reset all data
        </button>
      ) : (
        <div className="card space-y-3">
          <p className="text-sm text-ink font-medium">Erase all debts and payments?</p>
          <p className="text-xs text-ink-muted">This cannot be undone.</p>
          <div className="flex gap-2">
            <button
              className="flex-1 btn-ghost text-sm border border-black/10"
              onClick={() => setConfirming(false)}
            >
              Cancel
            </button>
            <button
              className="flex-1 bg-red text-white font-medium px-4 py-2 rounded-xl text-sm"
              onClick={() => void handleReset()}
            >
              Yes, reset
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function EmptyState() {
  return (
    <section className="card text-center py-10 space-y-4">
      <p className="text-4xl" aria-hidden="true">
        ◎
      </p>
      <h2 className="font-display text-xl font-semibold text-ink">No debts tracked yet</h2>
      <p className="text-ink-muted text-sm">
        Use the Calculator to work out the real cost of a loan, then tap "Track this debt" to add it
        here.
      </p>
      <Link to="/calculator" className="btn-primary inline-block">
        Open Calculator
      </Link>
    </section>
  )
}
