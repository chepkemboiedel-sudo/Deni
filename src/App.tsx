import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import PlanScreen from './screens/PlanScreen'
import CalculatorScreen from './screens/CalculatorScreen'
import PaymentsScreen from './screens/PaymentsScreen'
import LearnScreen from './screens/LearnScreen'

const NAV_ITEMS = [
  { to: '/', label: 'Plan', icon: '◎' },
  { to: '/calculator', label: 'Calculator', icon: '≋' },
  { to: '/payments', label: 'Progress', icon: '↑' },
  { to: '/learn', label: 'Learn', icon: '✦' },
] as const

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen max-w-lg mx-auto">
        <main className="flex-1 pb-20">
          <Routes>
            <Route path="/" element={<PlanScreen />} />
            <Route path="/calculator" element={<CalculatorScreen />} />
            <Route path="/payments" element={<PaymentsScreen />} />
            <Route path="/learn" element={<LearnScreen />} />
          </Routes>
        </main>

        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-black/10 z-50" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          <div className="max-w-lg mx-auto flex">
            {NAV_ITEMS.map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  [
                    'flex-1 flex flex-col items-center gap-0.5 py-3 text-xs font-medium transition-colors',
                    isActive ? 'text-green' : 'text-ink-faint',
                  ].join(' ')
                }
                aria-label={label}
              >
                <span className="text-lg leading-none" aria-hidden="true">
                  {icon}
                </span>
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </BrowserRouter>
  )
}
