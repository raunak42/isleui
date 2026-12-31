'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { CodeInput } from '../components/code-input'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function CodeDemo() {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <CodeInput key={round} sentTo="the phone ending 4417" waitSeconds={20} resend={async () => { await wait(300) }} verify={async (code) => { await wait(900); return code === '407192' ? undefined : 'That code isn’t right' }} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
