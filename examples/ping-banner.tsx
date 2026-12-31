'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CloudOff } from 'lucide-react'
import { useState } from 'react'
import { PingBanner } from '../components/ping-banner'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { cn } from '../components/lib/cn'

/* Sample content. The people and companies are made up. */
const tones = [['#9fd3c7', '#e9f4ef'], ['#f2c6b6', '#fbe9e1'], ['#b9cfe8', '#eef3fa'], ['#d8e7c4', '#f4f8ec'], ['#f4d9a8', '#fbf1de'], ['#a8c9d8', '#e4f0f5'], ['#e8b9c4', '#f8e6ea'], ['#bfe0d4', '#eef8f4'], ['#cdbfe0', '#f1edf8'], ['#9fc4b0', '#e6f2ec'], ['#f0cfb8', '#fbefe6']]

const pick = (n: number, k: number) => Array.from({ length: n }, (_, i) => tones[(i * 7 + k) % tones.length])

const days = [{ label: 'Today', photos: pick(8, 0) }, { label: 'Sunday', photos: pick(8, 3) }]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
    <div className="flex w-full flex-col items-center gap-3">
      <PingBanner
        key={round}
        title="Iris’s phone hasn’t backed up since Sunday"
        detail="214 new photos are only on the phone. If it’s lost, they go with it."
        short="Backup paused since Sunday"
        action="Back up now"
        total={214}
        noun="photos"
        onAction={async (tick) => { for (let n = 0; n <= 214; n += 23) { tick(n); await wait(260) } tick(214) }}
        header={<>
          <span className="grid size-7 place-items-center rounded-[8px] bg-ink text-[13px] font-semibold text-surface">S</span>
          <span className="truncate text-[14px] font-semibold">Shoebox</span>
          <span className="hidden truncate text-[13px] text-ink-3 sm:inline">The Okafor family</span>
        </>}
      >
        {(fixed) => (
          <div className="space-y-4 px-1 pb-1">
            {days.map((d) => (
              <div key={d.label}>
                <p className="mb-2 text-[13px] font-medium">{d.label}</p>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {d.photos.map(([a, b], i) => (
                    <div key={i} className="relative aspect-square overflow-hidden rounded-[10px]" style={{ background: `radial-gradient(90% 70% at ${20 + i * 13}% ${30 + (i % 3) * 18}%, ${b}, transparent 70%), linear-gradient(${150 + i * 20}deg, ${a}, ${b})` }}>
                      <span aria-hidden className="absolute inset-0 bg-[light-dark(transparent,oklch(0_0_0/0.38))]" />
                      <span className={cn('absolute right-1.5 bottom-1.5 grid size-5 place-items-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-opacity duration-500', fixed && 'opacity-0')}>
                        <CloudOff className="size-3" strokeWidth={2.25} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </PingBanner>
      <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
    </div>
    </Kit>
  )
}
