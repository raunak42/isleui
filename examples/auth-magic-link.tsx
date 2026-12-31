'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { AuthMagicLink } from '../components/auth-magic-link'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const Demo = () => {
  const [round, setRound] = useState(0)
  const [opened, setOpened] = useState(false)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <AuthMagicLink
          key={round}
          product="Tern"
          email="noor@fernmail.com"
          from="signin@tern.app"
          subject="Your Tern sign-in link"
          inbox={{ label: 'Open Fernmail', href: 'https://fernmail.example' }}
          send={async () => { await wait(700) }}
          signedIn={opened ? { name: 'Noor Haddad' } : undefined}
          waitSeconds={20}
        />
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" disabled={opened} onClick={() => setOpened(true)}>Open the link on your phone</Button>
          <Button data-reset size="sm" variant="ghost" onClick={() => { setOpened(false); setRound((r) => r + 1) }}>Start again</Button>
        </div>
      </div>
    </Kit>
  )
}
