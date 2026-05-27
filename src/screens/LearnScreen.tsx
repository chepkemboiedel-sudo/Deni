import { useState } from 'react'

interface Lesson {
  id: string
  title: string
  icon: string
  body: string[]
  takeaway: string
}

const LESSONS: Lesson[] = [
  {
    id: 'flat-fee-trick',
    title: 'The flat-fee trick',
    icon: '◈',
    body: [
      'M-Shwari advertises "7.5% service fee." Sounds cheap — like 7.5% interest per year, right?',
      'Wrong. That 7.5% is charged every 30 days. Annualised, it is over 91% APR.',
      'Lenders use flat monthly fees because most people compare to a savings rate (like 7%) rather than to an annual borrowing cost.',
    ],
    takeaway: 'Always convert to APR. "7.5% per month" is not the same as "7.5% per year."',
  },
  {
    id: 'repay-daily-early',
    title: 'Repay daily loans early',
    icon: '⇡',
    body: [
      'Fuliza, Tala, and Branch charge you per day you hold the loan.',
      'If you borrow KES 5,000 from Tala at 0.5%/day and repay in 10 days instead of 30, you pay KES 250 instead of KES 750 — a KES 500 saving.',
      'The moment you have cash, pay off your daily-rate loan. Every day costs money.',
    ],
    takeaway: 'Treat daily-rate loans like a burning stove. The longer you hold them, the more you pay.',
  },
  {
    id: 'never-roll-over',
    title: 'Never roll over a loan',
    icon: '⟳',
    body: [
      '"Rolling over" means taking a new loan to pay off the old one — common when people can\'t repay on time.',
      'On a flat-fee loan, you pay the fee twice for the same money. A 7.5% M-Shwari loan rolled over once costs 15% of the principal for 60 days.',
      'If you can\'t repay, contact the lender early and ask about restructuring. Rolling over is almost always the most expensive option.',
    ],
    takeaway: 'Never borrow to repay a loan. It compounds the cost without reducing the debt.',
  },
  {
    id: 'kill-priciest-first',
    title: 'Kill the priciest first (avalanche)',
    icon: '▲',
    body: [
      'If you have multiple debts, it feels natural to pay them in equal shares or to clear the smallest balance first.',
      'Mathematically, you save the most money by putting every extra shilling toward the highest-APR debt first, while paying the minimum on the rest.',
      'This is called the debt avalanche. Deni\'s Plan tab does this calculation for you automatically.',
    ],
    takeaway: 'Sort your debts by APR. Extra money goes to #1 until it\'s gone. Then #2.',
  },
  {
    id: 'sacco-alternative',
    title: 'The SACCO alternative',
    icon: '◎',
    body: [
      'A SACCO (Savings and Credit Co-operative) typically charges 1–3% per month on loans to members. At 1.5%/month, annualised that is about 18% APR — a fraction of most app lenders.',
      'SACCOs require membership and a savings track record, which takes time to build.',
      'If you expect to need credit regularly, joining a SACCO now and building your limit over months is far cheaper than relying on Tala or Fuliza long-term.',
    ],
    takeaway: 'SACCOs are the cheapest formal credit in Kenya. Build the membership before you need the loan.',
  },
  {
    id: 'protect-crb',
    title: 'Protect your CRB record',
    icon: '✦',
    body: [
      'The Credit Reference Bureau (CRB) tracks whether you repay loans on time. A negative listing can prevent you from borrowing from banks or even getting some jobs.',
      'App lenders like Tala and Branch report to CRB. M-Shwari and Fuliza are regulated and absolutely do.',
      'If you are listed, you can check your status via TransUnion or Metropol (both have USSD apps). Clearing a listing requires full repayment — partial is not enough.',
    ],
    takeaway: 'Late repayment is not just a fee problem — it can close doors for years. Pay on time, or agree a plan before the due date.',
  },
  {
    id: 'borrow-what-term-repays',
    title: 'Borrow only what the term repays',
    icon: '≋',
    body: [
      'Before borrowing, ask: "Do I have a reliable income event before the due date that will let me repay in full?"',
      'If the answer is no — salary comes in 45 days but the loan is 30 days — you are almost certain to roll over or default.',
      'Size the loan to what you can actually repay by the due date, not the maximum the lender offers.',
    ],
    takeaway: 'Match the loan term to your cash-flow cycle. Borrowing more than your next paycheck can cover is a trap.',
  },
  {
    id: 'tiny-buffer',
    title: 'Build a tiny emergency buffer',
    icon: '◇',
    body: [
      'Most mobile loans are taken for genuine small emergencies: a medical bill, a broken phone, school fees.',
      'The goal of Deni is not just to pay off what you owe — it is to get you to a place where you can handle small shocks without borrowing.',
      'Even KES 2,000 sitting in M-Shwari savings (or under your mattress) can prevent a KES 500 Fuliza fee the next time something unexpected happens.',
    ],
    takeaway: 'Once your debts are cleared, keep one month of "shock money" in savings before spending on anything else.',
  },
]

export default function LearnScreen() {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <div className="p-4 space-y-5">
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold text-ink">Learn</h1>
        <p className="text-ink-muted text-sm mt-0.5">Eight things every Kenyan borrower should know.</p>
      </header>

      <ul className="space-y-3">
        {LESSONS.map((lesson, i) => {
          const isOpen = openId === lesson.id
          return (
            <li key={lesson.id}>
              <button
                className="w-full card text-left flex items-center gap-4"
                onClick={() => setOpenId(isOpen ? null : lesson.id)}
                aria-expanded={isOpen}
                aria-controls={`lesson-${lesson.id}`}
              >
                <span
                  className="w-9 h-9 rounded-full bg-green-light text-green-dark flex items-center justify-center text-lg shrink-0"
                  aria-hidden="true"
                >
                  {lesson.icon}
                </span>
                <div className="flex-1">
                  <p className="font-semibold text-ink text-sm">
                    {i + 1}. {lesson.title}
                  </p>
                </div>
                <span
                  className={`text-ink-faint text-lg transition-transform ${isOpen ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                >
                  ›
                </span>
              </button>

              {isOpen && (
                <div
                  id={`lesson-${lesson.id}`}
                  className="mt-2 card space-y-3 border-t-0 rounded-t-none -mt-1 pt-4"
                >
                  {lesson.body.map((para, j) => (
                    <p key={j} className="text-sm text-ink-muted leading-relaxed">
                      {para}
                    </p>
                  ))}
                  <div className="bg-green-light rounded-xl p-3 mt-2">
                    <p className="text-sm font-semibold text-green-dark">Key takeaway</p>
                    <p className="text-sm text-green-dark mt-0.5">{lesson.takeaway}</p>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
