import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { LENDERS, DISCLAIMER, type LenderPreset } from '../data/lenders'
import {
  calcLoan,
  calcEarlyRepay,
  SEVERITY_COLORS,
  SEVERITY_LABELS,
  fmtKES,
} from '../lib/finance'
import { db } from '../store/db'
import type { TrackedDebt } from '../store/db'

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export default function CalculatorScreen() {
  const navigate = useNavigate()
  const [lenderId, setLenderId] = useState('mshwari')
  const [principal, setPrincipal] = useState('')
  const [customRate, setCustomRate] = useState('')
  const [customDays, setCustomDays] = useState('')
  const [customModel, setCustomModel] = useState<'flatTerm' | 'daily'>('flatTerm')
  const [customOneTime, setCustomOneTime] = useState('')
  const [trackLabel, setTrackLabel] = useState('')
  const [tracked, setTracked] = useState(false)

  const preset: LenderPreset | undefined = LENDERS.find((l) => l.id === lenderId)
  const isCustom = lenderId === 'custom'

  const effectivePreset = isCustom
    ? {
        ...preset!,
        rate: parseFloat(customRate) || 0,
        termDays: parseInt(customDays) || 30,
        model: customModel,
        oneTimePct: parseFloat(customOneTime) || 0,
      }
    : preset!

  const principalVal = parseFloat(principal.replace(/,/g, '')) || 0

  const result = useMemo(() => {
    if (principalVal <= 0 || !effectivePreset) return null
    try {
      return calcLoan({
        principal: principalVal,
        model: effectivePreset.model,
        rate: effectivePreset.rate,
        termDays: effectivePreset.termDays,
        oneTimePct: effectivePreset.oneTimePct ?? 0,
      })
    } catch {
      return null
    }
  }, [principalVal, effectivePreset])

  const saccoResult = useMemo(() => {
    if (principalVal <= 0) return null
    return calcLoan({ principal: principalVal, model: 'flatTerm', rate: 1.5, termDays: 30 })
  }, [principalVal])

  const earlyRepay15 = useMemo(() => {
    if (!result || effectivePreset.model !== 'daily' || principalVal <= 0) return null
    if (effectivePreset.termDays <= 15) return null
    return calcEarlyRepay(
      {
        principal: principalVal,
        rate: effectivePreset.rate,
        termDays: effectivePreset.termDays,
        oneTimePct: effectivePreset.oneTimePct ?? 0,
      },
      Math.floor(effectivePreset.termDays / 2),
    )
  }, [result, effectivePreset, principalVal])

  const sev = result?.severity
  const colors = sev ? SEVERITY_COLORS[sev] : null

  async function handleTrack() {
    if (!result || !effectivePreset || principalVal <= 0) return
    const label = trackLabel.trim() || effectivePreset.name
    const debt: TrackedDebt = {
      id: uid(),
      label,
      lenderId,
      principal: principalVal,
      currentBalance: result.total,
      model: effectivePreset.model,
      rate: effectivePreset.rate,
      termDays: effectivePreset.termDays,
      oneTimePct: effectivePreset.oneTimePct,
      apr: result.apr,
      startDate: new Date().toISOString().slice(0, 10),
      paid: 0,
      createdAt: Date.now(),
    }
    await db.debts.put(debt)
    setTracked(true)
    setTimeout(() => void navigate('/'), 800)
  }

  return (
    <div className="p-4 space-y-5">
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold text-ink">Calculator</h1>
        <p className="text-ink-muted text-sm mt-0.5">Find the real cost before you borrow.</p>
      </header>

      {/* Lender picker */}
      <section className="card space-y-4">
        <div>
          <label className="block text-sm font-medium text-ink mb-1" htmlFor="lender-select">
            Lender
          </label>
          <select
            id="lender-select"
            value={lenderId}
            onChange={(e) => {
              setLenderId(e.target.value)
              setTracked(false)
            }}
            className="w-full border border-black/20 rounded-xl px-3 py-2.5 text-ink bg-white focus:outline-none focus:ring-2 focus:ring-green"
          >
            {LENDERS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} — {l.tag}
              </option>
            ))}
          </select>
          {preset && !isCustom && (
            <p className="text-xs text-ink-muted mt-1">{preset.note}</p>
          )}
        </div>

        {isCustom && (
          <div className="space-y-3">
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs text-ink-muted mb-1" htmlFor="custom-rate">
                  Fee rate (%)
                </label>
                <input
                  id="custom-rate"
                  type="number"
                  inputMode="decimal"
                  value={customRate}
                  onChange={(e) => setCustomRate(e.target.value)}
                  placeholder="e.g. 7.5"
                  className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-green"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-ink-muted mb-1" htmlFor="custom-days">
                  Term (days)
                </label>
                <input
                  id="custom-days"
                  type="number"
                  inputMode="numeric"
                  value={customDays}
                  onChange={(e) => setCustomDays(e.target.value)}
                  placeholder="30"
                  className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-green"
                />
              </div>
            </div>
            <div className="flex gap-4">
              {(['flatTerm', 'daily'] as const).map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                  <input
                    type="radio"
                    name="model"
                    value={m}
                    checked={customModel === m}
                    onChange={() => setCustomModel(m)}
                    className="accent-green"
                  />
                  {m === 'flatTerm' ? 'Flat fee' : 'Daily rate'}
                </label>
              ))}
            </div>
            {customModel === 'daily' && (
              <div>
                <label className="block text-xs text-ink-muted mb-1" htmlFor="custom-onetime">
                  One-time fee (%)
                </label>
                <input
                  id="custom-onetime"
                  type="number"
                  inputMode="decimal"
                  value={customOneTime}
                  onChange={(e) => setCustomOneTime(e.target.value)}
                  placeholder="0"
                  className="w-full border border-black/20 rounded-xl px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-green"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-ink mb-1" htmlFor="principal-input">
            Amount to borrow (KES)
          </label>
          <input
            id="principal-input"
            type="number"
            inputMode="numeric"
            value={principal}
            onChange={(e) => {
              setPrincipal(e.target.value)
              setTracked(false)
            }}
            placeholder="e.g. 10,000"
            className="w-full border border-black/20 rounded-xl px-3 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-green"
          />
        </div>
      </section>

      {/* Results */}
      {result && colors && (
        <>
          <section
            className={`rounded-2xl p-5 space-y-4 border ${colors.bg} ${colors.border}`}
            aria-label="Loan cost breakdown"
          >
            {/* Severity banner */}
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold ${colors.bg} ${colors.text}`}>
              <span aria-hidden="true">{sev === 'fair' ? '●' : sev === 'expensive' ? '◆' : sev === 'very-expensive' ? '▲' : '⚠'}</span>
              {SEVERITY_LABELS[result.severity]} — {result.apr.toFixed(0)}% APR
            </div>

            {/* APR meter */}
            <AprMeter apr={result.apr} />

            <div className="grid grid-cols-2 gap-3">
              <ResultStat label="You repay" value={fmtKES(result.total)} />
              <ResultStat label="Total fee" value={fmtKES(result.fee)} />
              <ResultStat
                label="Daily cost"
                value={fmtKES(result.costPerDay) + '/day'}
              />
              <ResultStat
                label="Term"
                value={`${effectivePreset.termDays} days`}
              />
            </div>
          </section>

          {/* SACCO comparison */}
          {saccoResult && sev !== 'fair' && (
            <section className="card space-y-1" aria-label="SACCO comparison">
              <p className="text-sm font-medium text-ink">vs. SACCO alternative</p>
              <p className="text-xs text-ink-muted">
                A SACCO loan at ~1.5%/month for the same amount would cost{' '}
                <strong className="text-green">{fmtKES(saccoResult.fee)}</strong> —
                saving you <strong className="text-green">{fmtKES(result.fee - saccoResult.fee)}</strong>.
              </p>
            </section>
          )}

          {/* Early repay nudge */}
          {earlyRepay15 && (
            <section className="card space-y-1" aria-label="Early repayment savings">
              <p className="text-sm font-medium text-ink">Repay early, save more</p>
              <p className="text-xs text-ink-muted">
                Repay in{' '}
                <strong>{Math.floor(effectivePreset.termDays / 2)} days</strong> instead of{' '}
                {effectivePreset.termDays} and save{' '}
                <strong className="text-green">{fmtKES(earlyRepay15.savings)}</strong> in
                daily fees.
              </p>
            </section>
          )}

          {/* Track button */}
          <div className="space-y-2">
            <input
              type="text"
              value={trackLabel}
              onChange={(e) => setTrackLabel(e.target.value)}
              placeholder={`Label (e.g. "Tala loan May")`}
              className="w-full border border-black/20 rounded-xl px-3 py-2.5 text-ink focus:outline-none focus:ring-2 focus:ring-green"
              aria-label="Debt label"
            />
            <button
              className={`w-full btn-primary ${tracked ? 'opacity-60' : ''}`}
              onClick={() => void handleTrack()}
              disabled={tracked}
            >
              {tracked ? 'Added to your plan ✓' : 'Track this debt →'}
            </button>
          </div>

          <p className="text-xs text-ink-faint">{DISCLAIMER}</p>
        </>
      )}
    </div>
  )
}

function AprMeter({ apr }: { apr: number }) {
  // Scale: 0–500% mapped to 0–100% width, clamped
  const pct = Math.min(100, (apr / 500) * 100)
  const color =
    apr < 25 ? 'bg-green' : apr < 100 ? 'bg-amber' : apr < 250 ? 'bg-red' : 'bg-crimson'

  return (
    <div aria-label={`APR meter: ${apr.toFixed(0)}%`}>
      <div className="h-3 bg-black/10 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${color}`}
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={apr}
          aria-valuemin={0}
          aria-valuemax={500}
        />
      </div>
      <div className="flex justify-between text-xs text-ink-faint mt-0.5">
        <span>0%</span>
        <span>500% APR</span>
      </div>
    </div>
  )
}

function ResultStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-ink-muted">{label}</p>
      <p className="text-lg font-bold text-ink">{value}</p>
    </div>
  )
}
