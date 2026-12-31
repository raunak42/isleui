'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useEffect, useRef, useState } from 'react'
import { type SetupStep, StartChecklist } from '../components/start-checklist'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

function Studio() {
  /* In a real app this comes from your server. Here Ana opens the email on her phone a few seconds in. */
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => { const t = setTimeout(() => setConfirmed(true), 7000); return () => clearTimeout(t) }, [])
  const sends = useRef(0)
  const steps: SetupStep[] = [
    { id: 'studio', title: 'Create your studio', hint: 'Lumen Studio, in Porto, open to bookings online.', action: '', done: 'When you signed up' },
    {
      id: 'email', title: 'Confirm your email', hint: 'So booking receipts don’t land in spam.', action: 'Send it again', busy: 'Sending', minutes: 1,
      waiting: 'Open the link we sent to ana@lumenstudio.pt. This ticks itself when you do.',
      done: confirmed && 'Just now',
      run: async () => { await wait(700); sends.current++; return sends.current > 1 ? 'Sent again. Check spam too.' : 'Sent again.' },
    },
    { id: 'hours', title: 'Set your opening hours', hint: 'People can only book when you’re in. You can add holidays later.', action: 'Use weekdays, 9 to 6', busy: 'Saving', minutes: 1, run: () => wait(800) },
    { id: 'team', title: 'Invite your team', hint: 'Theo and Mira were in the sign-up form. Each gets their own calendar.', action: 'Invite Theo and Mira', busy: 'Inviting', minutes: 1, run: () => wait(900) },
    { id: 'page', title: 'Share your booking page', hint: 'Put lumen.fernway.app in your bio or email signature.', action: 'Copy link', busy: 'Copying', minutes: 1, run: async () => { await navigator.clipboard?.writeText('https://lumen.fernway.app').catch(() => {}); await wait(350) } },
  ]
  return <StartChecklist name="Lumen Studio" steps={steps} doneLine="Lumen Studio is ready for its first booking." />
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <Studio key={round} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Start over</Button>
      </div>
    </Kit>
  )
}
