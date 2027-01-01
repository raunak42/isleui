'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Download, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from 'motion/react'
import { useEffect, useId, useRef, useState, type ComponentType } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Morph } from './ui/morph'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { parts, show } from './lib/dates'
import { plural } from './lib/format'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Loss = {
  id: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  text: string
  detail?: string
  /** It comes with the copy, so downloading one keeps it. */
  copy?: boolean
}
type Props = {
  /** What they type to confirm. */
  name: string
  /** What’s being deleted, as it reads in a button. */
  noun?: string
  losses: Loss[]
  /** Today, as a day number from `@/lib/dates`. */
  today: number
  graceDays?: number
  /** It's closed already, so open on the countdown. `graceDays` is then how many are left. */
  closed?: boolean
  /** Makes the copy, telling you how far along it is from 0 to 1. Return the file, or why it failed. */
  makeCopy: (progress: (p: number) => void) => Promise<{ file: string; size: string } | string>
  /** Return why it couldn’t, or nothing. */
  onDelete: () => Promise<string | void>
  onRestore: () => Promise<string | void>
  onDeleteNow?: () => Promise<string | void>
}
type Stage = 'open' | 'closing' | 'gone'

/**
 * Deleting a whole workspace, done the honest way: it lists what goes, offers a copy first and marks what the copy keeps,
 * asks you to trace the name over itself, then gives you a month to change your mind.
 */
export function SettingsDanger({ name, noun = 'workspace', losses, today, graceDays = 30, closed = false, makeCopy, onDelete, onRestore, onDeleteNow }: Props) {
  const [stage, setStage] = useState<Stage>(closed ? 'closing' : 'open')
  const [copy, setCopy] = useState<{ file: string; size: string } | null>(null)
  const [copying, setCopying] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [sure, setSure] = useState(false)
  const [back, setBack] = useState(false)
  const [sheets, setSheets] = useState<{ key: string; icon: Loss['icon']; x: number; y: number; dx: number; dy: number; i: number }[]>([])
  const root = useRef<HTMLElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const head = useRef<HTMLHeadingElement>(null)
  const progress = useMotionValue(0)
  const fill = useTransform(progress, (p) => `inset(0 ${(1 - p) * 100}% 0 0)`)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  const match = typed.trim().toLowerCase() === name.toLowerCase()
  const until = today + graceDays
  const kept = losses.filter((l) => l.copy).length
  useEffect(() => { if (stage !== 'open' || back) head.current?.focus({ preventScroll: true }) }, [stage, back])
  useEffect(() => { if (!back) return; const t = setTimeout(() => setBack(false), 4000); return () => clearTimeout(t) }, [back])

  const take = async () => {
    if (copying) return
    setCopying(true); setWhy(''); progress.jump(0)
    say('Making your copy')
    /* A paper copy of each thing that can come with you peels off its row and flies into the button. The rows stay: it's a copy. */
    const box = root.current?.getBoundingClientRect(), to = button.current?.getBoundingClientRect()
    if (!still && box && to) setSheets(losses.filter((l) => l.copy).flatMap((l, i) => {
      const r = root.current!.querySelector(`[data-loss="${l.id}"]`)?.getBoundingClientRect()
      return r ? [{ key: `${l.id}-${Date.now()}`, icon: l.icon, i, x: r.left - box.left, y: r.top - box.top, dx: to.left + 18 - r.left, dy: to.top + to.height / 2 - 16 - r.top }] : []
    }))
    const got = await makeCopy((p) => animate(progress, p, { duration: still ? 0 : 0.3, ease })).catch(() => 'The copy didn’t finish. Nothing was deleted. Try again.')
    setCopying(false)
    if (typeof got === 'string') { setWhy(got); say(got); return }
    animate(progress, 1, { duration: still ? 0 : 0.2 })
    setCopy(got)
    say(`${got.file} is ready. ${plural(kept, 'thing')} in the list are now in your copy`)
  }
  const remove = async () => {
    if (!match) { field.current?.focus(); setWhy(`Type ${name} first.`); return }
    if (busy) return
    setBusy(true); setWhy('')
    const no = await onDelete().catch(() => 'We couldn’t reach the server. Nothing has changed.')
    setBusy(false)
    if (no) { setWhy(no); say(no); return }
    setStage('closing'); setTyped('')
    say(`${name} is closed. It will be deleted on ${show(until)}. You can undo this until then`)
  }
  const restore = async () => {
    if (busy) return
    setBusy(true)
    const no = await onRestore().catch(() => 'We couldn’t reach the server. Try again.')
    setBusy(false)
    if (no) { setWhy(no); say(no); return }
    setStage('open'); setSure(false); setWhy(''); setBack(true)
    say(`${name} is back, with everything in it`)
  }
  const now = async () => {
    if (busy || !onDeleteNow) return
    setBusy(true)
    const no = await onDeleteNow().catch(() => 'We couldn’t reach the server. Nothing has changed.')
    setBusy(false)
    if (no) { setWhy(no); say(no); return }
    setStage('gone'); say(`${name} is deleted`)
  }

  return (
    <Kit>
      <section ref={root} aria-label={`Delete ${name}`} className="relative w-full max-w-[560px] rounded-2xl bg-surface text-[14px] shadow-1">
        <Morph id={stage} block time={0.34} className="rounded-2xl">
          {stage === 'open' ? (
            <div>
              <header className="px-5 pt-5 pb-4 max-sm:px-4 max-sm:pt-4">
                <div className="flex items-center gap-3.5">
                  <Tile name={name} />
                  <div className="min-w-0">
                    <h3 ref={head} tabIndex={-1} className="text-[19px] leading-7 font-semibold tracking-[-0.015em] text-pretty outline-none max-sm:text-[17px] max-sm:leading-6">Delete {name}</h3>
                    <p className="text-[13px] text-pretty text-ink-2">Everything in it goes, after {graceDays} days to change your mind.</p>
                  </div>
                </div>
                <AnimatePresence initial={false}>
                  {back && <Fold key="back"><p role="status" className="flex items-center gap-1.5 pt-2 text-[13px] text-ok"><Check className="size-3.5" strokeWidth={3} aria-hidden />{name} is back, with everything in it.</p></Fold>}
                </AnimatePresence>
              </header>

              <div className="border-t border-line px-5 pt-3 pb-2 max-sm:px-4">
                <h4 className="text-[12px] font-medium text-ink-3">What goes</h4>
                <ul className="mt-1">
                  {losses.map((l, i) => {
                    const Icon = l.icon, safe = !!copy && l.copy
                    return (
                      <li key={l.id} className="flex items-start gap-3 py-2">
                        <span aria-hidden data-loss={l.id} className={cn('mt-px grid size-8 shrink-0 place-items-center rounded-[9px] transition-colors duration-300', safe ? 'bg-ok-soft text-ok' : 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]')}>
                          <Icon className="size-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0 flex-1 pt-1.5">
                          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 leading-5">
                            <span className="text-pretty">{l.text}</span>
                            {l.copy && (
                              <span className="text-[12.5px] whitespace-nowrap">
                                <Swap id={safe ? 'y' : 'n'}>
                                  {safe ? <motion.span initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: still ? 0 : i * 0.07 }} className="flex items-center gap-1 text-ok"><Check className="size-3" strokeWidth={3} aria-hidden />In your copy</motion.span> : <span className="text-ink-3">Can come with you</span>}
                                </Swap>
                              </span>
                            )}
                          </p>
                          {l.detail && <p className="mt-0.5 text-[13px] text-pretty text-ink-2">{l.detail}</p>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div className="flex items-center gap-3 border-t border-line px-5 py-3.5 max-sm:flex-col max-sm:items-stretch max-sm:px-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{copy ? 'Your copy is ready' : 'Take a copy first'}</p>
                  <p className="text-[13px] text-pretty text-ink-2">
                    <Swap id={copy ? 'y' : copying ? 'c' : 'n'}>
                      <span>{copy ? <><span className="break-all">{copy.file}</span>, <span className="nums">{copy.size}</span></> : copying ? 'Gathering everything into one file.' : `${kept} of the ${losses.length} above can come with you, in one file.`}</span>
                    </Swap>
                  </p>
                </div>
                {/* The button fills as the copy is made, so the wait is right where you pressed. */}
                <button
                  ref={button}
                  type="button"
                  onClick={take}
                  aria-disabled={copying || undefined}
                  className={cn('press relative h-8 shrink-0 overflow-hidden rounded-lg px-3 text-[13px] font-medium whitespace-nowrap', copying ? 'cursor-progress bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]' : 'bg-raised text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]')}
                >
                  <Label copying={copying} done={!!copy} />
                  {copying && <motion.span aria-hidden className="absolute inset-0 grid place-items-center bg-ink text-surface" style={{ clipPath: fill }}><Label copying done={false} /></motion.span>}
                </button>
              </div>

              <div className="rounded-b-2xl border-t border-line bg-sunken px-5 pt-4 pb-5 max-sm:px-4">
                <label htmlFor={`${id}-name`} className="block text-[13px] text-ink-2">Type <b className="font-semibold text-ink">{name}</b> to confirm</label>
                <Trace id={`${id}-name`} field={field} name={name} value={typed} onChange={(v) => { setTyped(v); setWhy('') }} onEnter={remove} described={`${id}-help`} />
                <div className="mt-3 flex items-center justify-between gap-3 max-sm:flex-col max-sm:items-stretch">
                  <p id={`${id}-help`} className={cn('min-w-0 text-[13px] text-pretty', why ? 'text-bad' : 'text-ink-2')} role={why ? 'alert' : undefined}>
                    {why || (copy ? `Closes now, deleted for good on ${show(until)}.` : `You haven’t taken a copy. After ${show(until)} nobody can get it back.`)}
                  </p>
                  <Button
                    variant="solid"
                    aria-disabled={!match || busy || undefined}
                    onClick={remove}
                    className={cn('shrink-0 bg-bad text-surface hover:bg-bad/90', !match && 'opacity-45 hover:bg-bad')}
                  >
                    <Swap id={busy ? 'b' : 'd'} align="center">{busy ? 'Closing' : `Delete ${noun}`}</Swap>
                  </Button>
                </div>
              </div>
            </div>
          ) : stage === 'closing' ? (
            <div className="p-5 max-sm:p-4">
              <div className="flex items-center gap-3.5">
                <Tile name={name} closed />
                <div className="min-w-0">
                  <h3 ref={head} tabIndex={-1} className="text-[19px] leading-7 font-semibold tracking-[-0.015em] text-pretty outline-none max-sm:text-[17px] max-sm:leading-6">{name} is closed</h3>
                  <p className="text-[13px] text-pretty text-ink-2">Nobody can get in, and nothing is charged.</p>
                </div>
              </div>
              <p className="mt-3 text-[13px] text-pretty text-ink-2">On {show(until, { weekday: true })} it’s deleted for good. Until then, it can all come back, just as it was.</p>
              <Days today={today} count={graceDays} />
              <AnimatePresence initial={false}>
                {why && <Fold key="why"><p role="alert" className="pt-3 text-[13px] text-bad">{why}</p></Fold>}
                {sure && (
                  <Fold key="sure" bleed>
                    <div className="mt-4 flex items-end gap-3 rounded-xl bg-bad-soft p-3 pl-3.5 max-sm:flex-col max-sm:items-stretch">
                      <p className="min-w-0 flex-1 text-[13px] leading-[19px] text-pretty text-bad">Delete it all now, without waiting? This one can’t be undone, by you or by us.</p>
                      <div className="flex shrink-0 justify-end gap-1.5">
                        <Button size="sm" variant="ghost" onClick={() => setSure(false)}>Cancel</Button>
                        <Button size="sm" className="bg-bad text-surface shadow-none hover:bg-bad/90" onClick={now} autoFocus>Delete now</Button>
                      </div>
                    </div>
                  </Fold>
                )}
              </AnimatePresence>
              <div className="mt-5 flex items-center justify-between gap-3">
                <Button variant="solid" onClick={restore}><RotateCcw className="size-3.5" strokeWidth={2.25} aria-hidden /><Swap id={busy && !sure ? 'b' : 'r'} align="center">{busy && !sure ? 'Bringing it back' : `Keep the ${noun}`}</Swap></Button>
                {onDeleteNow && !sure && <Button size="sm" variant="ghost" className="-mr-2 text-ink-3 hover:text-bad" onClick={() => setSure(true)}>Delete now instead</Button>}
              </div>
            </div>
          ) : (
            <div className="p-5 max-sm:p-4">
              <h3 ref={head} tabIndex={-1} className="text-[19px] leading-7 font-semibold tracking-[-0.015em] outline-none max-sm:text-[17px] max-sm:leading-6">{name} is deleted</h3>
              <p className="mt-0.5 text-[13px] text-pretty text-ink-2">Everything in it is gone.{copy ? ` Your copy, ${copy.file}, is yours to keep.` : ''}</p>
            </div>
          )}
        </Morph>
        <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-visible">
          {sheets.map((sh) => {
            const Icon = sh.icon
            return (
              <motion.span
                key={sh.key}
                className="absolute grid size-8 place-items-center rounded-[9px] bg-raised text-ink-2 shadow-2"
                style={{ left: sh.x, top: sh.y }}
                initial={{ x: 0, y: 0, opacity: 0, scale: 1, rotate: 0 }}
                animate={{ x: [0, sh.dx * 0.42 + 26, sh.dx], y: [0, Math.min(sh.dy * 0.42, 0) - 34, sh.dy], opacity: [0, 1, 1, 0], scale: [1, 1.12, 0.5], rotate: [0, -7, 5] }}
                transition={{ duration: 0.95, delay: 0.05 + sh.i * 0.13, ease: [0.32, 0.72, 0, 1], opacity: { duration: 0.95, delay: 0.05 + sh.i * 0.13, times: [0, 0.08, 0.82, 1] } }}
                onAnimationComplete={() => setSheets((all) => all.filter((x) => x.key !== sh.key))}
              >
                <Icon className="size-4" strokeWidth={1.75} />
              </motion.span>
            )
          })}
        </div>
        {region}
      </section>
    </Kit>
  )
}

/** The workspace as people know it, a little tile with its initials, so it’s clear which one this is. */
function Tile({ name, closed }: { name: string; closed?: boolean }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')
  return (
    <span aria-hidden className={cn('relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[14px] bg-[linear-gradient(140deg,oklch(0.93_0.05_186),oklch(0.86_0.07_200)_55%,oklch(0.9_0.05_20))] text-[16px] font-semibold tracking-[-0.01em] text-[oklch(0.32_0.06_205)] shadow-[inset_0_1px_0_oklch(1_0_0/0.6),inset_0_0_0_1px_oklch(0_0_0/0.06),0_6px_14px_-8px_oklch(0.35_0.06_205/0.5)] max-sm:size-11 max-sm:rounded-[13px] dark:bg-[linear-gradient(140deg,oklch(0.5_0.07_186),oklch(0.4_0.07_205)_55%,oklch(0.45_0.07_20))] dark:text-[oklch(0.95_0.03_186)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.2),inset_0_0_0_1px_oklch(1_0_0/0.08)]', closed && 'opacity-55 grayscale')}>
      <span className="absolute inset-x-1.5 top-1 h-1/3 rounded-full bg-[linear-gradient(to_bottom,oklch(1_0_0/0.5),transparent)] dark:bg-[linear-gradient(to_bottom,oklch(1_0_0/0.15),transparent)]" />
      <span className="relative">{initials}</span>
    </span>
  )
}

function Label({ copying, done }: { copying: boolean; done: boolean }) {
  return (
    <span className="relative flex items-center justify-center gap-1.5">
      {done && !copying ? <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden /> : <Download className="size-3.5" aria-hidden />}
      {copying ? 'Making copy' : done ? 'Download again' : 'Download a copy'}
    </span>
  )
}

/**
 * The name sits in the box, faint, and what you type inks over it letter by letter.
 * A wrong letter shows where it went wrong, instead of a red box that says only “no”.
 */
function Trace({ id, field, name, value, onChange, onEnter, described }: { id: string; field: React.RefObject<HTMLInputElement | null>; name: string; value: string; onChange: (v: string) => void; onEnter: () => void; described: string }) {
  const at = [...value]
  const wrong = at.findIndex((c, i) => c.toLowerCase() !== name[i]?.toLowerCase())
  const done = wrong < 0 && value.length === name.length
  return (
    <div className={cn('relative mt-1.5 h-11 overflow-hidden rounded-xl bg-surface transition-shadow duration-150', done ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)] focus-within:shadow-[inset_0_0_0_2px_var(--ink)]')}>
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center px-3.5 text-[15px] font-medium whitespace-pre max-sm:text-[16px]">
        {[...name].map((c, i) => {
          const t = at[i], bad = t !== undefined && t.toLowerCase() !== c.toLowerCase()
          /* Past a slip the faint letters no longer line up with anything, so they step aside until it’s fixed. */
          if (t === undefined && wrong >= 0) return null
          return <span key={i} className={cn('transition-colors duration-100', t === undefined ? 'text-ink-3/45' : bad ? 'rounded-[3px] bg-bad-soft text-bad' : 'text-ink')}>{t ?? c}</span>
        })}
        {at.slice(name.length).map((c, i) => <span key={`x${i}`} className="rounded-[3px] bg-bad-soft text-bad">{c}</span>)}
      </div>
      <input
        ref={field}
        id={id}
        value={value}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={described}
        aria-invalid={(wrong >= 0) || undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } if (e.key === 'Escape' && value) { e.preventDefault(); onChange('') } }}
        className="absolute inset-0 w-full bg-transparent px-3.5 text-[15px] font-medium text-transparent caret-ink outline-none selection:bg-live/40 max-sm:text-[16px]"
      />
    </div>
  )
}

/** The grace period as days you can see: today, the ones in between (Mondays a little taller), and the last one. */
function Days({ today, count }: { today: number; count: number }) {
  const still = useStill()
  return (
    <div className="mt-4 rounded-xl bg-sunken p-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
      <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
        <span className="font-medium">Today</span>
        <span className="text-ink-2"><span className="mr-1 text-[30px] leading-none font-semibold tracking-[-0.02em] text-ink">{count}</span> days to change your mind</span>
        <span className="font-medium text-bad">{show(today + count)}</span>
      </div>
      <div aria-hidden className="mt-3 flex h-6 items-center justify-between">
        {Array.from({ length: count + 1 }, (_, i) => (
          <motion.span
            key={i}
            initial={still ? false : { scaleY: 0, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.32, ease, delay: still ? 0 : 0.12 + i * 0.014 }}
            className={cn('w-[3px] rounded-full', i === 0 ? 'h-6 bg-ink' : i === count ? 'h-6 bg-bad' : (parts(today + i).w === 0 ? 'h-4 bg-ink-3/60' : 'h-3 bg-line-2'))}
          />
        ))}
      </div>
    </div>
  )
}
