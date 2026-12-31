'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Note, type Person, type Plan, type Reaction, read, TeamMentions } from '../components/team-mentions'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const people: Person[] = [
  { id: 'me', name: 'Ines Duarte', color: 'oklch(0.52 0.06 260)', role: 'General manager' },
  { id: 'kofi', name: 'Kofi Mensah', color: 'oklch(0.57 0.13 252)', role: 'Suppliers and stock' },
  { id: 'tomas', name: 'Tomás Vidal', color: 'oklch(0.6 0.12 62)', role: 'Front of house' },
  { id: 'ana', name: 'Ana Ribeiro', color: 'oklch(0.6 0.15 5)', role: 'Menu' },
  { id: 'mei', name: 'Mei Tanaka', color: 'oklch(0.56 0.1 158)', role: 'Head chef', away: 'Off until Monday' },
  { id: 'lena', name: 'Lena Hart', color: 'oklch(0.55 0.11 300)', role: 'Hartwell Farm', outside: true },
]

const draft = '@Kofi confirm the trout order with @Lena by Friday\nNew menus are on the pass, thanks @Tomás.'

const respond = (note: Note, plan: Plan): Reaction[] => {
  const lines = read(note.text, people)
  const has = (id: string) => lines.some((l) => l.tokens.some((t) => t.person?.id === id))
  const out: Reaction[] = []
  const lena = plan.invited.includes('lena')
  if (lena) out.push({ who: 'lena', after: 3200, text: 'Thanks for adding me. The other four trout come Thursday, first thing.' })
  if (has('kofi')) out.push({ who: 'kofi', after: lena ? 6400 : 3200, text: lena ? 'Perfect, I’ll be in to take them.' : 'On it, I’ll call Hartwell this morning.' })
  lines.forEach((l, i) => { if (l.task?.person.id === 'kofi') out.push({ who: l.task.person.id, after: lena ? 7800 : 4800, tick: i }) })
  return out
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <TeamMentions key={round} title="Kitchen team" people={people} me="me" notes={[]} draft={draft} respond={respond} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>
          Start again
        </Button>
      </div>
    </Kit>
  )
}
