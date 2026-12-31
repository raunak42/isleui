'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useEffect, useState } from 'react'
import { type Change, type Kind, type Person, TeamActivity } from '../components/team-activity'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const people: Person[] = [
  { id: 'ana', name: 'Ana Ribeiro' },
  { id: 'kofi', name: 'Kofi Mensah' },
  { id: 'mei', name: 'Mei Tanaka' },
  { id: 'tomas', name: 'Tomás Vidal' },
]

const pounds = (p: number) => `£${p % 100 ? (p / 100).toFixed(2) : p / 100}`

const kinds: Record<string, Kind> = {
  price: { one: 'changed the price of', many: 'changed', noun: ['price', 'prices'], value: pounds, icon: 'price' },
  add: { one: 'added', many: 'added', noun: ['dish', 'dishes'], icon: 'add' },
  remove: { one: 'took off', many: 'took off', noun: ['dish', 'dishes'], icon: 'remove' },
  allergens: { one: 'updated the allergens for', many: 'updated allergens for', noun: ['dish', 'dishes'], icon: 'edit' },
  comment: { one: 'commented on', many: 'left', noun: ['comment', 'comments'], icon: 'comment', you: 'left you a comment' },
}

const min = 60000

const prices: [string, number, number][] = [
  ['Burrata', 1100, 1250], ['Lamb shoulder', 2400, 2550], ['Wild mushroom toast', 900, 950], ['Spring greens', 650, 700],
  ['Hake in brown butter', 2200, 2350], ['Charred leeks', 750, 800], ['Sourdough', 450, 500], ['Chocolate pot', 750, 800],
  ['Negroni', 1100, 1200], ['House red carafe', 2400, 2600], ['Grilled asparagus', 1050, 950], ['Pea and mint soup', 800, 750],
]

const start = (now: number): Change[] => [
  ...prices.map(([item, from, to], i): Change => ({ id: `p${i}`, at: now - (46 - i * 3.2) * min, who: 'ana', kind: 'price', item, from, to })),
  { id: 'pb1', at: now - 30 * min, who: 'ana', kind: 'price', item: 'Rhubarb tart', from: 800, to: 900 },
  { id: 'pb2', at: now - 21 * min, who: 'ana', kind: 'price', item: 'Rhubarb tart', from: 900, to: 800 },
  { id: 'r1', at: now - 81 * min, who: 'tomas', kind: 'remove', item: 'Winter squash soup' },
  { id: 'a1', at: now - 28 * min, who: 'kofi', kind: 'add', item: 'Wild garlic gnocchi' },
  { id: 'a2', at: now - 23 * min, who: 'kofi', kind: 'add', item: 'Radish salad' },
  { id: 'a3', at: now - 19 * min, who: 'kofi', kind: 'add', item: 'Strawberry pavlova' },
  { id: 'c1', at: now - 11 * min, who: 'mei', kind: 'comment', item: 'Burrata', forYou: true, text: 'Can we keep the burrata under £12? It’s the one people come back for.' },
  { id: 'g1', at: now - 160 * min, who: 'tomas', kind: 'allergens', item: 'Hake in brown butter' },
  { id: 'g2', at: now - 154 * min, who: 'tomas', kind: 'allergens', item: 'Chocolate pot' },
  { id: 'g3', at: now - 151 * min, who: 'tomas', kind: 'allergens', item: 'Sourdough' },
  { id: 'c0', at: now - 190 * min, who: 'mei', kind: 'comment', item: 'Lamb shoulder', text: 'Shoulder needs six hours. Can we start it the night before?' },
]

const next: Omit<Change, 'at'>[] = [
  { id: 'n1', who: 'ana', kind: 'price', item: 'Duck fat potatoes', from: 550, to: 600 },
  { id: 'n2', who: 'kofi', kind: 'add', item: 'Smoked trout' },
  { id: 'n3', who: 'ana', kind: 'price', item: 'Lemon posset', from: 700, to: 750 },
  { id: 'n4', who: 'tomas', kind: 'comment', item: 'Spring menu', forYou: true, text: 'New prices go on the tills at 6. Shout if anything looks off before then.' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [changes, setChanges] = useState(() => start(now))
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (step >= next.length) return
    const t = setTimeout(() => { setChanges((c) => [...c, { ...next[step], at: Date.now() }]); setStep((s) => s + 1) }, step === 0 ? 2600 : 4200)
    return () => clearTimeout(t)
  }, [step, round])

  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <TeamActivity key={round} title="Spring menu" people={people} kinds={kinds} changes={changes} seen={now - 98 * min} />
        <Button data-reset size="sm" variant="ghost" onClick={() => { const t = Date.now(); setNow(t); setChanges(start(t)); setStep(0); setRound((r) => r + 1) }}>
          Start again
        </Button>
      </div>
    </Kit>
  )
}
