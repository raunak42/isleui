'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check } from 'lucide-react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Morph } from './ui/morph'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type SetupStep = {
  id: string
  title: string
  /** One line on why it matters, shown when the step is open. */
  hint: string
  /** What the button says, such as “Use weekdays, 9 to 5”. */
  action: string
  /** What the button says while it works. */
  busy?: string
  minutes?: number
  /** Already done, and when or how, such as “When you signed up”. `true` if there’s nothing to say. */
  done?: string | boolean
  /**
   * Does the step. Resolve when it’s done, or return why it couldn’t be.
   * For a step that finishes somewhere else (see `waiting`), this is the helper, such as sending the email again,
   * and what it returns is shown as a plain note.
   */
  run?: () => Promise<string | void>
  /** The step finishes somewhere else, such as a link in an email. Says what it’s waiting for; it ticks itself when `done` arrives. */
  waiting?: string
}
type Props = {
  /** What’s being set up, such as “Lumen Studio”. */
  name: string
  steps: SetupStep[]
  /** What it says when everything is done. */
  doneLine: string
  onHide?: () => void
}
type Flight = { i: number; from: { x: number; y: number }; to: { x: number; y: number; turn: number } }

/* Petals in the colors of a garden, never coral: coral is for what’s waiting on you. */
const tints = ['355', '90', '165', '205', '250']
const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
const FLOWER = 100

/**
 * A setup list that already knows what you’ve done, here and elsewhere. Each step you finish lifts off the list as a
 * petal and opens on the flower above it; the last one turns the whole flower once, and that’s all the fuss it makes.
 */
export function StartChecklist({ name, steps, doneLine, onHide }: Props) {
  const title = `Setting up ${name}`
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()
  const [mine, setMine] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, { text: string; bad: boolean }>>({})
  const given = (s: SetupStep) => !!s.done || !!mine[s.id]
  const firstOpen = steps.find((s) => !given(s))?.id ?? null
  const [open, setOpen] = useState<string | null>(firstOpen)
  /* Petals open only once the one in flight has landed, so this trails `done` by a moment. */
  const [bloomed, setBloomed] = useState<boolean[]>(() => steps.map((s) => still && given(s)))
  const [flights, setFlights] = useState<Flight[]>([])
  const [hidden, setHidden] = useState(false)
  const root = useRef<HTMLElement>(null)
  const flower = useRef<HTMLDivElement>(null)
  const marks = useRef(new Map<string, HTMLElement>())
  const heads = useRef(new Map<string, HTMLButtonElement>())
  const seen = useRef(new Set(steps.filter(given).map((s) => s.id)))
  const alive = useRef(true)
  /* Only celebrate what was finished while you watched, not a list that was already done when you arrived. */
  const cheer = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { alive.current = true; return () => { alive.current = false; clearTimeout(timer.current) } }, [])

  /* What was done before you got here opens first, one petal after another, so you see it was counted. */
  useEffect(() => {
    if (still) { setBloomed((b) => b.map((x, i) => x || given(steps[i]))); return }
    const ts = steps.map((s, i) => [s, i] as const).filter(([s]) => given(s) && seen.current.has(s.id)).map(([, i], k) => setTimeout(() => setBloomed((b) => b.map((x, j) => x || j === i)), 380 + k * 160))
    return () => ts.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const left = steps.filter((s) => !given(s))
  const minutes = left.reduce((n, s) => n + (s.minutes ?? 0), 0)
  const whole = left.length === 0
  const allOpen = bloomed.every(Boolean)

  /* Something finished: here, or somewhere else while this was open. Either way it gets its petal. */
  useLayoutEffect(() => {
    const fresh = steps.map((s, i) => [s, i] as const).filter(([s]) => given(s) && !seen.current.has(s.id))
    if (!fresh.length) return
    fresh.forEach(([s]) => seen.current.add(s.id))
    cheer.current = true
    const o = root.current?.getBoundingClientRect(), f = flower.current?.getBoundingClientRect()
    const away: Flight[] = []
    for (const [s, i] of fresh) {
      const m = marks.current.get(s.id)?.getBoundingClientRect()
      if (still || hidden || !o || !f || !m) { setBloomed((b) => b.map((x, j) => x || j === i)); continue }
      const turn = (i * 360) / steps.length, r = (29 / 120) * FLOWER, rad = (turn * Math.PI) / 180
      away.push({
        i,
        from: { x: m.left + m.width / 2 - o.left, y: m.top + m.height / 2 - o.top },
        to: { x: f.left + f.width / 2 + Math.sin(rad) * r - o.left, y: f.top + f.height / 2 - Math.cos(rad) * r - o.top, turn },
      })
    }
    if (away.length) setFlights((all) => [...all.filter((a) => !away.some((b) => b.i === a.i)), ...away])
    const next = steps.find((s) => !given(s))
    const named = fresh.map(([s]) => s.title).join(', ')
    say(next ? `${named} done. ${words[left.length] ?? left.length} to go.` : `${named} done. Setup finished.`)
    /* Let the petal land before the next step opens under it. */
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (!alive.current) return
      const was = root.current?.contains(document.activeElement) && document.activeElement !== document.body
      setOpen((o) => (o && !fresh.some(([s]) => s.id === o) ? o : next?.id ?? null))
      if (was && next) heads.current.get(next.id)?.focus({ preventScroll: true })
    }, still ? 0 : 520)
  })

  const go = async (s: SetupStep) => {
    if (busy || !s.run) return
    setBusy(s.id)
    setNotes((n) => { const { [s.id]: _, ...rest } = n; return rest })
    const why = await s.run().catch(() => 'That didn’t work. Try again')
    if (!alive.current) return
    setBusy(null)
    if (s.waiting) { if (why) { setNotes((n) => ({ ...n, [s.id]: { text: why, bad: false } })); say(why) } return }
    if (why) { setNotes((n) => ({ ...n, [s.id]: { text: why, bad: true } })); say(why); return }
    setMine((m) => ({ ...m, [s.id]: 'Just now' }))
  }
  const doneLabel = (s: SetupStep) => mine[s.id] ?? (typeof s.done === 'string' ? s.done : 'Done')

  const headline = whole ? 'You’re set up' : `${words[left.length] ?? left.length} ${left.length === 1 ? 'step' : 'steps'} to go`
  const sub = whole ? doneLine : minutes ? `About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left. It all saves as you go.` : 'It all saves as you go.'

  return (
    <Kit>
      <section
        ref={root}
        aria-label={title}
        className={cn(
          'relative w-full max-w-[440px] rounded-2xl bg-surface shadow-2',
          '[--p0b:oklch(0.83_0.09_355)] [--p0t:oklch(0.96_0.03_355)] [--p0i:oklch(0.42_0.1_355)]',
          '[--p1b:oklch(0.87_0.12_88)] [--p1t:oklch(0.975_0.05_95)] [--p1i:oklch(0.45_0.09_80)]',
          '[--p2b:oklch(0.83_0.1_165)] [--p2t:oklch(0.96_0.035_165)] [--p2i:oklch(0.42_0.09_165)]',
          '[--p3b:oklch(0.82_0.095_210)] [--p3t:oklch(0.96_0.035_200)] [--p3i:oklch(0.42_0.08_215)]',
          '[--p4b:oklch(0.82_0.08_255)] [--p4t:oklch(0.96_0.025_245)] [--p4i:oklch(0.42_0.09_255)]',
          '[--bud:oklch(0.99_0.006_95)] [--bud-2:oklch(0.93_0.018_150)] [--heart:oklch(0.88_0.13_88)] [--heart-2:oklch(0.72_0.14_70)] [--pad:oklch(0.8_0.07_150)] [--pad-2:oklch(0.68_0.08_160)] [--pond:oklch(0.955_0.03_200)]',
          'dark:[--p0b:oklch(0.6_0.11_355)] dark:[--p0t:oklch(0.85_0.06_355)] dark:[--p0i:oklch(0.2_0.05_355)]',
          'dark:[--p1b:oklch(0.68_0.12_85)] dark:[--p1t:oklch(0.9_0.07_95)] dark:[--p1i:oklch(0.22_0.05_80)]',
          'dark:[--p2b:oklch(0.6_0.1_165)] dark:[--p2t:oklch(0.86_0.06_165)] dark:[--p2i:oklch(0.2_0.05_165)]',
          'dark:[--p3b:oklch(0.6_0.09_215)] dark:[--p3t:oklch(0.86_0.055_200)] dark:[--p3i:oklch(0.2_0.05_215)]',
          'dark:[--p4b:oklch(0.6_0.09_255)] dark:[--p4t:oklch(0.86_0.045_245)] dark:[--p4i:oklch(0.2_0.05_255)]',
          'dark:[--bud:oklch(0.9_0.012_95)] dark:[--bud-2:oklch(0.7_0.03_150)] dark:[--heart:oklch(0.84_0.12_88)] dark:[--heart-2:oklch(0.6_0.12_70)] dark:[--pad:oklch(0.42_0.06_155)] dark:[--pad-2:oklch(0.32_0.05_165)] dark:[--pond:oklch(0.27_0.035_205)]',
        )}
      >
        <Morph id={hidden ? 'small' : 'big'} block time={0.36} className="rounded-2xl">
          {hidden ? (
            <div className="flex items-center gap-3 py-3 pr-3 pl-4">
              <Flower n={steps.length} open={bloomed} whole still={still} size={36} quiet />
              <p className="min-w-0 flex-1 truncate font-medium">{name} is set up</p>
              <Button size="sm" variant="ghost" onClick={() => setHidden(false)}>Show steps</Button>
            </div>
          ) : (
            <div>
              <header className="relative flex items-center gap-5 overflow-hidden rounded-t-2xl px-6 pt-6 pb-5 max-sm:gap-4 max-sm:px-5">
                {/* The flower sits on a little pond. */}
                <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_150%_at_14%_40%,var(--pond),transparent_62%)]" />
                <div ref={flower} className="relative shrink-0"><Flower n={steps.length} open={bloomed} whole={whole && allOpen} still={still} size={FLOWER} cheer={cheer.current} /></div>
                <div className="relative min-w-0">
                  <p className="truncate text-[13px] text-ink-3">{title}</p>
                  <h3 className="mt-0.5 text-[24px] leading-[30px] font-semibold tracking-[-0.02em] max-sm:text-[21px] max-sm:leading-7">
                    <Swap id={headline}>{headline}</Swap>
                  </h3>
                  {/* Room for two lines, so the card doesn’t change height when the words do. */}
                  <p className="mt-1 min-h-10 text-[13.5px] text-balance text-ink-2"><Swap id={sub}>{sub}</Swap></p>
                </div>
              </header>
              <ol className="px-3 pb-3">
                {steps.map((s, i) => {
                  const done = given(s), here = open === s.id, next = !done && s.id === left[0]?.id, note = notes[s.id]
                  return (
                    <li key={s.id} className={cn('rounded-xl transition-colors duration-200', here && 'bg-sunken')}>
                      <h4>
                        <button
                          ref={(el) => { if (el) heads.current.set(s.id, el) }}
                          type="button"
                          aria-expanded={here}
                          aria-controls={`${id}-${s.id}`}
                          onClick={() => setOpen(here ? null : s.id)}
                          className={cn('press flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left [--press-to:0.985]', !here && 'hover:bg-hover')}
                        >
                          <Mark ref={(el) => { if (el) marks.current.set(s.id, el) }} i={i} done={done} next={next} still={still} />
                          <span className={cn('min-w-0 flex-1 font-medium transition-colors duration-200', done ? 'text-ink-2' : 'text-ink')}>
                            {s.title}
                            {done && <span className="sr-only">, done</span>}
                          </span>
                          <span className="nums shrink-0 text-[13px] text-ink-3">
                            <Swap id={done ? 'done' : 'todo'} align="end">{done ? doneLabel(s) : s.minutes ? `${s.minutes} min` : ''}</Swap>
                          </span>
                        </button>
                      </h4>
                      <AnimatePresence initial={false}>
                        {here && (
                          <Fold key="open" bleed>
                            <div id={`${id}-${s.id}`} className="pr-3 pb-4 pl-[46px]">
                              <p className="text-[13.5px] text-pretty text-ink-2">{s.hint}</p>
                              {done ? (
                                <p className="mt-2 text-[13px] text-ink-3">{doneLabel(s) === 'Just now' ? 'Done just now.' : `Done. ${doneLabel(s)}.`}</p>
                              ) : (
                                <>
                                  {s.waiting && (
                                    <p className="mt-2.5 flex items-start gap-2 text-[13px] text-ink-2">
                                      <span aria-hidden className="relative mt-[7px] grid size-1.5 shrink-0">
                                        {!still && <span className="absolute inset-0 animate-ping rounded-full bg-live opacity-60 [animation-duration:1.8s]" />}
                                        <span className="rounded-full bg-live-line" />
                                      </span>
                                      <span className="text-pretty">{s.waiting}</span>
                                    </p>
                                  )}
                                  {s.run && (
                                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                                      <Button
                                        variant={s.waiting ? 'soft' : 'solid'}
                                        aria-disabled={!!busy || undefined}
                                        onClick={() => void go(s)}
                                        className="h-9 rounded-[10px] px-3.5"
                                      >
                                        <Swap id={busy === s.id ? 'busy' : 'go'} align="center">{busy === s.id ? s.busy ?? 'Working' : s.action}</Swap>
                                      </Button>
                                      <AnimatePresence initial={false}>
                                        {note && (
                                          <motion.p key={note.text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={cn('text-[13px]', note.bad ? 'text-bad' : 'text-ink-3')}>{note.text}</motion.p>
                                        )}
                                      </AnimatePresence>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </Fold>
                        )}
                      </AnimatePresence>
                    </li>
                  )
                })}
              </ol>
              <AnimatePresence initial={false}>
                {whole && allOpen && (
                  <Fold key="hide" bleed>
                    <div className="flex items-center justify-between gap-3 border-t border-line py-3 pr-3 pl-6 max-sm:pl-5">
                      <p className="text-[13px] text-ink-3">You can find these again in Settings.</p>
                      <Button size="sm" variant="ghost" onClick={() => { setHidden(true); onHide?.(); say('Setup list hidden') }}>Hide list</Button>
                    </div>
                  </Fold>
                )}
              </AnimatePresence>
            </div>
          )}
        </Morph>
        {flights.map((f) => (
          <Petal key={f.i} flight={f} onLand={() => { setBloomed((b) => b.map((x, j) => x || j === f.i)); setFlights((all) => all.filter((a) => a !== f)) }} />
        ))}
        {region}
      </section>
    </Kit>
  )
}

/** The circle beside a step. Done, it takes its petal’s color, so you can see which petal is whose. */
function Mark({ i, done, next, still, ref }: { i: number; done: boolean; next: boolean; still: boolean; ref: (el: HTMLSpanElement | null) => void }) {
  const t = i % tints.length
  return (
    <span ref={ref} aria-hidden className="relative grid size-[22px] shrink-0 place-items-center">
      <span className={cn('absolute inset-0 rounded-full transition-shadow duration-200', next ? 'shadow-[inset_0_0_0_1.5px_var(--live-line)]' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]')} />
      <motion.span
        className="absolute inset-0 grid place-items-center rounded-full"
        style={{ background: `linear-gradient(155deg, var(--p${t}t), var(--p${t}b))`, color: `var(--p${t}i)` }}
        initial={false}
        animate={done ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }}
        transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.32, bounce: 0.3 }}
      >
        <Check className="size-3" strokeWidth={3.25} />
      </motion.span>
    </span>
  )
}

/* One petal, pointing up, with its base just off the middle. */
const PETAL = 'M0 -5 C -15 -13 -21 -36 0 -53 C 21 -36 15 -13 0 -5 Z'
const INNER = 'M0 -3 C -9 -9 -13 -24 0 -35 C 13 -24 9 -9 0 -3 Z'

/** On its way from the list to the flower: lifts, turns to face outwards, and lands where it will open. */
function Petal({ flight: { i, from, to }, onLand }: { flight: Flight; onLand: () => void }) {
  const el = useRef<HTMLSpanElement>(null)
  const done = useRef(onLand)
  useLayoutEffect(() => { done.current = onLand })
  useLayoutEffect(() => {
    const me = el.current!
    const lift = Math.min(from.y, to.y) - 36, bendX = from.x + (to.x - from.x) * 0.3
    const spot = (k: number) => { const j = 1 - k; return [j * j * from.x + 2 * j * k * bendX + k * k * to.x, j * j * from.y + 2 * j * k * lift + k * k * to.y] }
    /* A petal sways as it rises. */
    const draw = (k: number) => {
      const [x, y] = spot(k)
      const sway = Math.sin(k * Math.PI * 2) * 14 * (1 - k)
      me.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${to.turn * k + sway}deg) scale(${0.42 + 0.58 * k + 0.12 * Math.sin(k * Math.PI)})`
      me.style.opacity = String(k > 0.88 ? 1 - (k - 0.88) / 0.12 : 1)
    }
    draw(0)
    let landed = false
    const run = animate(0, 1, { duration: 0.78, ease: [0.45, 0, 0.2, 1], onUpdate: (k) => { draw(k); if (!landed && k > 0.72) { landed = true; done.current() } } })
    return () => run.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const t = i % tints.length, gid = `${useId().replace(/:/g, '')}-fly`
  return (
    <span ref={el} aria-hidden className="pointer-events-none absolute top-0 left-0 z-30 block will-change-transform">
      <svg viewBox="-22 -56 44 54" style={{ width: (FLOWER * 44) / 120, height: (FLOWER * 54) / 120 }} className="block drop-shadow-[0_6px_8px_oklch(0.3_0.03_250/0.22)]">
        <defs><linearGradient id={gid} x1="0" y1="1" x2="0" y2="0"><stop offset="0" style={{ stopColor: `var(--p${t}b)` }} /><stop offset="1" style={{ stopColor: `var(--p${t}t)` }} /></linearGradient></defs>
        <path d={PETAL} fill={`url(#${gid})`} />
      </svg>
    </span>
  )
}

/**
 * The flower. Each step is a closed bud until it’s done, then it opens with a little spring. When the last one opens,
 * the flower turns once, two soft rings go out like a drop on water, and a few loose petals drift away.
 */
function Flower({ n, open, whole, still, size, quiet, cheer }: { n: number; open: boolean[]; whole: boolean; still: boolean; size: number; quiet?: boolean; cheer?: boolean }) {
  const uid = useId().replace(/:/g, '')
  const count = open.filter(Boolean).length
  const squeeze = Math.min(1, 5.2 / n)
  const [party, setParty] = useState(false)
  const was = useRef(whole)
  useEffect(() => {
    if (whole && !was.current && !still && cheer) { setParty(true); const t = setTimeout(() => setParty(false), 2600); was.current = whole; return () => clearTimeout(t) }
    was.current = whole
  }, [whole, still, cheer])
  const spring = still ? { duration: 0 } : { type: 'spring' as const, visualDuration: 0.62, bounce: 0.28 }
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* A soft light behind it once it’s whole. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -inset-[18%] rounded-full bg-[radial-gradient(closest-side,var(--p1t),transparent)] blur-[6px] dark:opacity-40"
        initial={false}
        animate={{ opacity: whole ? 1 : 0, scale: whole ? 1 : 0.7 }}
        transition={still ? { duration: 0 } : { duration: 1.2, ease }}
      />
      <AnimatePresence>
        {party && [0, 1].map((k) => (
          <motion.span
            key={k}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_3px_var(--p3t),0_0_12px_2px_var(--p3t),inset_0_0_16px_var(--p3t)] dark:opacity-60"
            initial={{ scale: 0.55, opacity: 0.8 }}
            animate={{ scale: 2.1, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.7, delay: 0.15 + k * 0.38, ease: [0.2, 0.6, 0.3, 1] }}
          />
        ))}
        {party && [0, 1, 2, 3].map((k) => {
          const t = (k * 2 + 1) % n % tints.length, dx = [-1, 1, 1.4, -0.6][k] * size * 0.55, dy = [0.5, 0.25, 0.75, 0.95][k] * size * 0.6
          return (
            <motion.svg
              key={`p${k}`}
              aria-hidden
              viewBox="-22 -56 44 54"
              className="pointer-events-none absolute top-1/2 left-1/2 h-[14px] w-[11px]"
              initial={{ x: '-50%', y: '-50%', rotate: k * 90, opacity: 0, scale: 0.6 }}
              animate={{ x: [`-50%`, `calc(-50% + ${dx * 0.6}px)`, `calc(-50% + ${dx}px)`], y: ['-50%', `calc(-50% + ${dy * 0.3 - size * 0.25}px)`, `calc(-50% + ${dy}px)`], rotate: k * 90 + (k % 2 ? 160 : -160), opacity: [0, 1, 0], scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, delay: 0.3 + k * 0.12, ease: [0.3, 0.5, 0.4, 1] }}
            >
              <path d={PETAL} style={{ fill: `var(--p${t}b)` }} />
            </motion.svg>
          )
        })}
      </AnimatePresence>
      {!quiet && (
        <svg aria-hidden viewBox="-60 -60 120 120" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <radialGradient id={`${uid}-pad`} cx="0.4" cy="0.35" r="0.75">
              <stop offset="0" style={{ stopColor: 'var(--pad)' }} />
              <stop offset="1" style={{ stopColor: 'var(--pad-2)' }} />
            </radialGradient>
          </defs>
          <ellipse cx="9" cy="14" rx="50" ry="44" fill="black" opacity="0.06" filter="blur(4px)" />
          <path d="M10 14 L 46.8 -13 A 48 42 0 1 1 35.4 -21.6 Z" fill={`url(#${uid}-pad)`} />
          <path d="M10 14 L -28 30 M10 14 L 40 30 M10 14 L 8 52 M10 14 L -36 -6" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}
      <motion.svg
        viewBox="-60 -60 120 120"
        role="img"
        aria-label={`${count} of ${n} steps done`}
        className="relative block size-full overflow-visible"
        initial={false}
        animate={{ rotate: whole ? 36 : 0 }}
        transition={still ? { duration: 0 } : { duration: 2.4, ease: [0.3, 0.1, 0.2, 1] }}
      >
        <defs>
          {tints.map((_, t) => (
            <linearGradient key={t} id={`${uid}-g${t}`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" style={{ stopColor: `var(--p${t}b)` }} />
              <stop offset="1" style={{ stopColor: `var(--p${t}t)` }} />
            </linearGradient>
          ))}
          <linearGradient id={`${uid}-bud`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" style={{ stopColor: 'var(--bud-2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--bud)' }} />
          </linearGradient>
          <radialGradient id={`${uid}-heart`} cx="0.4" cy="0.35" r="0.7">
            <stop offset="0" style={{ stopColor: 'var(--heart)' }} />
            <stop offset="1" style={{ stopColor: 'var(--heart-2)' }} />
          </radialGradient>
          <filter id={`${uid}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.6" floodColor="oklch(0.3 0.03 250)" floodOpacity="0.16" /></filter>
        </defs>
        <g filter={`url(#${uid}-soft)`}>
          {open.map((on, i) => {
            const t = i % tints.length
            return (
              <g key={i} transform={`rotate(${(i * 360) / n})`}>
                <motion.g
                  style={{ originX: 0.5, originY: 1, transformBox: 'fill-box' }}
                  initial={false}
                  animate={on ? { scaleX: squeeze, scaleY: 1, rotate: 0 } : { scaleX: squeeze * 0.62, scaleY: 0.6, rotate: -9 }}
                  transition={spring}
                >
                  <path d={PETAL} fill={`url(#${uid}-bud)`} />
                  <motion.path d={PETAL} fill={`url(#${uid}-g${t})`} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={still ? { duration: 0 } : { duration: 0.45, ease }} />
                  {/* A little light along the middle of the petal. */}
                  <motion.path d="M0 -14 C -3 -24 -3 -36 0 -46" fill="none" stroke="white" strokeOpacity={0.45} strokeWidth={3} strokeLinecap="round" initial={false} animate={{ opacity: on ? 0.7 : 0 }} transition={still ? { duration: 0 } : { duration: 0.6, ease }} />
                </motion.g>
              </g>
            )
          })}
        </g>
        {/* An inner ring that fills out as the outer one opens. */}
        <motion.g initial={false} animate={{ scale: 0.72 + 0.28 * (count / n), rotate: whole ? 0 : -6 }} transition={spring}>
          {open.map((_, i) => (
            <path key={i} d={INNER} transform={`rotate(${((i + 0.5) * 360) / n}) scale(${squeeze} 1)`} fill={`url(#${uid}-bud)`} opacity={0.96} />
          ))}
        </motion.g>
        <motion.g initial={false} animate={{ scale: count ? 1 : 0.8 }} transition={spring}>
          <circle r="10" fill={`url(#${uid}-heart)`} />
          {Array.from({ length: 7 }, (_, k) => { const a = (k / 7) * Math.PI * 2; return <circle key={k} cx={Math.cos(a) * 5.2} cy={Math.sin(a) * 5.2} r="1.15" style={{ fill: 'var(--heart-2)' }} opacity={0.75} /> })}
        </motion.g>
      </motion.svg>
    </div>
  )
}
