'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Briefcase, CreditCard, FolderOpen, Receipt, Users } from 'lucide-react'
import { useState } from 'react'
import { type Loss, SettingsDanger } from '../components/settings-danger'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { toDay } from '../components/lib/dates'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const losses: Loss[] = [
  { id: 'jobs', icon: Briefcase, text: '1,284 jobs, with their photos and notes', copy: true },
  { id: 'invoices', icon: Receipt, text: '312 invoices and 1,907 payments', copy: true },
  { id: 'files', icon: FolderOpen, text: '4.2 GB of files', copy: true },
  { id: 'people', icon: Users, text: '18 people lose access', detail: 'They’re told when it’s deleted for good, not today.' },
  { id: 'billing', icon: CreditCard, text: 'Billing stops', detail: 'No charge on Jan 3. The $96 for December is the last one.' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <SettingsDanger
          key={round}
          name="Halfmoon Studio"
          losses={losses}
          today={toDay(2026, 11, 26)}
          makeCopy={async (progress) => { for (let i = 1; i <= 8; i++) { await wait(260); progress(i / 8) } return { file: 'halfmoon-studio-2026-12-26.zip', size: '4.2 GB' } }}
          onDelete={async () => { await wait(700) }}
          onRestore={async () => { await wait(600) }}
          onDeleteNow={async () => { await wait(700) }}
        />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
