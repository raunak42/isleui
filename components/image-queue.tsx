'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronDown, RotateCw, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKey } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { borrow, read, type Engine, type Picture, type Style } from './lib/image-gen'
import { ease, exit, fold, move } from './lib/motion'
import { useStill } from './lib/still'

type Size = 'standard' | 'large'
type Count = 1 | 2 | 4
/** A job to start with. `failAt` makes it fail once at that step, so the demo can show a retry. */
export type QueueJob = {
  prompt: string; count?: Count; size?: Size; seed?: number; state?: 'waiting' | 'running' | 'done'; failAt?: number
  /** For a job that's already running: the step it's on, so the first frame shows a picture coming through rather than raw noise. */
  at?: number
}
type Props = {
  /** Credits on the account, before anything in the queue is spent. */
  balance: number
  jobs?: QueueJob[]
  /** What's in the box to begin with. */
  draft?: string
  steps?: number
}
type State = 'waiting' | 'running' | 'done' | 'failed'
type Job = { id: number; prompt: string; count: Count; size: Size; seed: number; state: State; at: number; q: number; fin: number; failAt?: number; failedAt?: number }

const PRICE: Record<Size, number> = { standard: 2, large: 4 }
const PX: Record<Size, number> = { standard: 1024, large: 2048 }
const LEAD = 0.45
const STEP = 0.085
const THUMB = 360
const cost = (j: { count: number; size: Size }) => j.count * PRICE[j.size]
const nth = (n: number) => (n === 1 ? 'Next' : `${n}${n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`)
const styleOf = (p: string): Style => {
  const s = p.toLowerCase()
  return s.includes('watercolo') ? 'watercolor' : s.includes('film') ? 'film' : s.includes('ink') ? 'ink' : s.includes('soft') || s.includes('dream') ? 'dream' : 'natural'
}

/**
 * A queue for image jobs that shows what each one costs before you press, holds those credits while it waits,
 * and gives them back if a job fails or you cancel it. A failed job keeps its prompt and seed, so retrying is one press.
 */
export function ImageQueue({ balance: initial, jobs: seedJobs = [], draft = '', steps = 30 }: Props) {
  const still = useStill()
  const [say, region] = useAnnouncer()
  const root = useRef<HTMLElement>(null)
  const ids = useRef(0)
  const [jobs, setJobs] = useState<Job[]>(() =>
    seedJobs.map((j, i) => ({
      id: ++ids.current, prompt: j.prompt, count: j.count ?? 4, size: j.size ?? 'standard', seed: j.seed ?? 1000 + i * 977,
      state: j.state ?? 'waiting', at: j.state === 'done' ? steps : j.state === 'running' ? j.at ?? Math.round(steps * 0.4) : 0, q: i, fin: j.state === 'done' ? i : 0, failAt: j.failAt,
    })),
  )
  const [balance, setBalance] = useState(initial)
  const [text, setText] = useState(draft)
  const [count, setCount] = useState<Count>(4)
  const [size, setSize] = useState<Size>('standard')
  const [open, setOpen] = useState<number | null>(null)
  const [aim, setAim] = useState(false)
  const [flying, setFlying] = useState<{ key: number; n: number; from: [number, number]; to: [number, number] }[]>([])
  const flyKey = useRef(0)
  const number = useRef<HTMLSpanElement>(null)
  const queued = useRef(seedJobs.length)
  const finished = useRef(seedJobs.length)

  /* ------------------------------------------------------------ pictures */
  const engine = useRef<Engine | null>(null)
  const thumbs = useRef(new Map<number, Picture[]>())
  const bigs = useRef(new Map<number, Picture[]>())
  const cans = useRef(new Map<string, HTMLCanvasElement>())
  const dirty = useRef(new Set<number>())
  const run = useRef<{ id: number; t: number } | null>(null)
  const frame = useRef(0)
  const clock = useRef(0)
  const visible = useRef(false)
  const jobsNow = useRef(jobs)
  jobsNow.current = jobs

  useEffect(() => {
    const [e, back] = borrow()
    engine.current = e
    const io = new IntersectionObserver(([en]) => { visible.current = en.isIntersecting; if (en.isIntersecting) { latest.current.next(); latest.current.want() } }, { threshold: 0.15 })
    io.observe(root.current!)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame.current); frame.current = 0; clock.current = 0
      for (const m of [thumbs.current, bigs.current]) { m.forEach((ps) => ps.forEach((p) => p.free())); m.clear() }
      engine.current = null
      back()
    }
  }, [])

  const paint = (j: Job, px: number) => {
    const e = engine.current
    if (!e) return []
    const { scene, light } = read(j.prompt)
    return Array.from({ length: j.count }, (_, k) => e.paint({ scene, light, seed: j.seed + k * 7919 }, px, px)).filter((p): p is Picture => !!p)
  }
  const drop = (m: Map<number, Picture[]>, id: number) => { m.get(id)?.forEach((p) => p.free()); m.delete(id) }

  const noiseOf = (j: Job, k: number) => {
    if (j.state === 'done') return 0
    const r = run.current
    const at = j.state === 'failed' ? j.failedAt ?? 0 : r && r.id === j.id ? (r.t - LEAD) / STEP : -1
    if (at < 0) return 1
    return Math.pow(1 - clamp((at - k * 0.7) / (steps - 2.1), 0, 1), 1.2)
  }
  const drawJob = (j: Job) => {
    const e = engine.current
    if (!e || j.state === 'waiting') return
    if (!thumbs.current.has(j.id)) thumbs.current.set(j.id, paint(j, THUMB))
    const style = styleOf(j.prompt)
    const r = run.current
    const step = r && r.id === j.id ? Math.max(0, (r.t - LEAD) / STEP) : j.failedAt ?? steps
    for (let k = 0; k < j.count; k++) {
      const noise = noiseOf(j, k)
      for (const key of [`${j.id}:${k}`, `${j.id}:h${k}`]) {
        const el = cans.current.get(key)
        if (el) e.draw(el, { b: thumbs.current.get(j.id)?.[k], noise, step: step + k * 3, grain: j.seed + k, style })
      }
      const big = cans.current.get(`${j.id}:b${k}`)
      if (big) {
        if (!bigs.current.has(j.id)) bigs.current.set(j.id, paint(j, Math.max(THUMB, big.width)))
        e.draw(big, { b: bigs.current.get(j.id)?.[k], noise, step, grain: j.seed + k, style })
      }
    }
  }

  /* ------------------------------------------------------------ the queue runs one job at a time */
  const next = () => {
    if (!visible.current || run.current) return
    const list = jobsNow.current
    /* A job that was already running when we arrived carries on from its step. */
    const going = list.find((j) => j.state === 'running')
    if (going) { run.current = { id: going.id, t: LEAD + going.at * STEP }; want(); return }
    const up = list.filter((j) => j.state === 'waiting').sort((a, b) => a.q - b.q)[0]
    if (!up) return
    drop(thumbs.current, up.id)
    run.current = { id: up.id, t: still ? LEAD : 0 }
    setJobs((all) => all.map((j) => (j.id === up.id ? { ...j, state: 'running', at: 0 } : j)))
    want()
  }
  /* Credits that come back fly from the job up to the number, and only count once they land. */
  const refund = (id: number, n: number) => {
    const sec = root.current, to = number.current
    const from = sec?.querySelector(`[data-meta="${id}"]`)
    if (still || !sec || !to || !from || n <= 0) return
    const b = sec.getBoundingClientRect(), f = from.getBoundingClientRect(), t = to.getBoundingClientRect()
    setFlying((all) => [...all, { key: ++flyKey.current, n, from: [f.left - b.left, f.top - b.top - 2], to: [t.right - b.left + 6, t.top - b.top - 2] }])
  }
  const finish = (id: number, failed: boolean, at: number) => {
    run.current = null
    const j = jobsNow.current.find((x) => x.id === id)!
    finished.current += 1
    /* The next job starts in the same update, so the card above the list hands over instead of closing and reopening. */
    const up = visible.current ? jobsNow.current.filter((x) => x.state === 'waiting').sort((a, b) => a.q - b.q)[0] : undefined
    if (up) { drop(thumbs.current, up.id); run.current = { id: up.id, t: still ? LEAD : 0 } }
    setJobs((all) => all.map((x) => (x.id === id ? { ...x, state: failed ? 'failed' : 'done', at: failed ? at : steps, failedAt: failed ? at : undefined, failAt: undefined, fin: finished.current } : up && x.id === up.id ? { ...x, state: 'running', at: 0 } : x)))
    if (failed) { refund(id, cost(j)); say(`Failed at step ${at}. ${cost(j)} credits are back.`) }
    else { setBalance((b) => b - cost(j)); say(`Done: ${j.prompt}`) }
  }
  const tick = (t: number) => {
    frame.current = 0
    const dt = Math.min(0.05, (t - (clock.current || t)) / 1000)
    clock.current = t
    if (!visible.current) { clock.current = 0; return }
    const r = run.current
    if (r) {
      r.t += dt
      const at = Math.floor((r.t - LEAD) / STEP)
      const j = jobsNow.current.find((x) => x.id === r.id)
      let ended = false
      if (!j || j.state === 'done' || j.state === 'failed') run.current = null
      else if (j.failAt !== undefined && at >= j.failAt) { finish(j.id, true, j.failAt); ended = true }
      else if (at >= steps) { finish(j.id, false, steps); ended = true }
      else if (at !== j.at && at >= 0 && j.state === 'running') setJobs((all) => all.map((x) => (x.id === j.id ? { ...x, at } : x)))
      /* A job that just ended keeps its last frame; its new tiles draw themselves when they mount. */
      if (j && !ended) dirty.current.add(j.id)
    }
    for (const id of dirty.current) { const j = jobsNow.current.find((x) => x.id === id); if (j) drawJob(j) }
    dirty.current.clear()
    if (run.current) want()
    else clock.current = 0
  }
  const want = () => { if (!frame.current) frame.current = requestAnimationFrame((t) => latest.current.tick(t)) }
  const latest = useRef({ tick, want, next })
  useLayoutEffect(() => { latest.current = { tick, want, next } })
  useEffect(() => { latest.current.next() }, [jobs])

  const canvas = (id: number, key: string) => (el: HTMLCanvasElement | null) => {
    const name = `${id}:${key}`
    if (!el) { cans.current.delete(name); return }
    const k = Math.min(2, devicePixelRatio || 1), w = Math.round(el.clientWidth * k)
    if (w > 1 && el.width !== w) { el.width = w; el.height = w }
    if (cans.current.get(name) !== el) { cans.current.set(name, el); dirty.current.add(id); latest.current.want() }
  }

  /* ------------------------------------------------------------ actions */
  const held = jobs.filter((j) => j.state === 'waiting' || j.state === 'running').reduce((s, j) => s + cost(j), 0)
  const free = balance - held
  const pending = flying.reduce((sum, f) => sum + f.n, 0)
  const shownFree = free - pending, shownHeld = held + pending
  const price = cost({ count, size })
  const short = price > free
  const ready = text.trim().length > 0

  const add = () => {
    if (!ready || short) return
    const j: Job = { id: ++ids.current, prompt: text.trim(), count, size, seed: Math.floor(Math.random() * 90000) + 10000, state: 'waiting', at: 0, q: ++queued.current, fin: 0 }
    setJobs((all) => [...all, j])
    say(`Queued. ${price} credits held.`)
  }
  const cancel = (j: Job) => {
    if (run.current?.id === j.id) run.current = null
    if (j.state !== 'failed') refund(j.id, cost(j))
    drop(thumbs.current, j.id); drop(bigs.current, j.id)
    setJobs((all) => all.filter((x) => x.id !== j.id))
    say(j.state === 'failed' ? 'Removed' : `Canceled. ${cost(j)} credits are back.`)
  }
  const retry = (j: Job) => {
    if (cost(j) > free) { say(`Retrying needs ${cost(j)} credits and ${free} are free.`); return }
    setJobs((all) => all.map((x) => (x.id === j.id ? { ...x, state: 'waiting', at: 0, failedAt: undefined, q: ++queued.current } : x)))
    say(`Queued again with the same prompt and seed. ${cost(j)} credits held.`)
  }
  const toggle = (j: Job) => {
    const to = open === j.id ? null : j.id
    if (open !== null && open !== to) setTimeout(() => drop(bigs.current, open), 400)
    setOpen(to)
  }

  const order = [...jobs].sort((a, b) => rank(a) - rank(b) || (a.state === 'waiting' ? a.q - b.q : b.fin - a.fin))
  const active = order.filter((j) => j.state === 'waiting' || j.state === 'running')
  const making = active.find((j) => j.state === 'running')
  const done = order.filter((j) => j.state === 'done' || j.state === 'failed')
  const waitingIds = active.filter((j) => j.state === 'waiting').map((j) => j.id)
  const runningNow = active.some((j) => j.state === 'running')
  const line = (j: Job) => waitingIds.indexOf(j.id) + 1

  /* The bar: held, then this one, then what's free. What's been spent is the empty end. */
  const scale = Math.max(initial, balance, 1)
  const pct = (n: number) => `${(Math.max(0, n) / scale) * 100}%`
  const thisOne = ready ? Math.min(price, Math.max(0, shownFree)) : 0
  const bar = still ? { duration: 0 } : move

  return (
    <Kit>
      <section ref={root} aria-label="Image queue" className="relative w-full max-w-[760px] overflow-hidden rounded-2xl bg-surface shadow-2">
        {/* ---------------------------------------------------- credits */}
        <div className="px-6 pt-5 pb-5 max-sm:px-4">
          <div className="flex items-end justify-between gap-4">
            <div className="flex items-baseline gap-2">
              <span ref={number}><RollingNumber value={String(shownFree)} className="text-[28px] leading-8 font-semibold tracking-[-0.02em] text-ink" /></span>
              <span className="text-[13px] text-ink-2">credits free</span>
            </div>
            <span className="nums pb-0.5 text-[13px] text-ink-2">{shownHeld > 0 ? `${shownHeld} held for ${active.length} ${active.length === 1 ? 'job' : 'jobs'}` : 'Nothing held'}</span>
          </div>
          <div
            role="img"
            aria-label={`${shownFree} credits free, ${shownHeld} held by the queue${ready ? `, this one would hold ${price}` : ''}`}
            className="mt-3 flex h-2 overflow-hidden rounded-full bg-sunken shadow-[inset_0_0_0_1px_var(--line)]"
          >
            <motion.span className="h-full bg-ink-2" initial={false} animate={{ width: pct(shownHeld) }} transition={bar} />
            <motion.span className={cn('h-full', short ? 'bg-bad' : 'bg-live', aim && 'brightness-95')} initial={false} animate={{ width: pct(short ? Math.max(0, shownFree) : thisOne), marginLeft: thisOne > 0 && shownHeld > 0 ? 2 : 0 }} transition={bar} />
            <motion.span className="h-full bg-[color-mix(in_oklab,var(--ink-3),transparent_62%)]" initial={false} animate={{ width: pct(shownFree - (short ? Math.max(0, shownFree) : thisOne)), marginLeft: 2 }} transition={bar} />
          </div>
          <div className="nums mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-ink-2">
            <Key tone="bg-ink-2">Held {shownHeld}</Key>
            <Key tone={short ? 'bg-bad' : 'bg-live'} dim={!ready}>{short && ready ? 'Needs' : 'This one'} {ready ? price : 0}</Key>
            <Key tone="bg-[color-mix(in_oklab,var(--ink-3),transparent_62%)]">{ready && !short ? `Free after ${Math.max(0, shownFree - price)}` : `Free ${Math.max(0, shownFree)}`}</Key>
          </div>
        </div>

        {/* ---------------------------------------------------- composer */}
        <div className="border-t border-line px-6 pt-4 pb-5 max-sm:px-4">
          <label htmlFor="queue-prompt" className="sr-only">Describe an image</label>
          <input
            id="queue-prompt"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
            placeholder="Describe an image"
            autoComplete="off"
            className="h-10 w-full rounded-lg bg-sunken px-3 text-[14px] text-ink shadow-[inset_0_0_0_1px_var(--line)] outline-none placeholder:text-ink-3 focus-visible:shadow-[inset_0_0_0_1px_var(--line-2)] focus-visible:outline-2 focus-visible:outline-offset-2"
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-3">
            <Seg label="Images" value={count} onChange={setCount} options={[{ id: 1, text: '1' }, { id: 2, text: '2' }, { id: 4, text: '4' }]} />
            <Seg label="Size" value={size} onChange={setSize} options={[{ id: 'standard', text: 'Standard' }, { id: 'large', text: 'Large' }]} />
            <Button
              variant="solid"
              onClick={add}
              disabled={!ready || short}
              onPointerEnter={() => setAim(true)}
              onPointerLeave={() => setAim(false)}
              onFocus={() => setAim(true)}
              onBlur={() => setAim(false)}
              className="nums ml-auto h-9 min-w-[160px] gap-1.5 px-4 max-sm:ml-0 max-sm:w-full"
            >
              Queue <span className="opacity-60">·</span> <RollingNumber value={String(price)} /> credits
            </Button>
          </div>
          <AnimatePresence initial={false}>
            {short && ready && (
              <Fold>
                <p className="pt-3 text-[12.5px] leading-[18px] text-ink-2">
                  This needs {price} credits and {Math.max(0, free)} are free. {size === 'large' ? 'Standard size costs half.' : count > 1 ? 'Fewer images cost less.' : 'Credits come back as jobs fail or get canceled.'}
                </p>
              </Fold>
            )}
          </AnimatePresence>
        </div>

        {/* ---------------------------------------------------- jobs */}
        <div className="border-t border-line bg-sunken/50 px-3 pt-3 pb-3 max-sm:px-2">
          <div className="flex h-8 items-center justify-between px-3">
            <h3 className="text-[12.5px] font-medium text-ink-2">Queue</h3>
            <span className="nums text-[12px] text-ink-3">
              {active.length === 0 ? 'Empty' : [runningNow && '1 running', waitingIds.length > 0 && `${waitingIds.length} waiting`].filter(Boolean).join(' · ')}
            </span>
          </div>
          <AnimatePresence initial={false}>
            {making && (
              <Open key="now">
                <div className="pb-2">
                  <Now job={making} steps={steps} still={still} canvas={canvas} onCancel={() => cancel(making)} />
                </div>
              </Open>
            )}
          </AnimatePresence>
          <ul className="flex flex-col">
            <AnimatePresence initial={false}>
              {active.length === 0 && (
                <motion.li key="empty" layout={!still} transition={rowMove} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-3 py-5 text-[13px] text-ink-3">
                  {making ? 'Nothing else waiting.' : 'Nothing waiting. Describe an image and press Queue.'}
                </motion.li>
              )}
              {[...active.filter((j) => j.state === 'waiting'), ...(done.length ? [null] : []), ...done].map((j) =>
                j === null ? (
                  <motion.li key="finished" layout={!still ? "position" : false} transition={rowMove} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-8 items-end px-3 pt-3 pb-1">
                    <h3 className="text-[12.5px] font-medium text-ink-2">Finished</h3>
                  </motion.li>
                ) : (
                  <motion.li
                    key={j.id}
                    layout={!still ? 'position' : false}
                    initial={j.state === 'waiting' ? { opacity: 0, y: still ? 0 : 6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, transition: { duration: 0.12 } }}
                    transition={rowMove}
                  >
                    <Row
                      job={j}
                      steps={steps}
                      line={line(j)}
                      open={open === j.id}
                      canvas={canvas}
                      still={still}
                      onToggle={() => toggle(j)}
                      onCancel={() => cancel(j)}
                      onRetry={() => retry(j)}
                      canRetry={cost(j) <= free}
                    />
                  </motion.li>
                ),
              )}
            </AnimatePresence>
          </ul>
        </div>
        {flying.map((f) => (
          <motion.span
            key={f.key}
            aria-hidden
            initial={{ x: f.from[0], y: f.from[1], opacity: 0, scale: 0.92 }}
            animate={{ x: f.to[0], y: f.to[1], opacity: [0, 1, 1, 0], scale: [0.92, 1, 1, 0.86] }}
            transition={{
              x: { duration: 0.8, ease: [0.25, 0.1, 0.25, 1] },
              y: { duration: 0.8, ease: [0.6, 0, 0.3, 1] },
              opacity: { duration: 0.8, times: [0, 0.12, 0.82, 1] },
              scale: { duration: 0.8, times: [0, 0.12, 0.82, 1] },
            }}
            onAnimationComplete={() => setFlying((all) => all.filter((x) => x.key !== f.key))}
            className="nums pointer-events-none absolute top-0 left-0 z-10 rounded-full bg-ok-soft px-2 py-0.5 text-[12.5px] leading-4 font-medium text-ok shadow-1"
          >+{f.n}</motion.span>
        ))}
        {region}
      </section>
    </Kit>
  )
}

const rank = (j: Job) => (j.state === 'running' ? 0 : j.state === 'waiting' ? 1 : 2)

function Key({ tone, dim, children }: { tone: string; dim?: boolean; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 transition-opacity duration-200', dim && 'opacity-45')}>
      <span aria-hidden className={cn('size-2 rounded-full', tone)} />
      {children}
    </span>
  )
}

/* A tween, not a spring: motion's spring layout animations can throw when one is interrupted mid-flight. */
const tileMove = (k: number) => ({ duration: 0.52, ease, delay: k * 0.035 })
const rowMove = { duration: 0.36, ease }

/** Opens and closes like Fold, but only clips while it moves, so tiles can fly in and out of it. */
function Open({ children }: { children: React.ReactNode }) {
  const [clip, setClip] = useState(true)
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...fold, delay: 0.04 } } }}
      exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: exit } }}
      onAnimationStart={() => setClip(true)}
      onAnimationComplete={() => setClip(false)}
      style={{ overflow: clip ? 'clip' : 'visible' }}
      className="-mx-3 px-3"
    >
      {children}
    </motion.div>
  )
}

/* ------------------------------------------------------------ the job being made, large */
function Now({ job: j, steps, still, canvas, onCancel }: { job: Job; steps: number; still: boolean; canvas: (id: number, key: string) => (el: HTMLCanvasElement | null) => void; onCancel: () => void }) {
  const c = cost(j)
  const px = PX[j.size]
  return (
    <section aria-label="Making now" className="rounded-xl bg-surface p-3 shadow-1 max-sm:p-2.5">
      <div className="flex items-start gap-3 pl-1">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-5 font-medium tracking-[-0.005em] text-ink">{j.prompt}</p>
          <p data-meta={j.id} className="nums mt-1 text-[12.5px] leading-4 text-ink-3">
            {j.at <= 0 ? 'Starting' : `Step ${j.at} of ${steps}`} · {j.count} × {px} · {c} credits held
          </p>
        </div>
        <Button size="icon" variant="ghost" onClick={onCancel} aria-label={`Cancel “${j.prompt}” and free ${c} credits`} title="Cancel"><X className="size-4" aria-hidden /></Button>
      </div>
      <div aria-hidden className="mt-3 flex justify-center gap-2">
        {Array.from({ length: j.count }, (_, k) => (
          <motion.span
            key={k}
            layoutId={still ? undefined : `tile-${j.id}-${k}`}
            transition={tileMove(k)}
            style={{ borderRadius: 10 }}
            className="relative z-[1] aspect-square w-[calc((100%-24px)/4)] overflow-hidden bg-sunken"
          >
            <canvas ref={canvas(j.id, `h${k}`)} className="absolute inset-0 size-full" />
          </motion.span>
        ))}
      </div>
      <div aria-hidden className="mx-1 mt-3 h-[3px] overflow-hidden rounded-full bg-line">
        <span key={j.id} className="block h-full rounded-full bg-ink-2 transition-[width] duration-100 ease-linear" style={{ width: `${(Math.max(0, j.at) / steps) * 100}%` }} />
      </div>
    </section>
  )
}

/* ------------------------------------------------------------ one job */
function Row({ job: j, steps, line, open, canvas, still, onToggle, onCancel, onRetry, canRetry }: {
  job: Job; steps: number; line: number; open: boolean; still: boolean
  canvas: (id: number, key: string) => (el: HTMLCanvasElement | null) => void
  onToggle: () => void; onCancel: () => void; onRetry: () => void; canRetry: boolean
}) {
  const c = cost(j)
  const px = PX[j.size]
  const meta = j.state === 'waiting' ? `${nth(line)} in line · ${c} credits held`
    : j.state === 'running' ? (j.at <= 0 ? `Starting · ${c} credits held` : `Step ${j.at} of ${steps} · ${c} credits held`)
      : j.state === 'done' ? `${j.count} ${j.count === 1 ? 'image' : 'images'} · ${px} × ${px} · ${c} credits`
        : `Failed at step ${j.failedAt}. ${c} credits are back.`
  const tiles = (
    <span
      aria-hidden
      onClick={j.state === 'done' ? onToggle : undefined}
      className={cn(
        'col-span-2 row-start-2 grid grid-cols-4 gap-2 sm:col-span-1 sm:col-start-1 sm:row-start-1 sm:flex sm:w-[188px] sm:gap-1',
        j.state === 'done' && 'cursor-pointer',
        j.state === 'waiting' && 'max-sm:hidden',
      )}
    >
      {Array.from({ length: j.count }, (_, k) => (
        <motion.span key={k} layoutId={still ? undefined : `tile-${j.id}-${k}`} transition={tileMove(k)} style={{ borderRadius: 8 }} className="relative z-[1] aspect-square overflow-hidden bg-sunken shadow-[inset_0_0_0_1px_var(--line)] sm:size-11">
          {j.state !== 'waiting' && <canvas ref={canvas(j.id, String(k))} className={cn('absolute inset-0 size-full', j.state === 'failed' && 'opacity-60 grayscale-[.5]')} />}
          {j.state === 'waiting' && <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,var(--line),transparent_70%)]" />}
        </motion.span>
      ))}
    </span>
  )
  const text = (
    <>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn('truncate text-[13.5px] leading-[18px]', j.state === 'waiting' ? 'text-ink-2' : 'text-ink')}>{j.prompt}</span>
        <span data-meta={j.id} className={cn('nums truncate text-[12px] leading-4', j.state === 'failed' ? 'text-bad' : 'text-ink-3')}>{meta}</span>
        {j.state === 'running' && (
          <span aria-hidden className="mt-1 h-[3px] w-full max-w-[220px] overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-ink-2 transition-[width] duration-100 ease-linear" style={{ width: `${(Math.max(0, j.at) / steps) * 100}%` }} />
          </span>
        )}
      </span>
    </>
  )
  /* One grid: tiles, words, actions in a line on wide screens; on phones the tiles drop below and span the row, lining up with the card above. */
  return (
    <div className={cn('rounded-xl transition-colors duration-150', open && 'bg-surface shadow-1')}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2.5 p-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-2 sm:pl-3">
        {tiles}
        {j.state === 'done' ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="col-start-1 row-start-1 -m-1 flex min-w-0 cursor-pointer items-center rounded-lg p-1 text-left outline-offset-2 sm:col-start-2"
          >
            {text}
          </button>
        ) : (
          <div className="col-start-1 row-start-1 flex min-w-0 items-center sm:col-start-2">{text}</div>
        )}
        <span className="col-start-2 row-start-1 flex shrink-0 items-center gap-1 sm:col-start-3">
          {j.state === 'failed' && <Button size="sm" variant="soft" onClick={onRetry} disabled={!canRetry} title={canRetry ? undefined : 'Not enough free credits'}><RotateCw className="size-3.5" aria-hidden />Retry</Button>}
          {j.state === 'done' ? (
            <button type="button" tabIndex={-1} aria-hidden onClick={onToggle} className="grid size-7 cursor-pointer place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
              <ChevronDown className={cn('size-4 transition-transform duration-200', open && 'rotate-180')} />
            </button>
          ) : (
            <Button size="icon" variant="ghost" onClick={onCancel} aria-label={j.state === 'failed' ? `Remove “${j.prompt}”` : `Cancel “${j.prompt}” and free ${c} credits`} title={j.state === 'failed' ? 'Remove' : 'Cancel'}>
              <X className="size-4" aria-hidden />
            </Button>
          )}
        </span>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <Fold>
            <div className={cn('grid gap-2 px-3 pt-1 pb-3', j.count === 1 ? 'grid-cols-1' : j.count === 2 ? 'grid-cols-2' : 'grid-cols-4 max-sm:grid-cols-2')}>
              {Array.from({ length: j.count }, (_, k) => (
                <span key={k} className={cn('relative aspect-square overflow-hidden rounded-lg bg-sunken', j.count === 1 && 'mx-auto w-full max-w-[360px]')}>
                  <canvas ref={canvas(j.id, `b${k}`)} role="img" aria-label={`Image ${k + 1} of ${j.count}: ${j.prompt}`} className="absolute inset-0 size-full" />
                </span>
              ))}
            </div>
          </Fold>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------ segmented choice */
function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; text: string }[]; onChange: (v: T) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const still = useStill()
  const keys = (e: ReactKey, i: number) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const to = (i + d + options.length) % options.length
    onChange(options[to].id)
    refs.current[to]?.focus()
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12.5px] text-ink-2" id={`seg-${label}`}>{label}</span>
      <div role="radiogroup" aria-labelledby={`seg-${label}`} className="flex rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
        {options.map((o, i) => {
          const on = o.id === value
          return (
            <button
              key={String(o.id)}
              ref={(el) => { refs.current[i] = el }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(o.id)}
              onKeyDown={(e) => keys(e, i)}
              className={cn('nums relative h-7 min-w-8 cursor-pointer rounded-md px-2.5 text-[12.5px] transition-colors duration-150', on ? 'text-ink' : 'text-ink-2 hover:text-ink')}
            >
              {on && <motion.span layoutId={`seg-${label}`} transition={still ? { duration: 0 } : move} className="absolute inset-0 rounded-md bg-raised shadow-1" />}
              <span className="relative">{o.text}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
