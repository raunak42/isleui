'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useRef, useState } from 'react'
import { NavPages } from '../components/nav-pages'
import { Kit } from '../components/ui/kit'
import { enter, exit } from '../components/lib/motion'

/* Sample content. The people and companies are made up. */
const titles = [
  'The walk to the ferry', 'Bread, second attempt', 'What Nan said about the war', 'Couldn’t sleep again', 'First swim of the year',
  'Notes from the allotment meeting', 'Mum’s birthday', 'A long letter I won’t send', 'Rain all week', 'Finished the blue jumper',
  'The new job, day one', 'Train to Inverness', 'Things I want this year', 'A good argument with Theo', 'The fox in the garden',
  'Reading on the stairs', 'Cold, bright morning', 'Packing the old flat', 'Night shift thoughts', 'The cherry tree came out',
  'Learning the cello, week six', 'Dinner at Ana’s', 'Why I keep this journal', 'Lost my keys twice', 'Snow, finally',
  'Back from the coast', 'A quiet Sunday', 'The hospital visit', 'Plans for the spare room', 'What the river looked like',
]

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const SHORT = MONTHS.map((m) => m.slice(0, 3))

type Entry = { date: Date; title: string; words: number }

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const START = new Date(2022, 4, 1)

const END = new Date(2026, 11, 20)

const DAY = 86400000

function makeEntries(): Entry[] {
  const r = rng(14)
  const out: Entry[] = []
  let n = 0
  for (let t = END.getTime(); t >= START.getTime(); t -= DAY) {
    const d = new Date(t)
    const m = d.getMonth()
    const winter = 0.5 + 0.5 * Math.cos(((m + 0.5) / 12) * Math.PI * 2)
    const moving = d >= new Date(2024, 6, 10) && d < new Date(2024, 8, 20)
    const chance = moving ? 0.03 : 0.2 + 0.5 * winter
    if (r() < chance) out.push({ date: d, title: titles[(n++ * 7) % titles.length], words: 80 + Math.round(r() * r() * 1600) })
  }
  return out
}

const PER = 8

const part = (d: Date) => (d.getDate() <= 10 ? 'Early' : d.getDate() <= 20 ? 'Mid' : 'Late')

function words(items: Entry[]) {
  /* A page runs newest to oldest. Most pages sit inside a few weeks, so the middle entry names them; a sparse page names its months. */
  const first = items[0].date
  const last = items[items.length - 1].date
  const mid = items[Math.floor(items.length / 2)].date
  if ((first.getTime() - last.getTime()) / DAY <= 40) return `${part(mid)} ${MONTHS[mid.getMonth()]} ${mid.getFullYear()}`
  return first.getFullYear() === last.getFullYear()
    ? `${MONTHS[last.getMonth()]} to ${MONTHS[first.getMonth()]} ${first.getFullYear()}`
    : `${SHORT[last.getMonth()]} ${last.getFullYear()} to ${SHORT[first.getMonth()]} ${first.getFullYear()}`
}

export const Demo = () => {
  const entries = useMemo(makeEntries, [])
  const pages = Math.ceil(entries.length / PER)
  const [page, setPage] = useState(9)
  const from = useRef(page)

  const model = useMemo(() => {
    const span = END.getTime() - START.getTime()
    /* Left is now, right is long ago, matching the pages. */
    const x = (d: Date) => (END.getTime() - d.getTime()) / span
    const buckets = 56
    const density = Array.from({ length: buckets }, () => 0)
    for (const e of entries) density[Math.min(buckets - 1, Math.floor(x(e.date) * buckets))]++
    const pageOf = (p: number) => entries.slice((p - 1) * PER, p * PER)
    const marks = [2026, 2025, 2024, 2023, 2022].map((y) => ({ at: Math.max(0, x(new Date(y, 11, 31, 23))), label: String(y) })).filter((m) => m.at < 0.94)
    return {
      density,
      marks,
      describe: (p: number) => {
        return words(pageOf(p))
      },
      span: (p: number): [number, number] => {
        const items = pageOf(p)
        return [x(items[0].date), x(items[items.length - 1].date)]
      },
      pageAt: (at: number) => {
        const t = END.getTime() - at * span
        const i = entries.findIndex((e) => e.date.getTime() <= t)
        return Math.floor((i < 0 ? entries.length - 1 : i) / PER) + 1
      },
      pageOf,
    }
  }, [entries])

  const dir = page >= from.current ? 1 : -1
  const items = model.pageOf(page)

  return (
    <Kit>
      <div className="w-full max-w-[640px] rounded-2xl bg-surface shadow-2">
        <div className="flex items-baseline justify-between gap-3 px-5 pt-5 sm:px-6">
          <h3 className="text-[17px] font-semibold tracking-[-0.01em]">Journal</h3>
          <span className="nums text-[13px] text-ink-3">{entries.length} entries since May 2022</span>
        </div>

        <div className="relative mt-2 grid px-2 sm:px-3">
          <AnimatePresence initial={false} custom={dir}>
            <motion.ul
              key={page}
              custom={dir}
              variants={{
                in: (d: number) => ({ opacity: 0, y: d * 6 }),
                at: { opacity: 1, y: 0, transition: enter },
                out: (d: number) => ({ opacity: 0, y: d * -4, transition: exit }),
              }}
              initial="in"
              animate="at"
              exit="out"
              className="[grid-area:1/1]"
            >
              {Array.from({ length: PER }, (_, i) => items[i]).map((e, i) => (
                <li key={e ? e.date.getTime() : `gap-${i}`} className="flex h-11 items-center gap-3 rounded-lg px-3">
                  {e && (
                    <>
                      <span className="nums w-[52px] shrink-0 text-[13px] text-ink-3">
                        {SHORT[e.date.getMonth()]} {e.date.getDate()}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{e.title}</span>
                      <span className="nums shrink-0 text-[13px] text-ink-3">{e.words.toLocaleString('en-GB')} words</span>
                    </>
                  )}
                </li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>

        <div className="mt-2 border-t border-line px-4 pt-5 pb-5 sm:px-6">
          <NavPages
            label="Journal"
            pages={pages}
            page={page}
            onPage={(p) => {
              from.current = page
              setPage(p)
            }}
            describe={model.describe}
            density={model.density}
            span={model.span}
            pageAt={model.pageAt}
            marks={model.marks}
          />
        </div>
      </div>
    </Kit>
  )
}
