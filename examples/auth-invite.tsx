'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Camera, FileText, Palette } from 'lucide-react'
import { useState } from 'react'
import { AuthInvite, type Space } from '../components/auth-invite'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const spaces: Space[] = [
  { name: 'Spring catalog', detail: '14 pages', access: 'edit', icon: <FileText /> },
  { name: 'Shoots', detail: '6 boards', access: 'edit', icon: <Camera /> },
  { name: 'Brand', detail: 'Logos and type', access: 'view', icon: <Palette /> },
  { name: 'Payroll', access: 'none' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  const [other, setOther] = useState(false)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <AuthInvite
          key={round}
          workspace={{ name: 'Lantern Studio', hue: 192 }}
          inviter={{ name: 'Mira Okafor' }}
          note="Come help with the spring catalog. Most of what you need is in Shoots."
          role={{ name: 'Editor', can: 'Editors can write and change pages, but not billing or who’s in.' }}
          sentTo="sam@lantern.studio"
          you={{ name: 'Sam Rivera', email: other ? 'sam.rivera@fernmail.com' : 'sam@lantern.studio' }}
          spaces={spaces}
          expires="Friday"
          onAccept={async () => { await wait(800) }}
          onSwitch={() => setOther((o) => !o)}
        />
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => setOther((o) => !o)}>{other ? 'Use the invited address' : 'Use a different address'}</Button>
          <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Start again</Button>
        </div>
      </div>
    </Kit>
  )
}
