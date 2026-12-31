'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Send } from 'lucide-react'
import { useRef, useState } from 'react'
import { BitButton } from '../components/bit-button'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const Demo = () => {
  const [fail, setFail] = useState(false)
  const failing = useRef(false)
  failing.current = fail
  const act = (ms: number) => async () => {
    await wait(ms)
    if (failing.current) {
      setFail(false)
      throw new Error('offline')
    }
  }
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-4">
        <article className="w-full max-w-[520px] rounded-2xl bg-surface shadow-2">
          <div className="px-6 pt-6 pb-5">
            <p className="text-[12.5px] text-ink-3">Draft · edited 2 minutes ago</p>
            <h3 className="mt-1.5 text-[22px] leading-7 font-semibold tracking-[-0.01em] text-balance">Notes on planting before the last frost</h3>
            <p className="mt-2 text-pretty text-ink-2">Peas and broad beans go in now. Tomatoes wait under glass until the nights stay above eight degrees, which most years is the second week of May.</p>
          </div>
          <div className="flex items-center gap-2 border-t border-line px-4 py-3 sm:px-6">
            <BitButton iconOnly variant="ghost" className="-ml-1.5" label="Sync draft" busy="Syncing" done="Synced" onAction={act(1100)} />
            <span className="mr-auto hidden text-[12.5px] text-ink-3 sm:inline">Saved on this device</span>
            <span className="mr-auto sm:hidden" />
            <BitButton variant="soft" icon={Send} label="Ask for review" busy="Sending" done="Sent to Ines" onAction={act(1300)} />
            <BitButton label="Publish" busy="Publishing" done="Published" onAction={act(1600)} />
          </div>
        </article>
        <Button size="sm" variant="ghost" aria-pressed={fail} onClick={() => setFail((f) => !f)}>{fail ? 'The next press will fail' : 'Make the next press fail'}</Button>
      </div>
    </Kit>
  )
}
