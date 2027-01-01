'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Request, StateToasts } from '../components/state-toasts'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const requests: Request[] = [
  { id: 'r1', title: 'Quote for the Almeida wedding', who: 'Ana Ribeiro', client: 'Almeida family', when: '9:41' },
  { id: 'r2', title: 'Swap Thursday’s tasting to Friday', who: 'Kofi Mensah', client: 'Casa Lume', when: '9:12' },
  { id: 'r3', title: 'Sign-off on the spring menu', who: 'Hana Sato', client: 'Casa Lume', when: '8:55' },
  { id: 'r4', title: 'Invoice 2041 looks short by $120', who: 'Joel Brandt', client: 'Northfold Books', when: 'Yesterday' },
  { id: 'r5', title: 'Can we add four more guests?', who: 'Priya Nair', client: 'Lindqvist & Co', when: 'Yesterday' },
  { id: 'r6', title: 'New photos for the shop window', who: 'Lucas Weber', client: 'Fig & Thistle', when: 'Mon' },
  { id: 'r7', title: 'Parking for the delivery van', who: 'Owen Price', client: 'Harbor Hall', when: 'Mon' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  const [gone, setGone] = useState<string[]>([])
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <StateToasts key={round} title="Requests" requests={requests.filter((r) => !gone.includes(r.id))} onCommit={(all) => setGone((g) => [...g, ...all.map((s) => s.id)])} pocketed={[{ id: 'r7', how: 'archived' }, { id: 'r6', how: 'archived' }, { id: 'r5', how: 'archived' }]} life={9000} />
        <Button data-reset size="sm" variant="ghost" onClick={() => { setGone([]); setRound((r) => r + 1) }}>Start over</Button>
      </div>
    </Kit>
  )
}
