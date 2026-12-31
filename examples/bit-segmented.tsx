'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Columns3, List } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { BitSegmented } from '../components/bit-segmented'
import { Kit } from '../components/ui/kit'
import { cn } from '../components/lib/cn'
import { ease, fold } from '../components/lib/motion'

/* Sample content. The people and companies are made up. */
type Range = 'week' | 'month' | 'season'

type Show = 'all' | 'sow' | 'sown'

type View = 'list' | 'board'

type Bed = 'North bed' | 'South bed' | 'Greenhouse'

const plants: { name: string; variety: string; bed: Bed; day: number; sown: boolean }[] = [
  { name: 'Tomatoes', variety: 'Gardener’s Delight', bed: 'Greenhouse', day: 8, sown: true },
  { name: 'Peas', variety: 'Kelvedon Wonder', bed: 'North bed', day: 10, sown: true },
  { name: 'Broad beans', variety: 'Aquadulce', bed: 'North bed', day: 13, sown: false },
  { name: 'Radishes', variety: 'French Breakfast', bed: 'South bed', day: 15, sown: false },
  { name: 'Lettuce', variety: 'Little Gem', bed: 'Greenhouse', day: 24, sown: false },
  { name: 'Carrots', variety: 'Early Nantes', bed: 'South bed', day: 38, sown: false },
  { name: 'Beetroot', variety: 'Boltardy', bed: 'South bed', day: 45, sown: false },
]

const inRange: Record<Range, (d: number) => boolean> = { week: (d) => d >= 9 && d <= 15, month: (d) => d <= 31, season: () => true }

const spans: Record<Range, string> = { week: '9 to 15 March', month: 'March', season: 'March to May' }

const date = (d: number) => (d <= 31 ? `${d} Mar` : `${d - 31} Apr`)

const beds: Bed[] = ['North bed', 'South bed', 'Greenhouse']

const ranges = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'season', label: 'Season' },
] as const

const views = [
  { value: 'list', label: 'List', icon: List },
  { value: 'board', label: 'Board', icon: Columns3 },
] as const

export const Demo = () => {
  const [range, setRange] = useState<Range>('week')
  const [show, setShow] = useState<Show>('all')
  const [view, setView] = useState<View>('list')

  const scoped = plants.filter((p) => inRange[range](p.day))
  const shown = scoped.filter((p) => show === 'all' || (show === 'sown') === p.sown)
  const filters = [
    { value: 'all', label: 'All', count: scoped.length },
    { value: 'sow', label: 'To sow', count: scoped.filter((p) => !p.sown).length },
    { value: 'sown', label: 'Sown', count: scoped.filter((p) => p.sown).length },
  ] as const

  /* The card's height follows what's in it, smoothly, instead of jumping when the list grows. */
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | 'auto'>('auto')
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return (
    <Kit>
      <section aria-labelledby="plan-title" className="w-full max-w-[560px] rounded-2xl bg-surface shadow-2">
        <header className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="min-w-0">
            <h3 id="plan-title" className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">Sowing plan</h3>
            <p className="nums text-[13px] text-ink-3">Three beds · {spans[range]}</p>
          </div>
          <BitSegmented label="View" size="sm" options={[...views]} value={view} onChange={setView} />
        </header>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-5 pt-4 pb-4 sm:px-6">
          <BitSegmented label="Range" options={[...ranges]} value={range} onChange={setRange} />
          <BitSegmented label="Show" size="sm" options={[...filters]} value={show} onChange={setShow} />
        </div>
        <motion.div className="overflow-hidden border-t border-line" initial={false} animate={{ height }} transition={fold}>
          <div ref={inner} className="px-5 py-3 sm:px-6">
            <AnimatePresence mode="popLayout" initial={false}>
              {view === 'list' ? (
                <motion.ul key="list" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, ease, delay: 0.05 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                  <AnimatePresence mode="popLayout" initial={false}>
                    {shown.map((p) => (
                      <motion.li
                        key={p.name}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.24, ease }}
                        className="flex items-center gap-3 py-1.5"
                      >
                        <Mark sown={p.sown} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-medium">{p.name}</p>
                          <p className="truncate text-[12.5px] text-ink-3">{p.variety} · {p.bed}</p>
                        </div>
                        <p className={cn('nums shrink-0 text-[13px]', p.sown ? 'text-ink-3' : 'text-ink-2')}>{p.sown ? `Sown ${date(p.day)}` : `By ${date(p.day)}`}</p>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </motion.ul>
              ) : (
                <motion.div key="board" className="grid grid-cols-3 gap-2 py-1" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, ease, delay: 0.05 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                  {beds.map((bed) => {
                    const here = shown.filter((p) => p.bed === bed)
                    return (
                      <div key={bed} className="min-w-0 rounded-xl bg-sunken p-2">
                        <p className="flex items-baseline justify-between gap-1 px-1 pb-1.5 text-[12.5px] font-medium text-ink-2">
                          <span className="truncate">{bed.replace(' bed', '')}</span>
                          <span className="nums hidden text-ink-3 sm:inline">{here.length}</span>
                        </p>
                        <div className="flex flex-col gap-1.5">
                          <AnimatePresence mode="popLayout" initial={false}>
                            {here.map((p) => (
                              <motion.div
                                key={p.name}
                                layout="position"
                                initial={{ opacity: 0, scale: 0.97 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                                transition={{ duration: 0.22, ease }}
                                className="rounded-lg bg-raised px-2.5 py-2 shadow-1"
                              >
                                <p className="flex items-center gap-1.5 text-[13px] font-medium">
                                  <Mark sown={p.sown} small />
                                  <span className="truncate">{p.name}</span>
                                </p>
                                {/* The tick already says sown, so the card only needs the date. */}
                                <p className="nums mt-0.5 truncate text-[12px] text-ink-3">{p.sown ? date(p.day) : `By ${date(p.day)}`}</p>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                          {here.length === 0 && <p className="px-1 pb-1 text-[12px] text-ink-3">Nothing here</p>}
                        </div>
                      </div>
                    )
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </section>
    </Kit>
  )
}

function Mark({ sown, small }: { sown: boolean; small?: boolean }) {
  return (
    <span
      aria-label={sown ? 'Sown' : 'To sow'}
      role="img"
      className={cn('grid shrink-0 place-items-center rounded-full', small ? 'size-3.5' : 'size-[18px]', sown ? 'bg-ok text-surface' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]')}
    >
      {sown && <Check className={small ? 'size-2' : 'size-2.5'} strokeWidth={3.5} />}
    </span>
  )
}
