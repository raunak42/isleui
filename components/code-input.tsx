'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { CodeEntry, type CodeState } from './ui/code-entry'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'

type Props = {
  sentTo: string
  length?: number
  /** Return why it’s wrong, or nothing if it’s right. */
  verify: (code: string) => Promise<string | undefined>
  /** Return why it couldn’t be sent, or nothing. */
  resend: () => Promise<string | void>
  waitSeconds?: number
  /** What it says before anything has happened, such as how long the code lasts. */
  note?: string
}

export function CodeInput({ sentTo, ...entry }: Props) {
  const [state, setState] = useState<CodeState>('typing')
  const done = state === 'right'
  return (
    <Kit>
      <section aria-label="Enter your code" className="w-full max-w-[400px] rounded-2xl bg-surface p-6 shadow-1">
        <h3 className="text-[17px] font-semibold tracking-[-0.01em]"><Swap id={done ? 'in' : 'enter'}>{done ? 'You’re in' : 'Enter your code'}</Swap></h3>
        <p className="mt-0.5 mb-5 text-ink-2">Sent to {sentTo}</p>
        <CodeEntry {...entry} onState={setState} />
      </section>
    </Kit>
  )
}
