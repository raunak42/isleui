'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Moon, type LucideIcon } from 'lucide-react'
import { AnimatePresence, LayoutGroup, animate, motion, useMotionValue } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { addMonths, show } from './lib/dates'
import { money, plural } from './lib/format'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

/** When something happens: the day the paid time runs out, the day read-only access ends, the day a pause ends, or never. */
type Stop = 'end' | 'gone' | 'back' | 'kept'
type Change = [Stop, string?]
export type Thing = {
  id: string
  icon: LucideIcon
  /** As it reads in a list, like “18 projects”. */
  name: string
  /** What happens to it, and when, if you cancel and if you pause. Write `{end}`, `{gone}`, `{back}` and `{price}` for those values. */
  cancel: Change[]
  pause: Change[]
}
type Mode = 'cancel' | 'pause'
type Props = {
  plan: string
  /** Cents a month, or a year with `per`. */
  price: number
  /** */
  per?: 'month' | 'year'
  today: number
  /** The day it's paid up to, which is when anything starts to change. */
  paidTo: number
  /** How long things stay readable after canceling, in days. */
  grace: number
  things: Thing[]
  /** Asked only after it's done, so it can never stand in the way. */
  reasons?: string[]
  onPause: (months: number) => Promise<void>
  onCancel: () => Promise<void>
  /** Takes it back, before the day comes. */
  onUndo: () => Promise<void>
  onReason?: (reason: string) => void
}

/**
 * Canceling, said plainly. The first thing you read is what happens and when; under it, one short timeline of
 * what changes on which day, and what is kept for good. Pausing is offered once, quietly, and switching to it
 * reshapes the same timeline in place. One button, and it can be taken back until the day.
 */
export function BillingCancel({ plan, price, per = 'month', today, paidTo, grace, things, reasons = [], onPause, onCancel, onUndo, onReason }: Props) {
  const still = useStill()
  const [mode, setMode] = useState<Mode>('cancel')
  const [months, setMonths] = useState(2)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<null | { mode: Mode; months: number }>(null)
  const [why, setWhy] = useState<string | null>(null)
  const [fail, setFail] = useState('')
  const [say, region] = useAnnouncer()

  const back = addMonths(paidTo, months)
  const gone = paidTo + grace
  const left = paidTo - today
  const fill = (s: string) => s.replaceAll('{end}', show(paidTo)).replaceAll('{gone}', show(gone)).replaceAll('{back}', show(back)).replaceAll('{price}', money(price))
  const at = (stop: Stop, m: Mode = mode) => things.flatMap((t) => t[m].filter(([s]) => s === stop).map(([, text]) => ({ key: `${t.id}-${stop}`, icon: t.icon, text: fill(text ?? t.name) })))
  const kept = things.filter((t) => t[mode].some(([s]) => s === 'kept'))
  const lock = !!done || busy

  const pick = (m: Mode, n = months) => {
    if (lock) return
    setMode(m); setMonths(n); setFail('')
    const to = addMonths(paidTo, n)
    say(m === 'pause' ? `If you pause, ${plan} sleeps from ${show(paidTo)} until ${show(to)}. Nothing is charged and nothing is deleted.` : `If you cancel, ${plan} ends on ${show(paidTo)}. ${at('gone', m).length ? `On ${show(gone)}: ${at('gone', m).map((x) => x.text).join(', ')}.` : ''}`)
  }
  const go = async () => {
    if (lock) return
    setBusy(true); setFail('')
    try {
      if (mode === 'pause') await onPause(months)
      else await onCancel()
      setDone({ mode, months })
      say(mode === 'pause' ? `Paused. ${plan} sleeps from ${show(paidTo)} until ${show(back)}` : `Canceled. ${plan} ends on ${show(paidTo)}. You can change your mind until then`)
    } catch {
      setFail('That didn’t go through. Nothing has changed.')
      say('That didn’t go through. Nothing has changed')
    }
    setBusy(false)
  }
  const undo = async () => {
    setBusy(true); setFail('')
    try { await onUndo(); setDone(null); setWhy(null); say(`${plan} carries on as before`) } catch { setFail('That didn’t go through. Try again.') }
    setBusy(false)
  }
  const tell = (r: string) => { setWhy(r); onReason?.(r); say('Thank you') }

  const third: Stop = mode === 'cancel' ? 'gone' : 'back'
  const later = mode === 'cancel' ? `${grace} days later` : `${plural(months, 'month')} later`
  const head = done
    ? (done.mode === 'cancel' ? `${plan} ends on ${show(paidTo)}.` : `${plan} sleeps until ${show(addMonths(paidTo, done.months))}.`)
    : (mode === 'cancel' ? `If you cancel, ${plan} ends on ${show(paidTo)}.` : `If you pause, ${plan} sleeps until ${show(back)}.`)
  const line = (k: string, Icon: LucideIcon, text: string, dim?: boolean) => (
    <motion.li
      key={k}
      layout={still ? false : 'position'}
      initial={still ? false : { opacity: 0 }}
      animate={{ opacity: 1, transition: { ...enter, delay: 0.08 } }}
      exit={{ opacity: 0, transition: exit }}
      transition={still ? { duration: 0 } : move}
      className="flex items-start gap-2.5 py-[3px]"
    >
      <Icon aria-hidden className="mt-[3px] size-[15px] shrink-0 text-ink-3" strokeWidth={1.75} />
      <Swap id={text}><span className={cn('block text-pretty', dim && 'text-ink-2')}>{text}</span></Swap>
    </motion.li>
  )

  return (
    <Kit>
      <Grow className="@container w-full max-w-[620px] rounded-2xl bg-surface shadow-1">
        <section aria-label={`Cancel ${plan}`}>
          <header className="px-7 pt-7 @max-[520px]:px-5 @max-[520px]:pt-6">
            <p className="nums text-[13px] text-ink-3">{plan} · {money(price)} a {per} · paid until {show(paidTo)}</p>
            <h3 className="nums mt-2 flex items-center gap-2.5 text-[26px] leading-[34px] font-semibold tracking-[-0.022em] text-balance @max-[420px]:text-[22px] @max-[420px]:leading-[30px]">
              <AnimatePresence initial={false}>
                {done && (
                  <motion.span key="ok" initial={still ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.35 }} className="grid size-7 shrink-0 place-items-center rounded-full bg-ok text-surface">
                    <Check className="size-4" strokeWidth={3} aria-hidden />
                  </motion.span>
                )}
              </AnimatePresence>
              <Swap id={head}><span className="block">{head}</span></Swap>
            </h3>
          </header>

          {/* What changes, and when. One rail: yours until the paid time runs out, then fading (read only) or asleep. */}
          <LayoutGroup id="cancel-when">
            <ol className="mt-6 px-7 text-[14px] leading-5 @max-[520px]:px-5" aria-label="What happens and when">
              <Day dot="now" rail="live" date={`Today, ${show(today)}`} note={`Everything works as usual for ${plural(left, 'more day')}`} still={still} />
              <Day dot="end" rail={mode === 'cancel' ? 'fade' : 'sleep'} date={show(paidTo)} note={mode === 'cancel' ? `${plan} ends` : `${plan} sleeps`} still={still}>
                <AnimatePresence initial={false} mode="popLayout">{at('end').map((l) => line(l.key, l.icon, l.text))}</AnimatePresence>
              </Day>
              {(mode === 'pause' || at('gone').length > 0) && <Day dot={third} date={show(mode === 'cancel' ? gone : back)} note={later} still={still}>
                <AnimatePresence initial={false} mode="popLayout">{at(third).map((l) => line(l.key, l.icon, l.text))}</AnimatePresence>
              </Day>}
              {kept.length > 0 && (
                <Day dot="kept" date={mode === 'cancel' ? 'Kept for good' : 'Untouched'} note={list(kept.map((t, i) => (i ? t.name.replace(/^Your/, 'your') : t.name)))} plain still={still} />
              )}
            </ol>
          </LayoutGroup>

          {/* The gentler way out, offered once and quietly. After it's done, the same place asks why, and only then. */}
          <div className="mx-7 mt-4 min-h-[60px] @max-[520px]:mx-5">
            <Swap id={done ? 'why' : mode} className="justify-items-stretch">
              {done ? (
                reasons.length > 0 && (
                  <fieldset>
                    <legend className="text-[13px] text-ink-2">If you’d like to say why: <span className="text-ink-3">it changes nothing.</span></legend>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {reasons.map((r) => (
                        <button key={r} type="button" aria-pressed={why === r} onClick={() => tell(r)} className={cn('press h-8 rounded-full px-3 text-[13px] transition-colors duration-150', why === r ? 'bg-ink text-surface' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--line-2)] hover:bg-hover hover:text-ink')}>{r}</button>
                      ))}
                    </div>
                  </fieldset>
                )
              ) : mode === 'cancel' ? (
                <div className="flex w-full items-center gap-3 rounded-xl bg-sunken px-4 py-3 @max-[420px]:flex-col @max-[420px]:items-stretch">
                  <Moon aria-hidden className="size-4 shrink-0 text-ink-3 @max-[420px]:hidden" strokeWidth={1.75} />
                  <p className="min-w-0 flex-1 text-[13px] leading-[18px] text-ink-2 text-pretty"><span className="font-medium text-ink">Rather take a break?</span> Pause for up to 3 months. Nothing is charged and nothing is deleted.</p>
                  <Button size="sm" onClick={() => pick('pause')} className="shrink-0">Pause instead</Button>
                </div>
              ) : (
                <div className="flex w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-sunken px-4 py-3 @max-[520px]:flex-col @max-[520px]:items-stretch @max-[520px]:px-2 @max-[520px]:pt-2 @max-[520px]:pb-1">
                  <span id="cancel-for" className="text-[13px] text-ink-2 @max-[520px]:sr-only">Pause for</span>
                  <div role="radiogroup" aria-labelledby="cancel-for" className="flex gap-1 @max-[520px]:grid @max-[520px]:grid-cols-3" onKeyDown={(e) => {
                    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
                    if (!d) return
                    e.preventDefault()
                    const n = Math.min(3, Math.max(1, months + d)); pick('pause', n)
                    ;(e.currentTarget.querySelector(`[data-n="${n}"]`) as HTMLElement | null)?.focus()
                  }}>
                    {[1, 2, 3].map((n) => (
                      <button key={n} type="button" role="radio" data-n={n} aria-checked={months === n} tabIndex={months === n ? 0 : -1} onClick={() => pick('pause', n)} className={cn('press hit nums h-8 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150', months === n ? 'bg-surface text-ink shadow-[0_0_0_1px_var(--line-2),0_1px_2px_oklch(0_0_0/0.06)]' : 'text-ink-2 hover:text-ink')}>
                        {plural(n, 'month')}
                      </button>
                    ))}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => pick('cancel')} className="ml-auto @max-[520px]:ml-0">Cancel instead</Button>
                </div>
              )}
            </Swap>
          </div>

          <footer className="mt-5 flex min-h-[72px] items-center justify-between gap-4 border-t border-line px-7 py-4 @max-[520px]:flex-col-reverse @max-[520px]:items-stretch @max-[520px]:gap-3 @max-[520px]:px-5">
            <p aria-live="polite" className={cn('nums min-w-0 text-[13px] leading-[18px] text-pretty', fail ? 'text-bad' : 'text-ink-3')}>
              {fail || (done
                ? `You can change your mind until ${show(paidTo)}.`
                : mode === 'pause' ? `Nothing charged on ${skipped(paidTo, months)}. We’ll email you a week before it wakes.` : `Nothing more to pay, and you can change your mind until ${show(paidTo)}.`)}
            </p>
            {done ? (
              <Button onClick={undo} aria-disabled={busy || undefined} className="h-10 shrink-0 rounded-[10px] px-4 text-[14px]">
                <Swap id={busy ? 'b' : 'u'} align="center">{busy ? 'Undoing' : done.mode === 'pause' ? 'Don’t pause' : `Keep ${plan}`}</Swap>
              </Button>
            ) : (
              <Button variant="solid" onClick={go} aria-disabled={busy || undefined} className="h-10 shrink-0 rounded-[10px] px-4 text-[14px]">
                <Swap id={busy ? 'busy' : `${mode}${months}`} align="center"><span className="nums">{busy ? (mode === 'pause' ? 'Pausing' : 'Canceling') : mode === 'pause' ? `Pause until ${show(back)}` : `Cancel on ${show(paidTo)}`}</span></Swap>
              </Button>
            )}
          </footer>
        </section>
        {region}
        <style>{'@keyframes cancel-drift{to{background-position:0 7px}}'}</style>
      </Grow>
    </Kit>
  )
}

/** “a, b and c”. */
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)
/** The bill days a pause skips: “Jan 14 and Feb 14”. */
const skipped = (from: number, n: number) => list(Array.from({ length: n }, (_, i) => show(addMonths(from, i))))

const RAIL = 'absolute top-[22px] -bottom-[23px] left-[7px] w-[2px] rounded-full'

/** One day on the timeline: a dot, the date, and what happens. The rail below it says how the time after it feels. */
function Day({ dot, rail, date, note, plain, still, children }: { dot: 'now' | Stop; rail?: 'live' | 'fade' | 'sleep'; date: string; note: string; /** The note is the content, not an aside. */ plain?: boolean; still: boolean; children?: React.ReactNode }) {
  return (
    <motion.li layout={still ? false : 'position'} transition={move} className="relative grid grid-cols-[16px_minmax(0,1fr)] gap-x-4 pb-5 last:pb-3">
      <span aria-hidden className="relative">
        <span className={cn('absolute top-[3px] left-0 grid size-4 place-items-center rounded-full transition-[background-color,box-shadow] duration-300',
          dot === 'now' ? 'bg-ink' : dot === 'end' ? 'bg-surface shadow-[inset_0_0_0_2px_var(--ink)]' : dot === 'back' ? 'bg-info' : dot === 'kept' ? 'bg-ok-soft text-ok' : 'bg-surface shadow-[inset_0_0_0_1.5px_var(--line-2)]')}>
          {dot === 'now' && <span className="size-1.5 rounded-full bg-surface" />}
          {dot === 'kept' && <Check className="size-2.5" strokeWidth={3.5} />}
        </span>
        {rail && (
          <>
            <span className={cn(RAIL, 'bg-[color-mix(in_oklab,var(--ink)_24%,transparent)] transition-opacity duration-300', rail !== 'live' && 'opacity-0')} />
            {/* Read only: the rail thins out to nothing, the way access does. */}
            <span className={cn(RAIL, 'bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--ink)_24%,transparent),transparent)] transition-opacity duration-300', rail !== 'fade' && 'opacity-0')} />
            {/* The rail runs through the row’s bottom padding to the next dot. Asleep: soft dots drifting down, slowly, until it wakes. */}
            <span className={cn(RAIL, 'w-[3px] -translate-x-[0.5px] bg-[radial-gradient(circle,var(--info)_1.1px,transparent_1.5px)] bg-[length:3px_7px] transition-opacity duration-300', rail !== 'sleep' && 'opacity-0', !still && rail === 'sleep' && 'animate-[cancel-drift_2.4s_linear_infinite]')} />
          </>
        )}
      </span>
      <div className="min-w-0">
        <p className="nums flex flex-wrap items-baseline gap-x-2 leading-[22px]">
          <span className="font-semibold">{date}</span>
          <Swap id={note}><span className={cn('text-pretty', plain ? 'text-ink-2' : 'text-[13px] text-ink-3')}>{note}</span></Swap>
        </p>
        {children && <ul className="mt-1">{children}</ul>}
      </div>
    </motion.li>
  )
}

/** A surface whose height follows its content smoothly, so switching never makes the page jump. */
function Grow({ children, className }: { children: React.ReactNode; className?: string }) {
  const height = useMotionValue<number | string>('auto')
  const inner = useRef<HTMLDivElement>(null)
  const ready = useRef(false)
  const still = useStill()
  useLayoutEffect(() => {
    const el = inner.current!
    const fit = () => {
      const h = el.offsetHeight
      if (!ready.current || still) { height.set(h); ready.current = true; return }
      animate(height, h, move)
    }
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [still, height])
  return (
    <motion.div style={{ height }} className={cn('overflow-hidden', className)}>
      <div ref={inner} className="flow-root">{children}</div>
    </motion.div>
  )
}
