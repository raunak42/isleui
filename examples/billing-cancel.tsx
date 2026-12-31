'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CircleUser, CreditCard, FolderOpen, Globe, Receipt, Users, Zap } from 'lucide-react'
import { useState } from 'react'
import { BillingCancel, type Thing } from '../components/billing-cancel'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { toDay } from '../components/lib/dates'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const things: Thing[] = [
  { id: 'billing', icon: CreditCard, name: 'Billing', cancel: [['end', 'No more charges']], pause: [['end', 'No charges while it sleeps'], ['back', '{price} a month again, from this day']] },
  { id: 'projects', icon: FolderOpen, name: '18 projects', cancel: [['end', '18 projects turn read only, and can be downloaded'], ['gone', '18 projects and their 4.1 GB of files are deleted']], pause: [['kept']] },
  { id: 'team', icon: Users, name: '6 teammates', cancel: [['end', '6 teammates can look, but not edit'], ['gone', '6 teammates lose access']], pause: [['end', '6 teammates can look, but not edit'], ['back', '6 teammates can edit again']] },
  { id: 'runs', icon: Zap, name: '12 automations', cancel: [['end', '12 automations stop']], pause: [['end', '12 automations pause'], ['back', '12 automations pick up where they left off']] },
  { id: 'domain', icon: Globe, name: 'help.marlow.studio', cancel: [['end', 'help.marlow.studio is let go']], pause: [['kept']] },
  { id: 'account', icon: CircleUser, name: 'Your account', cancel: [['kept']], pause: [['kept']] },
  { id: 'invoices', icon: Receipt, name: '14 invoices', cancel: [['kept']], pause: [['kept']] },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <BillingCancel
          key={round}
          plan="Team"
          price={12000}
          today={toDay(2026, 11, 26)}
          paidTo={toDay(2027, 0, 14)}
          grace={90}
          things={things}
          reasons={['Too expensive', 'Not using it enough', 'Missing something I need', 'Moving to another tool', 'Just a quiet season']}
          onPause={async () => { await wait(800) }}
          onCancel={async () => { await wait(800) }}
          onUndo={async () => { await wait(600) }}
        />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
