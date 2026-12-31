'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowLeft, ArrowRight, Check, LoaderCircle } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type Link = {
  name: string
  /** What sort of tool it is, in a word or two. */
  kind: string
  /** The hue of its mark, 0 to 360. */
  hue: number
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  /** What comes into your product from it. Leave out if nothing does. */
  into?: string
  /** What goes back out to it. Leave out if nothing does. */
  back?: string
  /** What it can read, and what it is never given. */
  reads: string[]
  never: string[]
}
type Props = {
  title: string
  line: string
  /** Your product: its name and its mark. */
  product: { name: string; icon: ComponentType<{ className?: string; strokeWidth?: number }> }
  links: Link[]
  /** One plain line under the button: how long it takes and how to undo it. */
  undo: string
  onConnect?: (name: string) => Promise<void> | void
}

/* A soft lit tile in the tool's own hue: lighter at the top, a fine edge, a little depth. */
const mark = (hue: number): CSSProperties => ({ '--h': hue } as CSSProperties)
const MARK = 'bg-[linear-gradient(180deg,oklch(0.76_0.09_var(--h)),oklch(0.64_0.1_var(--h)))] shadow-[inset_0_1px_0_oklch(1_0_0/0.35),inset_0_0_0_1px_oklch(0_0_0/0.06),0_1px_2px_oklch(0_0_0/0.12),0_6px_14px_-6px_oklch(0.5_0.1_var(--h)/0.55)] text-white dark:bg-[linear-gradient(180deg,oklch(0.66_0.09_var(--h)),oklch(0.52_0.09_var(--h)))]'

/**
 * An integrations section that stays calm: a few tools in an even grid instead of a wall of logos, and for the one
 * you pick, which way the data actually flows. Light runs along the channel in each direction that's used, and a
 * direction that isn't used is shown closed, with the words saying what is read and what is never touched. Most
 * integration pages only tell you the logo fits.
 */
export function ProofIntegrations({ title, line, product, links, undo, onConnect }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [at, setAt] = useState(0)
  const [state, setState] = useState<Record<string, 'busy' | 'on'>>({})
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const l = links[at]
  const Icon = l.icon
  const Mine = product.icon
  const st = state[l.name]

  const pick = (i: number, focus = false) => {
    setAt(i)
    if (focus) tiles.current[i]?.focus()
    const x = links[i]
    say(`${x.name}. ${x.into ? `Into ${product.name}: ${x.into}` : `Nothing comes into ${product.name}.`} ${x.back ? `Back to ${x.name}: ${x.back}` : `Nothing goes back to ${x.name}.`}`)
  }
  const connect = async () => {
    const name = l.name
    if (state[name]) return
    setState((s) => ({ ...s, [name]: 'busy' }))
    await Promise.all([onConnect?.(name), new Promise((r) => setTimeout(r, still ? 300 : 1300))])
    setState((s) => ({ ...s, [name]: 'on' }))
    say(`${name} is connected.`)
  }
  const cols = 2
  const move = (e: React.KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : by !== undefined ? at + by : null
    if (to === null || to < 0 || to >= links.length) return
    e.preventDefault()
    pick(to, true)
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="relative isolate overflow-x-clip bg-bg text-ink [--flow:oklch(0.74_0.09_190)] dark:[--flow:oklch(0.78_0.09_188)]">
        <div className="mx-auto grid max-w-[1180px] items-center gap-x-14 gap-y-10 px-8 py-24 md:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] max-sm:px-5 max-sm:py-16">
          <div className="min-w-0">
            <h2 id={`${id}-h`} className="max-w-[15ch] text-[clamp(32px,4.2vw,50px)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance">{title}</h2>
            <p className="mt-4 max-w-[40ch] text-[16.5px] leading-[26px] text-pretty text-ink-2 max-sm:text-[15.5px] max-sm:leading-6">{line}</p>

            <div role="radiogroup" aria-label="Connections" onKeyDown={move} className="mt-10 grid grid-cols-2 gap-2 max-sm:mt-8">
              {links.map((x, i) => {
                const T = x.icon
                const on = i === at
                return (
                  <button
                    key={x.name}
                    ref={(el) => { tiles.current[i] = el }}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => pick(i)}
                    className={cn(
                      'press relative flex min-w-0 items-center gap-3 rounded-[16px] p-2.5 pr-3 text-left transition-[background-color,box-shadow] duration-200',
                      on ? 'bg-surface shadow-1' : 'hover:bg-hover',
                    )}
                  >
                    <span style={mark(x.hue)} className={cn('grid size-10 shrink-0 place-items-center rounded-[11px]', MARK)}>
                      <T className="size-[19px]" strokeWidth={2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] leading-5 font-medium">{x.name}</span>
                      <span className="block truncate text-[13px] leading-[18px] text-ink-3">{x.kind}</span>
                    </span>
                    <AnimatePresence initial={false}>
                      {state[x.name] === 'on' && (
                        <motion.span
                          key="on"
                          aria-label="Connected"
                          className="grid size-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"
                          initial={{ opacity: 0, scale: 0.6 }}
                          animate={{ opacity: 1, scale: 1, transition: enter }}
                          exit={{ opacity: 0, transition: exit }}
                        >
                          <Check className="size-3" strokeWidth={3} />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="min-w-0 rounded-[28px] bg-surface p-7 shadow-2 max-sm:rounded-[22px] max-sm:p-5">
            {/* The channel: their mark on the left, yours on the right, light running whichever ways data goes. */}
            <div className="flex items-center gap-3 max-sm:gap-2" aria-hidden>
              <div className="relative size-16 shrink-0 max-sm:size-12">
                <AnimatePresence initial={false}>
                  <motion.span
                    key={l.name}
                    style={mark(l.hue)}
                    className={cn('absolute inset-0 grid place-items-center rounded-[18px] max-sm:rounded-[14px]', MARK)}
                    initial={{ opacity: 0, scale: 0.86 }}
                    animate={{ opacity: 1, scale: 1, transition: { type: 'spring', visualDuration: 0.3, bounce: 0.15 } }}
                    exit={{ opacity: 0, scale: 0.92, transition: exit }}
                  >
                    <Icon className="size-7 max-sm:size-6" strokeWidth={1.9} />
                  </motion.span>
                </AnimatePresence>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <Lane on={!!l.into} dir={1} still={still} k={`${l.name}-in`} />
                <Lane on={!!l.back} dir={-1} still={still} k={`${l.name}-back`} />
              </div>
              <span className="grid size-16 shrink-0 place-items-center rounded-[18px] bg-ink text-surface shadow-[inset_0_1px_0_oklch(1_0_0/0.15),0_6px_14px_-6px_oklch(0_0_0/0.45)] max-sm:size-12 max-sm:rounded-[14px]">
                <Mine className="size-7 max-sm:size-6" strokeWidth={1.9} />
              </span>
            </div>

            <dl className="mt-7 grid gap-4 max-sm:mt-6">
              <Way dir={1} label={`Into ${product.name}`} text={l.into} none={`Nothing. ${l.name} only receives.`} k={l.name} />
              <Way dir={-1} label={`Back to ${l.name}`} text={l.back} none={`Nothing. ${product.name} never writes to ${l.name}.`} k={l.name} />
            </dl>

            <div className="mt-6 grid grid-cols-2 gap-3 rounded-[18px] bg-sunken p-4 shadow-[inset_0_0_0_1px_var(--line)] max-sm:grid-cols-1 max-sm:gap-3.5">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-ink-3">It can read</p>
                <p className="mt-1 min-h-10 text-[13.5px] leading-5 text-pretty text-ink max-sm:min-h-0"><Swap id={l.name}>{l.reads.join(', ')}</Swap></p>
              </div>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-ink-3">It never gets</p>
                <p className="mt-1 min-h-10 text-[13.5px] leading-5 text-pretty text-ink max-sm:min-h-0"><Swap id={l.name}>{l.never.join(', ')}</Swap></p>
              </div>
            </div>

            <button
              type="button"
              onClick={connect}
              aria-disabled={!!st}
              className={cn(
                'press mt-6 flex h-12 w-full items-center justify-center rounded-2xl px-5 text-[14.5px] font-medium transition-colors duration-200',
                st === 'on' ? 'cursor-default bg-ok-soft text-ok' : 'bg-ink text-surface hover:bg-ink/88',
                st === 'busy' && 'cursor-progress',
              )}
            >
              <Swap id={`${l.name}-${st ?? 'off'}`} align="center">
                <span className="flex items-center gap-2">
                  {st === 'busy' ? <><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />Connecting {l.name}</> : st === 'on' ? <><Check className="size-4" strokeWidth={2.5} />{l.name} is connected</> : `Connect ${l.name}`}
                </span>
              </Swap>
            </button>
            <p className="mt-3 text-center text-[13px] leading-[18px] text-pretty text-ink-3">{undo}</p>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

function Way({ dir, label, text, none, k }: { dir: 1 | -1; label: string; text?: string; none: string; k: string }) {
  const A = dir === 1 ? ArrowRight : ArrowLeft
  return (
    <div className="grid grid-cols-[148px_minmax(0,1fr)] gap-4 max-sm:grid-cols-1 max-sm:gap-1">
      <dt className="flex items-center gap-2 self-start text-[13.5px] leading-5 font-medium text-ink">
        {/* The same direction as the light in the channel above, so the two read together. */}
        <span aria-hidden className={cn('grid size-5 shrink-0 place-items-center rounded-full transition-colors duration-300', text ? 'bg-[color-mix(in_oklab,var(--flow)_24%,transparent)] text-[color-mix(in_oklab,var(--flow),var(--ink)_45%)]' : 'bg-sunken text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]')}>
          <A className="size-3" strokeWidth={2.5} />
        </span>
        <span className="min-w-0 truncate">{label}</span>
      </dt>
      <dd className={cn('min-h-10 text-[14px] leading-5 text-pretty max-sm:min-h-0', text ? 'text-ink-2' : 'text-ink-3')}>
        <Swap id={`${k}-${label}`}>{text ?? none}</Swap>
      </dd>
    </div>
  )
}

/* One direction of the channel. Beads of light travel along it when it's used; when it isn't, it lies quiet and dashed. */
function Lane({ on, dir, still, k }: { on: boolean; dir: 1 | -1; still: boolean; k: string }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!
    const m = () => setW(el.clientWidth)
    m()
    const r = new ResizeObserver(m)
    r.observe(el)
    return () => r.disconnect()
  }, [])
  /* Keep the beads off until the lane has a width, so they never start from the wrong end. */
  const [ready, setReady] = useState(false)
  useEffect(() => { if (w) setReady(true) }, [w])
  const beads = 4
  const dur = Math.max(1.6, w / 120)
  return (
    <div ref={box} className="relative h-3.5 overflow-hidden rounded-full bg-sunken shadow-[inset_0_1px_2px_oklch(0_0_0/0.08),inset_0_0_0_1px_var(--line)] dark:shadow-[inset_0_1px_2px_oklch(0_0_0/0.4),inset_0_0_0_1px_var(--line)]">
      <motion.span
        className="absolute inset-y-[6px] right-3 left-3 bg-[repeating-linear-gradient(90deg,var(--line-2)_0_4px,transparent_4px_9px)]"
        initial={false}
        animate={{ opacity: on ? 0 : 1 }}
        transition={{ duration: 0.3 }}
      />
      <motion.span
        className="absolute inset-[3px] rounded-full bg-[color-mix(in_oklab,var(--flow)_22%,transparent)]"
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        transition={{ duration: 0.35 }}
      />
      {ready && on && !still && Array.from({ length: beads }, (_, i) => (
        <motion.span
          key={`${k}-${i}`}
          className="absolute top-1/2 left-0 -mt-[3px] h-1.5 w-6 rounded-full bg-[linear-gradient(90deg,transparent,var(--flow),oklch(0.97_0.03_190))] shadow-[0_0_8px_var(--flow)] dark:bg-[linear-gradient(90deg,transparent,var(--flow),oklch(0.95_0.04_190))]"
          style={{ scaleX: dir }}
          initial={{ x: dir === 1 ? -24 : w, opacity: 0 }}
          animate={{ x: dir === 1 ? [-24, w] : [w, -24], opacity: [0, 1, 1, 0] }}
          transition={{ duration: dur, ease: 'linear', repeat: Infinity, delay: (i * dur) / beads, opacity: { duration: dur, times: [0, 0.15, 0.85, 1], repeat: Infinity, delay: (i * dur) / beads } }}
        />
      ))}
      {still && on && <span className="absolute inset-y-[3px] left-1/2 w-6 -translate-x-1/2 rounded-full bg-[var(--flow)]" />}
    </div>
  )
}
