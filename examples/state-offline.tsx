'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useRef, useState } from 'react'
import { type Line, StateOffline } from '../components/state-offline'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { cn } from '../components/lib/cn'

/* Sample content. The people and companies are made up. */
const lines: Line[] = [
  { id: 'a', text: 'Back wall is out of square by about 12 mm over 3 m. Tell the cabinet maker before Friday.' },
  { id: 'b', text: 'Measure the window opening', check: true, done: true },
  { id: 'c', text: 'Photo of the meter box', check: true, done: true },
  { id: 'd', text: 'Ask Joel about moving the radiator to the side wall', check: true },
  { id: 'e', text: 'Floor under the sink is soft. Lift two boards and look for a leak.' },
]

type Net = 'online' | 'offline' | 'flaky'

const nets: { id: Net; label: string }[] = [{ id: 'online', label: 'Online' }, { id: 'offline', label: 'Offline' }, { id: 'flaky', label: 'Patchy' }]

const KEY = 'isle-demo-state-offline'

export const Demo = () => {
  const [net, setNet] = useState<Net>('offline')
  const [round, setRound] = useState(0)
  const live = useRef(net)
  live.current = net
  const tries = useRef(0)
  /* Pretend server: answers in under a second, but not while you’re offline, and a patchy line drops the first try. */
  const send = async () => {
    await new Promise((r) => setTimeout(r, 850))
    if (live.current === 'offline') throw new Error('offline')
    if (live.current === 'flaky' && tries.current++ % 2 === 0) throw new Error('timed out')
  }
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-4">
        <StateOffline
          key={round}
          title="14 Alder Lane, kitchen"
          about="Site visit with Ana Ribeiro · Thursday"
          lines={lines}
          pending={['d', 'e']}
          online={net !== 'offline'}
          send={send}
          storageKey={KEY}
        />
        <div className="flex w-full max-w-[560px] flex-wrap items-center justify-between gap-2 px-1">
          <div role="radiogroup" aria-label="Network" className="flex items-center gap-0.5 rounded-[10px] bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
            {nets.map((n) => (
              <button
                key={n.id}
                type="button"
                role="radio"
                aria-checked={net === n.id}
                onClick={() => { tries.current = 0; setNet(n.id) }}
                className={cn('press h-7 rounded-lg px-2.5 text-[12.5px] font-medium transition-colors', net === n.id ? 'bg-raised text-ink shadow-1' : 'text-ink-3 hover:text-ink')}
              >
                {n.label}
              </button>
            ))}
          </div>
          <Button data-reset size="sm" variant="ghost" onClick={() => { try { localStorage.removeItem(KEY) } catch { /* fine */ } tries.current = 0; setNet('offline'); setRound((r) => r + 1) }}>Start over</Button>
        </div>
      </div>
    </Kit>
  )
}
