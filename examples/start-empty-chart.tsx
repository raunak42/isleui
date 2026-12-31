'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Day, StartEmptyChart } from '../components/start-empty-chart'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const takings = (): Day[] => {
  const out: Day[] = []
  for (let k = 30; k >= 1; k--) {
    const d = new Date(); d.setDate(d.getDate() - k)
    const wd = d.getDay(), wobble = Math.sin(k * 2.7) * 9000 + Math.cos(k * 1.3) * 6000
    const base = wd === 6 ? 168000 : wd === 0 ? 150000 : wd === 5 ? 132000 : wd === 1 ? 72000 : wd === 2 ? 84000 : 102000
    const cents = (base + wobble) * (1 + (30 - k) * 0.008)
    out.push({ label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), short: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), cents: Math.round(cents / 100) * 100 })
  }
  return out
}

const sample = Array.from({ length: 30 }, (_, i) => 100000 + Math.sin(i / 2.2) * 26000 + Math.sin(i / 0.9) * 9000 + i * 1400)

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <StartEmptyChart
          key={round}
          title="Takings"
          empty={{ title: 'Your takings will show here', body: 'Connect your till and we’ll bring in the last 30 days. Nothing changes on the till.', action: 'Connect your till', other: 'Import a file' }}
          sample={sample}
          connect={async () => { await wait(900); return takings() }}
        />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Start over</Button>
      </div>
    </Kit>
  )
}
