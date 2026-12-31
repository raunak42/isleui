'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useRef } from 'react'
import { Toaster, useToaster } from '../components/toaster'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function ToastDemo() {
  const { toasts, push, dismiss, track } = useToaster()
  const tries = useRef(0)
  return (
    <Kit>
      <div className="relative h-[340px] w-full max-w-[640px] overflow-hidden rounded-2xl bg-sunken shadow-[inset_0_0_0_1px_var(--line)]">
        <div className="flex flex-wrap gap-2 p-5">
          <Button onClick={() => push({ text: 'Dark mode moved to 2:00 PM', kind: 'done', action: { label: 'Undo', run: () => push({ text: 'Back at 12:15 PM' }) } })}>Move a job</Button>
          <Button onClick={() => push({ text: 'Link copied' })}>Copy a link</Button>
          <Button onClick={() => { track(async () => { await wait(1600); if (tries.current++ === 0) { throw new Error('hello@paperwing.example turned it away.') } }, { doing: 'Sending invoice', done: 'Invoice sent', failed: 'Invoice not sent' }) }}>Send an invoice</Button>
        </div>
        <Toaster toasts={toasts} dismiss={dismiss} className="absolute" />
      </div>
    </Kit>
  )
}
