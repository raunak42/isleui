'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { PricingYearly, type YearlyPlan } from '../components/pricing-yearly'

/* Sample content. The people and companies are made up. */
const plans: YearlyPlan[] = [
  {
    id: 'notes', name: 'Notes', blurb: 'For trying Paperkite on your own.', monthly: 0, yearly: 0, cta: 'Start writing',
    features: ['Up to 3 shared pages', '30 days of version history', 'Works offline on every device'],
  },
  {
    id: 'plus', name: 'Plus', blurb: 'For one person who writes most days.', monthly: 1000, yearly: 9600, cta: 'Choose Plus', best: true,
    features: ['Unlimited pages', 'Full version history', 'Publish to your own domain', 'Export to PDF and Word'],
  },
  {
    id: 'studio', name: 'Studio', blurb: 'For a small team sharing one space.', monthly: 2400, yearly: 22800, cta: 'Choose Studio',
    features: ['Everything in Plus', 'Up to 10 people', 'Comments and suggested edits', 'Shared templates', 'Email support within a day'],
  },
]

export const Demo = () => (
  <PricingYearly
    title="Simple plans, and no surprises on your card"
    line="Yearly costs less. Here’s exactly how much less, and when you’d be charged."
    plans={plans}
  />
)
