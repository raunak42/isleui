'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { fold } from './lib/motion'
import { useStill } from './lib/still'

export type Note = { kind: string; says: string; who: string; where: string; when: string }
export type Kind = { id: string; label: string; /** For the announcement: "people who grow on a balcony". */ plural: string }
type Props = { title: string; line: string; kinds: Kind[]; notes: Note[]; /** How the notes were gathered, said plainly. */ method: string }

/* One paper color per kind of person, in light and dark. Soft enough to read on, different enough to tell apart. */
const PAPER = [
  '[--paper:oklch(0.962_0.03_150)] [--paper-ink:oklch(0.42_0.07_152)] dark:[--paper:oklch(0.27_0.028_152)] dark:[--paper-ink:oklch(0.82_0.08_152)]',
  '[--paper:oklch(0.962_0.026_25)] [--paper-ink:oklch(0.45_0.09_25)] dark:[--paper:oklch(0.28_0.03_22)] dark:[--paper-ink:oklch(0.84_0.07_25)]',
  '[--paper:oklch(0.962_0.024_232)] [--paper-ink:oklch(0.43_0.08_238)] dark:[--paper:oklch(0.27_0.03_236)] dark:[--paper-ink:oklch(0.83_0.07_236)]',
  '[--paper:oklch(0.968_0.036_82)] [--paper-ink:oklch(0.45_0.08_70)] dark:[--paper:oklch(0.285_0.03_78)] dark:[--paper-ink:oklch(0.85_0.08_80)]',
  '[--paper:oklch(0.962_0.028_192)] [--paper-ink:oklch(0.42_0.065_195)] dark:[--paper:oklch(0.27_0.03_195)] dark:[--paper-ink:oklch(0.83_0.07_192)]',
]
const GAP = 14
const FEW = 6

/**
 * A wall of short notes from customers, each on paper the color of the kind of person who wrote it, so the wall
 * reads as a crowd before you read a word. Point at a kind and its notes lift where they already sit; pick it and
 * they gather together while the rest step away. The line under the wall says how the notes were collected,
 * which is the part testimonial walls usually leave out.
 */
export function ProofNotes({ title, line, kinds, notes, method }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [kind, setKind] = useState<string | null>(null)
  const [peek, setPeek] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const [w, setW] = useState(0)
  const [hs, setHs] = useState<number[]>([])
  const wall = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLElement | null)[]>([])
  const chips = useRef<(HTMLButtonElement | null)[]>([])

  useLayoutEffect(() => {
    const el = wall.current!
    const measure = () => setW(el.clientWidth)
    measure()
    const r = new ResizeObserver(measure)
    r.observe(el)
    return () => r.disconnect()
  }, [])
  const cols = w >= 960 ? 4 : w >= 700 ? 3 : w >= 480 ? 2 : 1
  const cw = w ? (w - GAP * (cols - 1)) / cols : 0
  /* Heights depend only on the width, so they're read once per width, before paint. */
  useLayoutEffect(() => {
    if (!cw) return
    setHs(cards.current.map((c) => c?.offsetHeight ?? 0))
  }, [cw])
  /* The first placement happens before anything is seen, so nothing flies in from the corner. */
  const [settled, setSettled] = useState(false)
  useEffect(() => { if (hs.length && !settled) requestAnimationFrame(() => setSettled(true)) }, [hs.length, settled])

  const shown = notes.map((n, i) => ({ n, i })).filter(({ n }) => !kind || n.kind === kind)
  /* On a phone one long column is too much to scroll past; the first few stand for the rest until asked. */
  const capped = cols === 1 && !all && shown.length > FEW
  const visible = new Set((capped ? shown.slice(0, FEW) : shown).map(({ i }) => i))

  /* Masonry: each visible note goes into the shortest column. Hidden ones wait where they last were. */
  const spot = new Map<number, { x: number; y: number }>()
  const tops = Array(cols).fill(0)
  for (const { i } of shown) {
    if (!visible.has(i)) continue
    const c = tops.indexOf(Math.min(...tops))
    spot.set(i, { x: c * (cw + GAP), y: tops[c] })
    tops[c] += (hs[i] ?? 160) + GAP
  }
  const height = Math.max(0, Math.max(...tops) - GAP)
  const last = useRef(new Map<number, { x: number; y: number }>())
  for (const [i, p] of spot) last.current.set(i, p)
  const order = [...visible]
  const shownH = useRef(0)
  if (!settled) shownH.current = height

  const pick = (k: string | null, focus = false) => {
    setKind(k)
    setAll(false)
    if (focus) chips.current[k ? kinds.findIndex((x) => x.id === k) + 1 : 0]?.focus()
    const n = notes.filter((x) => !k || x.kind === k).length
    say(k ? `Showing ${n} notes from ${kinds.find((x) => x.id === k)!.plural}.` : `Showing all ${n} notes.`)
  }
  const options: (Kind | null)[] = [null, ...kinds]
  const at = kind ? kinds.findIndex((x) => x.id === kind) + 1 : 0
  const count = (k: string | null) => notes.filter((x) => !k || x.kind === k).length

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="relative isolate overflow-x-clip bg-bg text-ink">
        <div className="mx-auto max-w-[1180px] px-8 py-24 max-sm:px-5 max-sm:py-16">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 id={`${id}-h`} className="text-[clamp(32px,4.4vw,54px)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance">{title}</h2>
            <p className="mx-auto mt-4 max-w-[44ch] text-[16.5px] leading-[26px] text-balance text-ink-2 max-sm:text-[15.5px] max-sm:leading-6">{line}</p>
          </div>

          <div
            role="radiogroup"
            aria-label="Whose notes to show"
            className="mx-auto mt-9 flex max-w-full flex-wrap justify-center gap-2 max-sm:mt-7"
            onKeyDown={(e) => {
              const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
              if (!by) return
              e.preventDefault()
              const o = options[(at + by + options.length) % options.length]
              pick(o?.id ?? null, true)
            }}
            onPointerLeave={() => setPeek(null)}
          >
            {options.map((o, j) => {
              const on = (o?.id ?? null) === kind
              return (
                <button
                  key={o?.id ?? 'all'}
                  ref={(el) => { chips.current[j] = el }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on ? 0 : -1}
                  onClick={() => pick(o?.id ?? null)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setPeek(o?.id ?? null)}
                  onFocus={() => setPeek(null)}
                  className={cn(
                    'press flex h-10 items-center gap-2 rounded-full pr-3.5 pl-3 text-[14px] font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 max-sm:h-9 max-sm:text-[13.5px]',
                    o && PAPER[(j - 1) % PAPER.length],
                    on ? 'bg-ink text-surface shadow-1' : 'bg-surface text-ink-2 shadow-1 hover:text-ink',
                  )}
                >
                  {o ? <span aria-hidden className={cn('size-2 rounded-full bg-[var(--paper-ink)] transition-opacity', on ? 'opacity-100' : 'opacity-80')} /> : null}
                  {o?.label ?? 'Everyone'}
                  <span className={cn('nums text-[12.5px]', on ? 'text-surface/60' : 'text-ink-3')}>{count(o?.id ?? null)}</span>
                </button>
              )
            })}
          </div>

          <motion.div
            ref={wall}
            className="relative mt-10 max-sm:mt-8"
            initial={false}
            animate={{ height: hs.length ? height : 'auto' }}
            /* Shrinking waits for the notes to land, so the line below never slides up under them. */
            transition={still || !settled ? { duration: 0 } : height < shownH.current ? { ...fold, duration: 0.4, delay: 0.32 } : fold}
            onAnimationComplete={() => { shownH.current = height }}
          >
            {notes.map((n, i) => {
              const k = kinds.findIndex((x) => x.id === n.kind)
              const on = visible.has(i)
              const p = spot.get(i) ?? last.current.get(i) ?? { x: 0, y: 0 }
              const lit = peek !== null && peek !== kind && n.kind === peek && on
              const dim = peek !== null && peek !== kind && n.kind !== peek && on
              const rank = order.indexOf(i)
              return (
                <motion.figure
                  key={i}
                  ref={(el) => { cards.current[i] = el }}
                  aria-hidden={!on}
                  inert={!on}
                  initial={false}
                  animate={{ x: p.x, y: on ? p.y - (lit ? 4 : 0) : p.y + 16, opacity: on ? (dim ? 0.45 : 1) : 0, scale: on ? 1 : 0.97 }}
                  transition={
                    still || !settled
                      ? { duration: 0 }
                      : on
                        ? { type: 'spring', visualDuration: 0.5, bounce: 0, delay: peek !== null ? 0 : Math.min(rank, 12) * 0.025, opacity: { duration: 0.25, delay: peek !== null ? 0 : Math.min(rank, 12) * 0.025 } }
                        : { duration: 0.2, ease: [0.32, 0.72, 0, 1] }
                  }
                  style={{ width: cw || '100%', zIndex: on ? 1 : 0, visibility: hs.length ? undefined : 'hidden' }}
                  className={cn(
                    'absolute top-0 left-0 m-0 flex flex-col rounded-[20px] bg-[var(--paper)] px-5 pt-[18px] pb-4 transition-shadow duration-300 will-change-transform',
                    PAPER[k % PAPER.length],
                    !on && 'pointer-events-none',
                    lit
                      ? 'shadow-[inset_0_1px_0_oklch(1_0_0/0.6),0_0_0_1px_oklch(0_0_0/0.05),0_18px_36px_-16px_oklch(0.3_0.03_200/0.35)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(1_0_0/0.06),0_20px_40px_-14px_oklch(0_0_0/0.7)]'
                      : 'shadow-[inset_0_1px_0_oklch(1_0_0/0.6),0_0_0_1px_oklch(0_0_0/0.04),0_1px_2px_oklch(0_0_0/0.04)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.05),0_0_0_1px_oklch(1_0_0/0.05)]',
                  )}
                >
                  <blockquote className="text-[15px] leading-[23px] tracking-[-0.003em] text-pretty text-ink">{n.says}</blockquote>
                  <figcaption className="mt-3.5 flex items-baseline justify-between gap-3 text-[13px] leading-[18px]">
                    <span className="min-w-0 truncate"><span className="font-medium text-[var(--paper-ink)]">{n.who}</span><span className="text-ink-3"> · {n.where}</span></span>
                    <span className="nums shrink-0 text-ink-3">{n.when}</span>
                  </figcaption>
                </motion.figure>
              )
            })}
          </motion.div>

          {capped && (
            <div className="mt-5 flex justify-center">
              <button type="button" onClick={() => setAll(true)} className="press h-10 rounded-full bg-surface px-4 text-[14px] font-medium text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--surface),var(--ink)_4%)]">
                Show all {shown.length} notes
              </button>
            </div>
          )}

          <p className="mx-auto mt-10 max-w-[60ch] text-center text-[13.5px] leading-5 text-balance text-ink-3 max-sm:mt-8">{method}</p>
        </div>
        {region}
      </section>
    </Kit>
  )
}
