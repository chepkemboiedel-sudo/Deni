import { useState, useCallback } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Payment } from '../store/db'
import { fmtKES } from '../lib/finance'
import { Link } from 'react-router-dom'

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export default function PaymentsScreen() {
  const debts = useLiveQuery(() => db.debts.orderBy('createdAt').toArray(), [])
  const payments = useLiveQuery(
    () => db.payments.orderBy('createdAt').reverse().toArray(),
    [],
  )

  const [selectedDebtId, setSelectedDebtId] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)

  const logPayment = useCallback(async () => {
    const val = parseFloat(amount.replace(/,/g, ''))
    if (!selectedDebtId || isNaN(val) || val <= 0) return

    const debt = await db.debts.get(selectedDebtId)
    if (!debt) return

    const payment: Payment = {
      id: uid(),
      debtId: selectedDebtId,
      amount: val,
      date: new Date().toISOString().slice(0, 10),
      note: note.trim() || undefined,
      createdAt: Date.now(),
    }
    await db.payments.put(payment)

    // Reduce balance
    const newBalance = Math.max(0, debt.currentBalance - val)
    await db.debts.update(selectedDebtId, {
      currentBalance: newBalance,
      paid: newBalance === 0 ? 1 : 0,
    })

    setAmount('')
    setNote('')
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }, [selectedDebtId, amount, note])

  const groupedByDebt = (payments ?? []).reduce<Record<string, Payment[]>>((acc, p) => {
    if (!acc[p.debtId]) acc[p.debtId] = []
    acc[p.debtId]!.push(p)
    return acc
  }, {})

  const activeDebts = (debts ?? []).filter((d) => d.paid === 0)
  const paidDebts = (debts ?? []).filter((d) => d.paid === 1)

  if (!debts) return <div className="p-6 text-ink-muted">Loading…</div>

  return (
    <div className="p-4 space-y-5">
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold text-ink">Progress</h1>
        <p className="text-ink-muted text-sm mt-0.5">Log repayments and watch your balance shrink.</p>
      </header>

      {debts.length === 0 ? (
        <section className="card text-center py-10 space-y-3">
          <p className="text-4xl" aria-hidden="true">↑</p>
          <p className="text-ink-muted text-sm">No debts to track yet.</p>
          <Link to="/calculator" className="btn-primary inline-block">
            Add a debt
          </Link>
        </section>
      ) : (
        <>
          {/* Log payment form */}
          <section className="card space-y-4" aria-label="Log a payment">
            <h2 className="font-semibold text-ink">Log a repayment</h2>
            <div>
              <label className="block text-sm text-ink-muted mb-1" htmlFor="debt-select">
                Debt
              </label>
              <select
                id="debt-select"
                value={selectedDebtId}
                onChange={(e) => setSelectedDebtId(e.target.value)}
                className="w-full border border-black/20 rounded-xl px-3 py-2.5 text-ink bg-white focus:outline-none focus:ring-2 focus:ring-green"
              >
                <option value="">Choose debt…</option>
                {activeDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} — {fmtKES(d.currentBalance)} left
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-ink-muted mb-1" htmlFor="payment-amount">
                Amount paid (KES)
              </label>
              <input
                id="payment-amount"
                type="number"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 2000"
                className="w-full border border-black/20 rounded-xl px-3 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-green"
              />
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-green"
              aria-label="Payment note"
            />
            <button
              className={`w-full btn-primary ${saved ? 'opacity-60' : ''}`}
              onClick={() => void logPayment()}
              disabled={saved}
            >
              {saved ? 'Logged ✓' : 'Log payment'}
            </button>
          </section>

          {/* Active debts progress */}
          {activeDebts.length > 0 && (
            <section aria-label="Active debt progress">
              <h2 className="font-semibold text-ink mb-3">Active debts</h2>
              <ul className="space-y-3">
                {activeDebts.map((d) => {
                  const debtPayments = groupedByDebt[d.id] ?? []
                  const totalPaid = debtPayments.reduce((s, p) => s + p.amount, 0)
                  // progress = amount repaid / (amount repaid + remaining balance)
                  const paidPct = totalPaid + d.currentBalance > 0
                    ? Math.min(100, (totalPaid / (totalPaid + d.currentBalance)) * 100)
                    : 0
                  return (
                    <li key={d.id} className="card space-y-2">
                      <div className="flex justify-between">
                        <p className="font-semibold text-ink">{d.label}</p>
                        <p className="text-sm text-ink-muted">{fmtKES(d.currentBalance)} left</p>
                      </div>
                      <div className="h-2 bg-black/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green rounded-full"
                          style={{ width: `${paidPct}%` }}
                          role="progressbar"
                          aria-valuenow={paidPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${paidPct.toFixed(0)}% paid`}
                        />
                      </div>
                      <p className="text-xs text-ink-faint">
                        {fmtKES(totalPaid)} repaid · {d.apr.toFixed(0)}% APR
                      </p>
                      {paidPct > 0 && <p className="text-xs text-green">{paidPct.toFixed(0)}% repaid</p>}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* Cleared debts */}
          {paidDebts.length > 0 && (
            <section aria-label="Cleared debts">
              <h2 className="font-semibold text-ink mb-3">Cleared 🎉</h2>
              <ul className="space-y-2">
                {paidDebts.map((d) => (
                  <li key={d.id} className="card flex items-center gap-3">
                    <span className="text-green text-xl" aria-hidden="true">✓</span>
                    <div>
                      <p className="font-medium text-ink">{d.label}</p>
                      <p className="text-xs text-ink-muted">
                        Original: {fmtKES(d.principal)} · {d.apr.toFixed(0)}% APR
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
