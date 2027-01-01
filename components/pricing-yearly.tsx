'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { money } from './lib/format'
import { ease, move } from './lib/motion'
import { useStill } from './lib/still'

export type Cycle = 'monthly' | 'yearly'
export type YearlyPlan = {
  id: string
  name: string
  blurb: string
  /** Cents a month, paid monthly. 0 for a free plan. */
  monthly: number
  /** Cents for a whole year, paid once. */
  yearly: number
  features: string[]
  cta: string
  /** The one most people pick. It sits a little forward. */
  best?: boolean
}
type Props = {
  title: string
  line: string
  plans: YearlyPlan[]
  cycle?: Cycle
  /** The day a plan bought now would renew from. Defaults to today. */
  today?: Date
  /** The line under the plans, for people who already have one: the usual line counts from today. */
  terms?: (cycle: Cycle) => string
  onChoose?: (plan: string, cycle: Cycle) => void
}

const dollars = (c: number) => money(c, { cents: c % 100 !== 0 })
const CYCLES: Cycle[] = ['monthly', 'yearly']
/* Payments are a soft sky tint, so the money you keep (green) is the only strong color on the card. */
const PAY = "[--pay:oklch(0.93_0.03_238)] [--pay-hi:oklch(1_0_0/0.55)] [--pay-edge:oklch(0.55_0.06_240/0.14)] [[data-theme='dark']_&]:[--pay:oklch(0.33_0.03_240)] [[data-theme='dark']_&]:[--pay-hi:oklch(1_0_0/0.07)] [[data-theme='dark']_&]:[--pay-edge:oklch(1_0_0/0.07)]"

/**
 * Most pricing tables turn $96 a year into "$8 a month" and leave it there. This one keeps the real numbers in view:
 * what a year costs either way, what lands on your card, and when. Switch to yearly and the twelve payments fuse
 * into one, and the part you'd no longer pay breaks off, drops and opens into the money you keep.
 */
export function PricingYearly({ title, line, plans, cycle: initial = 'monthly', today, terms, onChoose }: Props) {
  const [cycle, setCycle] = useState<Cycle>(initial)
  const [say, region] = useAnnouncer()
  const most = Math.max(0, ...plans.map((p) => p.monthly * 12 - p.yearly))
  const day = today ?? new Date()
  const renews = new Date(day.getFullYear() + 1, day.getMonth(), day.getDate()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const nth = ordinal(day.getDate())

  const pick = (c: Cycle) => {
    if (c === cycle) return
    setCycle(c)
    say(c === 'yearly' ? `Paying yearly. Saves up to ${dollars(most)} a year` : 'Paying monthly')
  }

  return (
    <Kit>
      <section aria-labelledby="pricing-yearly-title" className={cn('mx-auto w-full max-w-[1120px] px-8 py-24 max-sm:px-4 max-sm:py-16', PAY)}>
        <div className="mx-auto max-w-[640px] text-center">
          <h2 id="pricing-yearly-title" className="text-[clamp(32px,4.6vw,50px)] leading-[1.04] font-semibold tracking-[-0.032em] text-balance">{title}</h2>
          <p className="mx-auto mt-4 max-w-[46ch] text-[16.5px] leading-[26px] text-pretty text-ink-2">{line}</p>
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          <div role="radiogroup" aria-label="How you pay" className="relative grid grid-cols-2 rounded-full bg-sunken p-1 shadow-[inset_0_0_0_1px_var(--line)]">
            <motion.span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-raised shadow-1"
              initial={false}
              animate={{ x: cycle === 'yearly' ? '100%' : '0%' }}
              transition={move}
            />
            {CYCLES.map((c, i) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={cycle === c}
                tabIndex={cycle === c ? 0 : -1}
                onClick={() => pick(c)}
                onKeyDown={(e) => {
                  const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
                  if (!by) return
                  e.preventDefault()
                  const next = (i + by + 2) % 2
                  pick(CYCLES[next])
                  ;(e.currentTarget.parentElement!.querySelectorAll('[role=radio]')[next] as HTMLElement).focus()
                }}
                className={cn('relative h-9 min-w-[112px] rounded-full px-5 text-[13.5px] font-medium transition-colors duration-150', cycle === c ? 'text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {c === 'monthly' ? 'Monthly' : 'Yearly'}
              </button>
            ))}
          </div>
          <p className="nums text-[13px] text-ink-2">Yearly saves up to <span className="font-medium text-ok">{dollars(most)}</span> a year</p>
        </div>

        <ul className="mt-12 grid grid-cols-3 items-stretch gap-4 max-lg:mx-auto max-lg:max-w-[440px] max-lg:grid-cols-1">
          {plans.map((p) => (
            <Card key={p.id} plan={p} cycle={cycle} onYearly={() => pick('yearly')} onChoose={() => onChoose?.(p.id, cycle)} />
          ))}
        </ul>

        <p className="mx-auto mt-8 max-w-[62ch] text-center text-[13px] leading-5 text-balance text-ink-3">
          Prices in US dollars, before tax.{' '}
          <Swap id={cycle} align="center" className="inline-grid text-balance">
            {terms ? terms(cycle) : cycle === 'yearly' ? `Yearly plans renew on ${renews}. We email you a week before.` : `Monthly plans renew on the ${nth} of each month. Stop any time.`}
          </Swap>
        </p>
        {region}
      </section>
    </Kit>
  )
}

type Phase = 'm' | 'fuse' | 'y' | 'lift'
/* Strip height, gap between monthly chips, where the slip lands, and how tall it opens. */
const BAR = 28, GAP = 4, DROP = 38, SLIP = 60

/**
 * The year as twelve payments. Pay yearly and they fuse into one, and the part you no longer pay cracks off,
 * drops, and opens into the saving itself. You see it as a share of the year first, then as money.
 */
function Card({ plan, cycle, onYearly, onChoose }: { plan: YearlyPlan; cycle: Cycle; onYearly: () => void; onChoose: () => void }) {
  const still = useStill()
  const free = plan.monthly === 0
  const kept = plan.monthly * 12 - plan.yearly
  const moving = !free && kept > 0
  const [phase, setPhase] = useState<Phase>(cycle === 'yearly' && moving ? 'y' : 'm')
  const strip = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const was = useRef(cycle)

  useLayoutEffect(() => {
    const el = strip.current!
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  /* Each change is a short sequence. A new click mid-way starts the next one from wherever things are. */
  useEffect(() => {
    if (was.current === cycle) return
    was.current = cycle
    if (!moving) return
    if (still) { setPhase(cycle === 'yearly' ? 'y' : 'm'); return }
    const t: ReturnType<typeof setTimeout>[] = []
    if (cycle === 'yearly') { setPhase('fuse'); t.push(setTimeout(() => setPhase('y'), 240)) }
    else { setPhase('lift'); t.push(setTimeout(() => setPhase('fuse'), 560), setTimeout(() => setPhase('m'), 610)) }
    return () => t.forEach(clearTimeout)
  }, [cycle, still, moving])

  const yearly = cycle === 'yearly'
  const perMonth = yearly ? Math.round(plan.yearly / 12) : plan.monthly
  const share = moving ? plan.yearly / (plan.monthly * 12) : 1
  const tile = (w - GAP * 11) / 12
  const tx = w * share + 1.5, tailW = Math.max(0, w * (1 - share) - 1.5)
  const fused = phase !== 'm'
  const split = phase === 'y' || phase === 'lift'
  const open = phase === 'y'
  const chip = 'bg-[var(--pay)] bg-[image:linear-gradient(to_bottom,var(--pay-hi),transparent_65%)] shadow-[inset_0_0_0_1px_var(--pay-edge)]'

  return (
    <li className={cn('relative flex flex-col rounded-[20px] bg-surface p-6 max-sm:p-5', plan.best ? 'shadow-2' : 'shadow-1')}>
      <div className="flex h-6 items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">{plan.name}</h3>
        {plan.best && <span className="rounded-full bg-sunken px-2.5 py-[3px] text-[12px] leading-4 font-medium whitespace-nowrap text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">Our pick</span>}
      </div>
      <p className="mt-0.5 min-h-10 text-[13.5px] text-pretty text-ink-2 max-lg:min-h-0">{plan.blurb}</p>

      <p className="mt-5 flex items-baseline gap-1.5">
        <span className="text-[44px] leading-none font-semibold tracking-[-0.03em]"><RollingNumber value={free ? '$0' : dollars(perMonth)} /></span>
        <span className="text-[14px] text-ink-3">a month</span>
      </p>

      <div className="nums mt-5 flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="text-ink-2">
          {free ? 'Nothing to pay, ever' : <Swap id={cycle}>{yearly ? <>One payment of {dollars(plan.yearly)}</> : <>12 payments of {dollars(plan.monthly)}</>}</Swap>}
        </span>
        {!free && <span className="font-medium text-ink"><RollingNumber value={dollars(yearly ? plan.yearly : plan.monthly * 12)} /> a year</span>}
      </div>

      <div ref={strip} className="relative mt-2.5" style={{ height: DROP + SLIP }}>
        {/* The year, drawn as money. Hidden from screen readers: the words around it say the same thing. */}
        <div aria-hidden className="absolute inset-0">
          {w > 0 && (free ? (
            Array.from({ length: 12 }, (_, i) => <span key={i} className="hatch absolute top-0 rounded-[7px] shadow-[inset_0_0_0_1px_var(--line)]" style={{ left: i * (tile + GAP), width: tile, height: BAR }} />)
          ) : (
            <>
              {Array.from({ length: 12 }, (_, i) => (
                <motion.span
                  key={i}
                  className={cn('absolute top-0 left-0', chip)}
                  initial={false}
                  animate={{ x: fused ? (i * w) / 12 : i * (tile + GAP), width: fused ? w / 12 + 0.5 : tile, borderRadius: fused ? (i === 0 ? '9px 0 0 9px' : i === 11 ? '0 9px 9px 0' : '0px') : '7px' }}
                  transition={{ duration: still ? 0 : 0.22, ease }}
                  style={{ height: BAR, opacity: split ? 0 : 1 }}
                />
              ))}
              {split && <span className={cn('absolute top-0 left-0 rounded-l-[9px] rounded-r-[5px]', chip)} style={{ width: w * share - 1.5, height: BAR }} />}
              {/* The part you no longer pay. It cracks off, drops, turns green and opens into the saving. */}
              <motion.div
                className="absolute top-0 left-0 z-10 overflow-hidden"
                initial={false}
                animate={open
                  ? { x: [tx, tx + 2, tx, 0], y: [0, -4, DROP, DROP], width: [tailW, tailW, tailW, w], height: [BAR, BAR, BAR, SLIP], rotate: [0, -5, 0, 0], borderRadius: [9, 9, 12, 16] }
                  : phase === 'lift'
                    ? { x: [0, tx, tx], y: [DROP, DROP, 0], width: [w, tailW, tailW], height: [SLIP, BAR, BAR], rotate: 0, borderRadius: [16, 10, 9] }
                    : { x: tx, y: 0, width: tailW, height: BAR, rotate: 0, borderRadius: 9 }}
                transition={still ? { duration: 0 } : open ? { duration: 1.05, times: [0, 0.16, 0.5, 1], ease: [0.3, 0, 0.15, 1] } : phase === 'lift' ? { duration: 0.55, times: [0, 0.5, 1], ease: [0.3, 0, 0.15, 1] } : { duration: 0 }}
                style={{ opacity: split ? 1 : 0, originX: 0.3 }}
              >
                <span className={cn('absolute inset-0', chip)} />
                <motion.span
                  className="absolute inset-0 bg-ok-soft bg-[image:linear-gradient(to_bottom,var(--pay-hi),transparent_70%)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ok),transparent_78%),0_12px_24px_-14px_color-mix(in_oklab,var(--ok),transparent_40%)]"
                  initial={false}
                  animate={{ opacity: open ? 1 : 0 }}
                  transition={{ duration: still ? 0 : 0.3, delay: open && !still ? 0.32 : 0 }}
                />
                <motion.span
                  className="nums absolute inset-0 flex items-center gap-3 px-4 whitespace-nowrap text-ok"
                  initial={false}
                  animate={{ opacity: open ? 1 : 0, y: open ? 0 : 4 }}
                  transition={{ duration: still ? 0 : 0.32, delay: open && !still ? 0.72 : 0, ease }}
                >
                  <span className="text-[30px] leading-none font-semibold tracking-[-0.03em]">{dollars(kept)}</span>
                  <span className="text-[13px] leading-[17px]">stays with you<br />every year</span>
                </motion.span>
              </motion.div>
            </>
          ))}
        </div>
        {free && <p className="absolute inset-x-0 text-[13px] leading-5 text-ink-3" style={{ top: DROP + (SLIP - 20) / 2 }}>No card needed, and nothing renews.</p>}
        {moving && (
          <div className="absolute inset-x-0" style={{ top: DROP + (SLIP - 20) / 2 }}>
            <button
              type="button"
              onClick={onYearly}
              inert={phase !== 'm'}
              className={cn('press hit group -mx-1 inline-flex items-center gap-1.5 rounded-md px-1 text-[13px] leading-5 font-medium text-ink-2 transition-opacity hover:text-ink', phase === 'm' ? 'opacity-100 duration-300' : 'opacity-0 duration-100')}
            >
              Pay yearly and keep <span className="nums text-ok">{dollars(kept)}</span>
              <ArrowRight aria-hidden className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.25} />
            </button>
            {yearly && <p className="sr-only">{dollars(kept)} a year stays with you. Charged once, the day you start.</p>}
          </div>
        )}
      </div>

      <Button variant={plan.best ? 'solid' : 'soft'} onClick={onChoose} className="mt-4 h-10 w-full rounded-xl text-[14px]">{plan.cta}</Button>

      <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
        {plan.features.map((f) => (
          <li key={f} className="flex items-start gap-2.5 text-[13.5px]">
            <Check aria-hidden className="mt-[3px] size-3.5 shrink-0 text-ink-3" strokeWidth={2.5} />
            <span className="text-pretty">{f}</span>
          </li>
        ))}
      </ul>
    </li>
  )
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
