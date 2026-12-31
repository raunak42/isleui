'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CancelProof, ExportProof, MoneyProof, type Question, SectionFaq, ShareProof } from '../components/section-faq'

/* Sample content. The people and companies are made up. */
const questions: Question[] = [
  {
    q: 'Can my partner see everything?',
    a: 'Only what you share. Every account is either shared or just yours, and you can change it any time. Flip one and watch what Sam sees.',
    show: <ShareProof you="Ana" partner="Sam" accounts={[{ name: 'Joint current account', balance: 384210, shared: true }, { name: 'Groceries card', balance: 41875, shared: true }, { name: 'Ana’s savings', balance: 1260000, shared: false }]} />,
  },
  {
    q: 'Can I cancel without talking to anyone?',
    a: 'Yes. It’s one button, and this is a working copy of it. Nobody will call you, and nothing is deleted.',
    show: <CancelProof plan="Household plan" price="$6 a month" renews="January 14" />,
  },
  {
    q: 'Do you sell or share our data?',
    a: 'No. We make money one way: the $6 a month households pay us. Here is all of it.',
    show: <MoneyProof sources={[{ name: 'Subscriptions', share: 100 }, { name: 'Ads', share: 0 }, { name: 'Selling data', share: 0 }, { name: 'Bank referrals', share: 0 }]} />,
  },
  {
    q: 'How do I take everything with me?',
    a: 'Press one button and you get a spreadsheet of every transaction, ready for anything else. This one downloads a small sample.',
    show: (
      <ExportProof
        file="hearth-everything.csv"
        rows={[
          ['Date', 'Account', 'Payee', 'Category', 'Amount'],
          ['2026-12-22', 'Groceries card', 'Corner Fresh', 'Groceries', '-64.18'],
          ['2026-12-21', 'Joint current account', 'Riverside Energy', 'Bills', '-112.40'],
          ['2026-12-20', 'Joint current account', 'Salary, Ana', 'Income', '3150.00'],
          ['2026-12-19', 'Groceries card', 'Baker & Daughter', 'Groceries', '-12.75'],
          ['2026-12-18', 'Joint current account', 'Little Oaks Nursery', 'Childcare', '-640.00'],
        ]}
      />
    ),
  },
  { q: 'Which banks does it work with?', a: 'About 9,000 banks and credit unions in the US and Canada. If yours isn’t one of them, upload a statement and Hearth reads it in a few seconds.' },
  { q: 'Is there a free plan?', a: 'There’s a free month with everything in it. After that it’s $6 a month for the whole household, however many of you there are.' },
]

export const Demo = () => (
  <SectionFaq
    eyebrow="Questions"
    title="Fair questions, answered with the real thing."
    line="Where we can show you instead of telling you, we have. Go ahead and try them."
    questions={questions}
    person={{ name: 'Priya Nair', note: 'Still unsure? Priya reads every message herself and replies within a day.', action: { label: 'Write to Priya', href: '#' } }}
  />
)
