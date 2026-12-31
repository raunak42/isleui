'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type Playlist, StateSkeleton } from '../components/state-skeleton'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { Swap } from '../components/ui/swap'
import { cn } from '../components/lib/cn'

/* Sample content. The people and companies are made up. */
const wave = Array.from({ length: 46 }, (_, i) => {
  const shape = Math.min(1, i / 9) * (0.62 + 0.3 * Math.sin(i / 5.2 - 0.8))
  const grain = 0.5 + 0.5 * Math.sin(i * 2.7) * Math.cos(i * 1.3)
  return Math.round(Math.max(0.16, Math.min(1, shape * (0.7 + 0.45 * grain))) * 100) / 100
})

const full: Required<Playlist> = {
  info: { title: 'Slow Sunday', by: 'Mira Okafor', summary: '24 songs, 1 hr 32 min' },
  cover: ['oklch(0.62 0.1 215)', 'oklch(0.86 0.09 75)', 'oklch(0.55 0.13 20)'],
  songs: [
    { title: 'Low tide, early', artist: 'Juniper Vale', length: '3:42', art: ['oklch(0.7 0.08 200)', 'oklch(0.9 0.05 95)'] },
    { title: 'Paper boats', artist: 'The Quiet Hours', length: '4:05', art: ['oklch(0.55 0.09 150)', 'oklch(0.82 0.1 120)'] },
    { title: 'Kettle on', artist: 'Ana Brightwater', length: '2:58', art: ['oklch(0.6 0.12 40)', 'oklch(0.88 0.08 70)'] },
    { title: 'Window seat', artist: 'Oskar Lind', length: '3:21', art: ['oklch(0.45 0.08 265)', 'oklch(0.75 0.1 300)'] },
  ],
  wave,
}

const arrivals: [keyof Playlist, number][] = [['info', 260], ['songs', 820], ['cover', 1080], ['wave', 1500]]

type Spot = { top: number; edge: number }

const measure = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-bone]')].map((el): Spot => {
  const r = el.getBoundingClientRect()
  return { top: r.top, edge: el.dataset.bone === 'end' ? r.right : r.left }
})

export const Demo = () => {
  const [data, setData] = useState<Playlist>({})
  const [slow, setSlow] = useState(false)
  const [round, setRound] = useState(0)
  const [moved, setMoved] = useState<{ px: number; pieces: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setData({}); setMoved(null)
    const k = slow ? 3 : 1
    let before: Spot[] = []
    const first = requestAnimationFrame(() => { before = measure(box.current!) })
    const timers = arrivals.map(([key, at]) => setTimeout(() => setData((d) => ({ ...d, [key]: full[key] })), at * k))
    /* Once everything has landed and settled, compare every line’s place with where it was while loading. */
    timers.push(setTimeout(() => {
      const after = measure(box.current!)
      const px = Math.max(0, ...after.map((a, i) => Math.max(Math.abs(a.top - before[i].top), Math.abs(a.edge - before[i].edge))))
      setMoved({ px: Math.round(px * 10) / 10, pieces: after.length })
    }, 1500 * k + 1200))
    return () => { cancelAnimationFrame(first); timers.forEach(clearTimeout) }
  }, [round, slow])

  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-4">
        <div ref={box} className="flex w-full justify-center"><StateSkeleton data={data} /></div>
        <div className="flex w-full max-w-[440px] flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
          <p className="nums min-w-0 text-[13px] text-ink-3 max-sm:basis-full" aria-live="polite">
            <Swap id={moved ? 'done' : 'wait'}>
              {moved ? (
                <span className="flex items-center gap-1.5">
                  <span className={cn('size-1.5 rounded-full', moved.px === 0 ? 'bg-ok' : 'bg-warn')} />
                  {moved.px === 0 ? `Nothing moved. 0 px across ${moved.pieces} lines` : `Moved ${moved.px} px`}
                </span>
              ) : 'Loading'}
            </Swap>
          </p>
          <div className="ml-auto flex items-center gap-1">
            <Button size="sm" variant="ghost" aria-pressed={slow} onClick={() => setSlow((s) => !s)} className={cn(slow && 'bg-hover text-ink')}>Slow network</Button>
            <Button size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)} data-reset><RotateCw className="size-3.5" />Reload</Button>
          </div>
        </div>
      </div>
    </Kit>
  )
}
