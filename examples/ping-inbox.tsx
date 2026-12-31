'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Ask, type News, PingInbox } from '../components/ping-inbox'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const asks: Ask[] = [
  { id: 'a1', who: 'Lena Fischer', text: 'asked for Friday off.', when: '8 min ago', action: 'Approve', done: 'You approved Lena’s Friday off.' },
  { id: 'a2', who: 'Omar Haddad', text: 'needs your sign-off on the spring catalog cover.', when: '40 min ago', action: 'Sign off', done: 'You signed off the spring catalog cover.' },
  { id: 'a3', who: 'Tomás Reyes', text: 'asked if you can take the 3\u00a0pm with Halden.', when: '1 hr ago', action: 'Say yes', done: 'You said yes to the 3\u00a0pm with Halden.' },
]

const news: News[] = [
  { id: 'n1', who: 'Priya Raman', text: 'finished “Summer moodboard”.', when: '1 hr ago' },
  { id: 'n2', who: 'Halden Studio', text: 'opened the proposal you sent.', when: '2 hr ago' },
  { id: 'n3', who: 'Ines Duarte', text: 'commented on “Logo, round 2”.', when: '3 hr ago' },
  { id: 'n4', who: 'Marta Silva', text: 'joined the Lisbon team.', when: 'Yesterday' },
  { id: 'n5', who: 'Omar Haddad', text: 'moved “Packaging” to In review.', when: 'Yesterday' },
  { id: 'n6', who: 'Priya Raman', text: 'shared 14 photos from the shoot.', when: 'Monday' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <PingInbox key={round} asks={asks} news={news} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
