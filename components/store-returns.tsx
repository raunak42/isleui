'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowLeftRight, Check, MapPin, Truck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { money } from './lib/format'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type ReturnItem = {
  id: string
  name: string
  variant: string
  price: number
  /** The swatch color, so you can tell things apart at a glance. */
  color: string
  /** The next size each way, if it comes in sizes. Lets a size problem become a swap instead of a return. */
  sizes?: { up?: string; down?: string }
}
export type Method = { id: string; label: string; detail: string; kind: 'drop' | 'collect' }
type Props = {
  order: string
  until: string
  items: ReturnItem[]
  methods: Method[]
  /** Where the money goes back to, as you'd recognize it. */
  card: string
  code: string
  onDone?: (r: { item: string; reason: string; swap: boolean; method: string }) => void
}

const REASONS = ['Too small', 'Too big', 'Not what I expected', 'Arrived damaged', 'Rather not say'] as const
type Reason = (typeof REASONS)[number]

/**
 * Returning something in three taps, one question at a time, each answer folding into a single line as you go.
 * If it's the wrong size it offers the right one first, sent now, so you're not without it. At the end the form
 * tears off as a slip with one code to show at the counter: no box, no printer. Saying why is optional, and the
 * refund starts when it's scanned, not when it reaches a warehouse.
 */
export function StoreReturns({ order, until, items, methods, card, code, onDone }: Props) {
  const [item, setItem] = useState<string | null>(null)
  const [reason, setReason] = useState<Reason | null>(null)
  const [swap, setSwap] = useState(false)
  const [method, setMethod] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const id = useId()
  const [say, region] = useAnnouncer()
  const top = useRef<HTMLDivElement>(null)

  const it = items.find((x) => x.id === item)
  const m = methods.find((x) => x.id === method)
  const other = reason === 'Too small' ? it?.sizes?.up : reason === 'Too big' ? it?.sizes?.down : undefined
  const swapping = swap && !!other
  const step = !it ? 0 : !reason ? 1 : !m ? 2 : 3

  const finish = () => {
    if (!it || !reason || !m) return
    setDone(true)
    say(`Return started. Your code is ${code.split('').join(' ')}. ${swapping ? `${it.name} in ${other} is on its way.` : `${money(it.price)} goes back to your ${card} when it’s scanned.`}`)
    onDone?.({ item: it.id, reason, swap: swapping, method: m.id })
  }
  const restart = () => { setDone(false); say('Return canceled. Nothing has been sent.'); requestAnimationFrame(() => top.current?.focus()) }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="w-full max-w-[560px] rounded-[28px] bg-surface p-2.5 shadow-1">
        <AnimatePresence mode="wait" initial={false}>
          {!done ? (
            <motion.div key="form" exit={{ opacity: 0, y: -8, transition: exit }} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }}>
              <header ref={top} tabIndex={-1} className="px-4 pt-5 pb-2 outline-none sm:px-5">
                <h2 id={`${id}-h`} className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">Send something back</h2>
                <p className="mt-1 text-[13.5px] text-ink-2">Free, and you have until {until}. <span className="text-ink-3">{order}</span></p>
              </header>

              <div className="mt-3 flex flex-col gap-2">
                {/* 1. What */}
                <Step n={1} title="What’s going back?" answered={it ? <><Dot color={it.color} />{it.name} <span className="text-ink-3">{it.variant}</span></> : null} onChange={() => { setItem(null); setSwap(false) }}>
                  <div role="group" aria-label="What’s going back?" className="flex flex-col gap-1.5">
                    {items.map((x) => (
                      <Choice key={x.id} on={item === x.id} onPick={() => { setItem(x.id); setSwap(false); say(`${x.name} chosen.`) }}>
                        <span aria-hidden className="size-10 shrink-0 rounded-[10px] shadow-[inset_0_0_0_1px_oklch(0_0_0/0.08),inset_0_-6px_10px_oklch(0_0_0/0.08)]" style={{ background: `linear-gradient(160deg, color-mix(in oklab, white 14%, ${x.color}), ${x.color})` }} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] leading-5 font-medium">{x.name}</span>
                          <span className="block truncate text-[13px] leading-5 text-ink-3">{x.variant}</span>
                        </span>
                        <span className="nums shrink-0 text-[13.5px] text-ink-2">{money(x.price, { cents: x.price % 100 !== 0 })}</span>
                      </Choice>
                    ))}
                  </div>
                </Step>

                {/* 2. Why, optional, one tap */}
                {step >= 1 && (
                  <Step n={2} title="What happened?" note="Only if you want to say." answered={reason ? <>{reason}{swapping && <span className="text-ink-3"> · swapping for {other}</span>}</> : null} onChange={() => { setReason(null); setSwap(false) }}>
                    <div role="group" aria-label="What happened?" className="flex flex-wrap gap-1.5">
                      {REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => { setReason(r); say(r) }}
                          className="press h-9 cursor-pointer rounded-full bg-sunken px-3.5 text-[13.5px] text-ink shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-hover"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </Step>
                )}

                {/* The kind part: a size problem gets the right size first. */}
                <AnimatePresence initial={false}>
                  {step >= 2 && other && it && (
                    <Fold bleed>
                      <div className="pb-0.5">
                        <button
                          type="button"
                          aria-pressed={swap}
                          onClick={() => { setSwap((s) => !s); say(swap ? 'Refund instead.' : `Swapping for ${other}. It ships today.`) }}
                          className={cn(
                            'press flex w-full cursor-pointer items-center gap-3 rounded-[18px] p-3.5 text-left [--press-to:0.985] transition-[background-color,box-shadow] duration-200',
                            swap ? 'bg-ok-soft shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--ok)_45%,transparent)]' : 'bg-info-soft/60 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-info-soft',
                          )}
                        >
                          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-200', swap ? 'bg-ok text-surface' : 'bg-surface text-ink-2 shadow-1')}>
                            <Swap id={swap ? 'y' : 'n'} align="center">{swap ? <Check className="size-4" strokeWidth={2.5} /> : <ArrowLeftRight className="size-4" />}</Swap>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14px] leading-5 font-medium">Want the {other} instead?</span>
                            <span className="block text-[13px] leading-5 text-pretty text-ink-2">We’ll send it today. Return this one when it arrives.</span>
                          </span>
                          <span className="hidden shrink-0 text-[13px] font-medium text-ink-2 sm:block"><Swap id={swap ? 'on' : 'off'} align="end">{swap ? 'Swapping' : 'Swap'}</Swap></span>
                        </button>
                      </div>
                    </Fold>
                  )}
                </AnimatePresence>

                {/* 3. How */}
                {step >= 2 && (
                  <Step n={3} title="How will you send it?" answered={m ? <>{m.label} <span className="text-ink-3">{m.detail}</span></> : null} onChange={() => setMethod(null)}>
                    <div role="group" aria-label="How will you send it?" className="flex flex-col gap-1.5">
                      {methods.map((x) => (
                        <Choice key={x.id} on={method === x.id} onPick={() => { setMethod(x.id); say(`${x.label}. ${x.detail}`) }}>
                          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">
                            {x.kind === 'drop' ? <MapPin className="size-[18px]" /> : <Truck className="size-[18px]" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[14px] leading-5 font-medium">{x.label}</span>
                            <span className="block text-[13px] leading-5 text-pretty text-ink-3">{x.detail}</span>
                          </span>
                        </Choice>
                      ))}
                    </div>
                  </Step>
                )}
              </div>

              <AnimatePresence initial={false}>
                {step === 3 && it && (
                  <Fold bleed>
                    <div className="px-1.5 pt-4 pb-1.5">
                      <button
                        type="button"
                        onClick={finish}
                        className="press flex h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-ink px-5 text-[14.5px] font-medium text-surface transition-colors duration-150 hover:bg-ink/88"
                      >
                        {swapping ? `Send the ${other}, return this` : 'Start the return'}
                      </button>
                      <p className="mt-3 text-center text-[13px] text-pretty text-ink-3">
                        {swapping ? 'No charge for the swap. Nothing to pay either way.' : <><span className="nums text-ink-2">{money(it.price, { cents: it.price % 100 !== 0 })}</span> back to your {card} the day it’s scanned.</>}
                      </p>
                    </div>
                  </Fold>
                )}
              </AnimatePresence>
              {step < 3 && <div className="h-2" />}
            </motion.div>
          ) : (
            it && m && reason && <Slip key="slip" code={code} item={it} method={m} swapTo={swapping ? other : undefined} card={card} onCancel={restart} />
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

function Step({ n, title, note, answered, onChange, children }: { n: number; title: string; note?: string; answered: React.ReactNode; onChange: () => void; children: React.ReactNode }) {
  return (
    <motion.div layout="position" transition={{ type: 'spring', visualDuration: 0.28, bounce: 0 }} className={cn('rounded-[20px] transition-[background-color,box-shadow] duration-300', answered ? 'bg-sunken/60' : 'bg-raised shadow-1')}>
      <AnimatePresence initial={false} mode="popLayout">
        {answered ? (
          <motion.div key="a" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.08 } }} exit={{ opacity: 0, transition: exit }} className="flex min-h-12 items-center gap-3 py-1.5 pr-2 pl-4">
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-surface"><Check className="size-3" strokeWidth={3} /></span>
            <p className="flex min-w-0 flex-1 items-center gap-1.5 truncate text-[13.5px] text-ink"><span className="sr-only">{title} </span>{answered}</p>
            <button type="button" onClick={onChange} className="press hit shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-2 hover:bg-hover hover:text-ink">Change</button>
          </motion.div>
        ) : (
          <motion.div key="q" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease, delay: 0.06 } }} exit={{ opacity: 0, transition: exit }} className="p-4 pt-3.5">
            <p className="mb-3 flex items-baseline gap-2 text-[14.5px] font-medium">
              <span className="nums text-ink-3">{n}</span>{title}
              {note && <span className="text-[13px] font-normal text-ink-3">{note}</span>}
            </p>
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function Choice({ on, onPick, children }: { on: boolean; onPick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className="press flex w-full cursor-pointer items-center gap-3 rounded-[14px] p-2 pr-3.5 text-left [--press-to:0.985] shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-hover"
    >
      {children}
    </button>
  )
}

const Dot = ({ color }: { color: string }) => <span aria-hidden className="size-2.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_oklch(0_0_0/0.1)]" style={{ background: color }} />

/**
 * The slip: a piece of paper torn from the form, its top edge perforated, sliding up and settling. One code,
 * large enough to read off a phone across a counter.
 */
function Slip({ code, item, method, swapTo, card, onCancel }: { code: string; item: ReturnItem; method: Method; swapTo?: string; card: string; onCancel: () => void }) {
  const still = useStill()
  const holes = 'radial-gradient(circle at 7px 0, transparent 4.5px, #000 5px) 0 0 / 14px 100% repeat-x'
  return (
    <motion.div
      key="slip"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 26, rotate: -1.2 }}
      animate={{ opacity: 1, y: 0, rotate: 0, transition: still ? enter : { type: 'spring', visualDuration: 0.6, bounce: 0, delay: 0.05 } }}
      exit={{ opacity: 0, transition: exit }}
      className="p-1.5"
    >
      {/* The shadow sits on a wrapper: a mask would cut a box-shadow off along with the perforations. */}
      <div className="[filter:drop-shadow(0_0_0.5px_oklch(0_0_0/0.18))_drop-shadow(0_2px_3px_oklch(0_0_0/0.06))_drop-shadow(0_14px_22px_oklch(0_0_0/0.08))] dark:[filter:drop-shadow(0_0_0.5px_oklch(1_0_0/0.14))_drop-shadow(0_14px_22px_oklch(0_0_0/0.5))]">
      <div
        className="relative overflow-hidden rounded-b-[18px] bg-[color-mix(in_oklab,var(--raised),oklch(0.965_0.025_85)_70%)] px-5 pt-7 pb-5 sm:px-7 dark:bg-[color-mix(in_oklab,var(--raised),oklch(0.42_0.02_85)_30%)]"
        style={{ WebkitMask: holes, mask: holes }}
      >
        {/* Paper: the faintest fiber, so it doesn't read as another card. */}
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(97deg,oklch(0_0_0/0.012)_0_1px,transparent_1px_5px)] dark:bg-[repeating-linear-gradient(97deg,oklch(1_0_0/0.015)_0_1px,transparent_1px_5px)]" />
        <div className="relative">
          <p className="flex items-center gap-2 text-[13px] font-medium text-ok"><span className="grid size-[18px] place-items-center rounded-full bg-ok text-surface"><Check className="size-3" strokeWidth={3} /></span>Return started</p>
          <p className="mt-5 text-[13.5px] text-ink-2">{method.kind === 'drop' ? `Show this at ${method.label.replace(/^Drop it at /, '')}` : 'Give this to the driver'}</p>
          <p className="nums mt-1 text-[clamp(40px,10vw,56px)] leading-none font-semibold tracking-[0.06em]" aria-label={`Code ${code.split('').join(' ')}`}>
            {code.split('').map((c, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={still ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease, delay: 0.3 + i * 0.035 } }}
              >
                {c === ' ' ? '\u00a0' : c}
              </motion.span>
            ))}
          </p>
          <p className="mt-3 text-[13.5px] leading-5 text-pretty text-ink-2">No box, no label, no printing. Bring the {item.name.toLowerCase()} as it is.</p>

          <div aria-hidden className="my-5 border-t border-dashed border-line-2" />

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-[13.5px]">
            <dt className="text-ink-3">Going back</dt>
            <dd className="min-w-0 truncate text-right">{item.name}, {item.variant}</dd>
            {swapTo ? (
              <>
                <dt className="text-ink-3">Coming to you</dt>
                <dd className="text-right">{item.name}, {swapTo} · ships today</dd>
              </>
            ) : (
              <>
                <dt className="text-ink-3">Refund</dt>
                <dd className="text-right"><span className="nums font-medium">{money(item.price, { cents: item.price % 100 !== 0 })}</span> to your {card}</dd>
              </>
            )}
            <dt className="text-ink-3">When</dt>
            <dd className="text-right">{swapTo ? 'Nothing to pay either way' : 'The day it’s scanned'}</dd>
          </dl>
        </div>
      </div>
      </div>
      <div className="mt-3 flex justify-center">
        <button type="button" onClick={onCancel} className="press hit cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-ink-3 hover:bg-hover hover:text-ink">Changed your mind? Cancel the return</button>
      </div>
    </motion.div>
  )
}
