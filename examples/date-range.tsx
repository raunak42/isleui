'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { DateRange } from '../components/date-range'
import { type Span, toDay } from '../components/lib/dates'

/* Sample content. The people and companies are made up. */
const TODAY = toDay(2027, 0, 12)

export function DatesDemo() {
  const [span, setSpan] = useState<Span>({ start: TODAY, end: TODAY + 8 })
  return <DateRange value={span} onChange={setSpan} today={TODAY} blocked={(d) => (d === toDay(2027, 0, 29) || d === toDay(2027, 0, 30) ? 'Launch freeze' : undefined)} />
}
