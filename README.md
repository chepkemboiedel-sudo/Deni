# Deni — Know Your Debt

A debt-clarity PWA for Kenyan borrowers. Converts lender flat fees to real APR, tracks all your loans in one place, and produces an avalanche payoff plan so you know exactly when you'll be free.

Live demo: https://chepkemboiedel-sudo.github.io/Deni/

## Quick start

```
npm install
npm run dev      # dev server at http://localhost:5173
npm run build    # production build → dist/
npm run test     # 42 unit tests (Vitest)
npm run lint     # ESLint + TypeScript strict
npm run format   # Prettier
```

## Financial model

All logic lives in `src/lib/finance.ts`.

- **flatTerm loans** — fee = `principal × rate%` (no early-repayment discount)
- **daily loans** — fee = `principal × rate% × days + principal × oneTimePct%`
- **APR** = `(fee / principal) × (365 / termDays) × 100`
- **Severity bands**: Fair (<25%), Expensive (25–99%), Very Expensive (100–249%), Debt-trap (≥250%)
- **Avalanche simulation** — highest APR first; detects infeasible budgets; projects freedom date
- Currency: always `KES` via `Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 })`

## Updating lender rates

Edit `src/data/lenders.ts`. Update the `// Last reviewed:` comment at the top.
All presets have a `note` field explaining the source. Rates shown in the UI carry a disclaimer.

## Storage

All data is local-only (IndexedDB via Dexie). No backend, no analytics, no accounts.
Schema: `debts`, `payments`, `settings` tables — see `src/store/db.ts`.
