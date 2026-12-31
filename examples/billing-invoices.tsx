'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { BillingInvoices, type Invoice } from '../components/billing-invoices'
import { Kit } from '../components/ui/kit'
import { toDay } from '../components/lib/dates'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const start: Invoice[] = [
  { id: 'i14', number: '#1048', day: toDay(2026, 11, 14), what: 'Team plan, 6 seats', cents: 12000, status: 'due', due: toDay(2026, 11, 28) },
  {
    id: 'i13', number: '#1047', day: toDay(2026, 10, 14), what: 'Team plan, 6 seats, and 2,000 extra runs', cents: 14400, status: 'failed',
    lines: [{ what: 'Team plan, 6 seats at $20', cents: 12000 }, { what: '2,000 extra runs at $1.20 per 100', cents: 2400 }],
  },
  { id: 'i12', number: '#1046', day: toDay(2026, 9, 14), what: 'Team plan, 6 seats', cents: 12000, status: 'paid' },
  { id: 'i11', number: '#1045', day: toDay(2026, 8, 29), what: '2 seats added, Sep 29 to Oct 14', cents: 2000, status: 'paid' },
  { id: 'i10', number: '#1044', day: toDay(2026, 8, 14), what: 'Team plan, 4 seats', cents: 8000, status: 'paid' },
  { id: 'i9', number: '#1043', day: toDay(2026, 7, 14), what: 'Team plan, 4 seats', cents: 8000, status: 'paid' },
  {
    id: 'i8', number: '#1042', day: toDay(2026, 6, 14), what: 'Team plan, 4 seats, and a year of archive storage', cents: 32800, status: 'paid',
    lines: [{ what: 'Team plan, 4 seats at $20', cents: 8000 }, { what: 'Archive storage, 1 TB for a year', cents: 24800 }],
  },
  { id: 'i7', number: '#1041', day: toDay(2026, 5, 20), what: 'Storage charged twice in June', cents: 4800, status: 'refunded' },
  { id: 'i6', number: '#1040', day: toDay(2026, 5, 14), what: 'Team plan, 4 seats', cents: 8000, status: 'paid' },
  { id: 'i5', number: '#1039', day: toDay(2026, 4, 14), what: 'Team plan, 4 seats', cents: 8000, status: 'paid' },
  { id: 'i4', number: '#1038', day: toDay(2026, 3, 14), what: 'Starter plan, 4 seats', cents: 4800, status: 'paid' },
  { id: 'i3', number: '#1037', day: toDay(2026, 2, 14), what: 'Starter plan, 4 seats', cents: 4800, status: 'paid' },
]

export const Demo = () => {
  const [all, setAll] = useState(start)
  return (
    <Kit>
      <BillingInvoices
        from={{ name: 'Marlow Studio', address: '14 Fennel Row\nHarbor City 20410' }}
        to="Wren & Ash Design"
        card="Visa ending 4242 (test card)"
        invoices={all}
        download={async (ids) => { await wait(500); return { file: ids.length === 1 ? `marlow-invoice.pdf` : `marlow-invoices-${ids.length}.pdf`, size: `${(ids.length * 38 + 14)} KB` } }}
        onPay={async (v) => { await wait(900); setAll((a) => a.map((x) => (x.id === v.id ? { ...x, status: 'paid' } : x))) }}
      />
    </Kit>
  )
}
