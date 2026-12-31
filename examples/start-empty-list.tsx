'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Person, StartEmptyList } from '../components/start-empty-list'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { show, toDay } from '../components/lib/dates'

/* Sample content. The people and companies are made up. */
const people: Person[] = [
  { id: 'ana', name: 'Ana Ribeiro' },
  { id: 'theo', name: 'Theo Marsh' },
  { id: 'mira', name: 'Mira Okafor' },
  { id: 'joel', name: 'Joel Brandt' },
]

const d = new Date(), today = toDay(d.getFullYear(), d.getMonth(), d.getDate())

const examples = [
  { name: 'Spring menu for Casa Lume', owner: 'Ana Ribeiro', due: show(today + 4, { weekday: true }) },
  { name: 'Wedding quote for the Almeidas', owner: 'Theo Marsh', due: show(today + 11) },
  { name: 'New shop signage', owner: 'Mira Okafor', due: show(today + 25) },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <StartEmptyList key={round} people={people} examples={examples} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Start over</Button>
      </div>
    </Kit>
  )
}
