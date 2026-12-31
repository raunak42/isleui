'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Lock, Moon, MousePointer2, Pointer } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ComponentType } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp, clock, plural } from './lib/format'
import { move } from './lib/motion'
import { useStill } from './lib/still'

export type Channel = {
  id: string
  label: string
  icon: ComponentType<{ className?: string; strokeWidth?: number }>
  /** Shown on the day strip, with what to call one: “buzz”, “email”. */
  each?: string
  /** Held back during quiet hours. */
  quiet?: boolean
}
export type Event = {
  id: string
  label: string
  group: string
  /** When it happened on a recent day, in minutes after midnight, and what it said. */
  day: { at: number; text: string }[]
  /** Channels it always uses, and why. */
  locked?: Record<string, string>
}
type Value = Record<string, string[]>
type Props = {
  channels: Channel[]
  events: Event[]
  value: Value
  onChange?: (value: Value) => void
  /** Minutes after midnight. Quiet hours can run past midnight. */
  quiet?: { from: number; to: number }
  onQuietChange?: (quiet: { from: number; to: number }) => void
  /** The day the preview is based on, as in “going by last Tuesday”. */
  basis?: string
}
type Stroke = { r0: number; c0: number; r1: number; c1: number; on: boolean }
type Ping = { key: string; at: number; text: string; held: boolean }

const DAY = 1440
const pct = (m: number) => `${(m / DAY) * 100}%`
const many = (w: string) => (/(s|z|x|ch|sh)$/.test(w) ? `${w}es` : `${w}s`)
const inQuiet = (t: number, q: { from: number; to: number }) => (q.from > q.to ? t >= q.from || t < q.to : t >= q.from && t < q.to)
/* Everything held in quiet hours arrives together, as one. */
const tally = (pings: Ping[]) => { const held = pings.filter((p) => p.held).length; return pings.length - held + (held ? 1 : 0) }
/* The light of the day behind each line: night, dawn, day, dusk, night again. */
const SKY = '[--sky-night:oklch(0.945_0.016_250)] [--sky-dawn:oklch(0.972_0.02_40)] [--sky-day:oklch(0.993_0.006_190)] [--sky-dusk:oklch(0.972_0.028_80)] dark:[--sky-night:oklch(0.215_0.02_255)] dark:[--sky-dawn:oklch(0.255_0.024_40)] dark:[--sky-day:oklch(0.265_0.014_200)] dark:[--sky-dusk:oklch(0.262_0.026_72)]'
const sky = 'linear-gradient(to right, var(--sky-night) 0%, var(--sky-night) 19%, var(--sky-dawn) 27%, var(--sky-day) 37%, var(--sky-day) 67%, var(--sky-dusk) 77%, var(--sky-night) 88%, var(--sky-night) 100%)'

/**
 * Events down the side, channels across the top. Drag over the boxes to change a block of them at once.
 * Underneath, tomorrow plays out from what happened on a real day: every buzz and every email, where it lands.
 * Move the quiet hours and watch the late ones slide to the morning.
 */
export function SettingsNotifications({ channels, events, value, onChange, quiet: quietStart = { from: 22 * 60, to: 7 * 60 }, onQuietChange, basis = 'last Tuesday' }: Props) {
  const [on, setOn] = useState(value)
  const [stroke, setStroke] = useState<Stroke | null>(null)
  const [focus, setFocus] = useState<[number, number]>([0, 0])
  const [quiet, setQuiet] = useState(quietStart)
  const [look, setLook] = useState<Ping | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const id = useId()
  const [say, region] = useAnnouncer()

  const tell = useRef(onChange)
  useEffect(() => { tell.current = onChange })
  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } tell.current?.(on) }, [on])
  const tellQuiet = useRef(onQuietChange)
  useEffect(() => { tellQuiet.current = onQuietChange })

  const locked = (r: number, c: number) => events[r].locked?.[channels[c].id]
  const has = (r: number, c: number) => !!locked(r, c) || (on[events[r].id] ?? []).includes(channels[c].id)
  const inside = (r: number, c: number, s: Stroke) => r >= Math.min(s.r0, s.r1) && r <= Math.max(s.r0, s.r1) && c >= Math.min(s.c0, s.c1) && c <= Math.max(s.c0, s.c1)
  /* What a box shows: its value, or what the stroke you’re holding would make it. */
  const shown = (r: number, c: number) => (stroke && !locked(r, c) && inside(r, c, stroke) ? stroke.on : has(r, c))
  const setMany = (cells: [number, number][], to: boolean) => setOn((all) => {
    const next = { ...all }
    for (const [r, c] of cells) {
      if (locked(r, c)) continue
      const e = events[r].id, ch = channels[c].id, list = new Set(next[e] ?? [])
      if (to) list.add(ch); else list.delete(ch)
      next[e] = channels.map((x) => x.id).filter((x) => list.has(x))
    }
    return next
  })
  const commit = (s: Stroke) => {
    const cells: [number, number][] = []
    for (let r = Math.min(s.r0, s.r1); r <= Math.max(s.r0, s.r1); r++) for (let c = Math.min(s.c0, s.c1); c <= Math.max(s.c0, s.c1); c++) if (!locked(r, c)) cells.push([r, c])
    setMany(cells, s.on)
    say(cells.length === 1 ? `${channels[cells[0][1]].label} ${s.on ? 'on' : 'off'} for ${events[cells[0][0]].label.toLowerCase()}` : `${plural(cells.length, 'box', 'boxes')} turned ${s.on ? 'on' : 'off'}`)
  }
  const cellAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]')
    if (!el || !grid.current?.contains(el)) return null
    const [r, c] = el.dataset.cell!.split(':').map(Number)
    return [r, c] as const
  }
  const column = (c: number) => {
    const free = events.map((_, r) => r).filter((r) => !locked(r, c))
    const to = !free.every((r) => has(r, c))
    setMany(free.map((r) => [r, c]), to)
    say(`${channels[c].label} turned ${to ? 'on' : 'off'} for everything`)
  }

  /* Tomorrow, going by the day it’s based on. */
  const strips = channels.filter((ch) => ch.each)
  const pings = (ch: Channel): Ping[] => events.flatMap((e, r) => (has(r, channels.indexOf(ch)) ? e.day.map((d, i) => ({ key: `${e.id}-${i}`, at: d.at, text: d.text, held: !!ch.quiet && inQuiet(d.at, quiet) })) : [])).sort((a, b) => a.at - b.at)
  const app = channels.find((ch) => !ch.each)
  const appCount = app ? events.reduce((n, e, r) => n + (has(r, channels.indexOf(app)) ? e.day.length : 0), 0) : 0

  const groups = [...new Set(events.map((e) => e.group))]
  const cols = `minmax(0,1fr) repeat(${channels.length}, 64px)`

  return (
    <Kit>
      <section aria-label="Notifications" className="w-full max-w-[640px] rounded-2xl bg-surface text-[14px] shadow-1">
        <header className="px-5 pt-5 pb-3 max-sm:px-4 max-sm:pt-4">
          <h3 className="text-[19px] leading-7 font-semibold tracking-[-0.015em] max-sm:text-[17px] max-sm:leading-6">Notifications</h3>
          <p className="mt-0.5 text-[13px] text-pretty text-ink-2">Choose where each kind of news reaches you. Drag across the boxes to change several at once.</p>
        </header>

        <div
          ref={grid}
          role="grid"
          aria-label="Where each notification goes"
          className="px-5 pb-3 select-none max-sm:px-4"
          onPointerMove={(e) => {
            if (!stroke) return
            const at = cellAt(e.clientX, e.clientY)
            if (!at || (at[0] === stroke.r1 && at[1] === stroke.c1)) return
            moved.current = true
            setStroke({ ...stroke, r1: at[0], c1: at[1] })
          }}
          onPointerUp={() => { if (stroke) { commit(stroke); setStroke(null) } }}
          onPointerCancel={() => setStroke(null)}
          onKeyDown={(e) => {
            const [r, c] = focus
            const by: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
            if (!(e.key in by)) return
            e.preventDefault()
            const to: [number, number] = [clamp(r + by[e.key][0], 0, events.length - 1), clamp(c + by[e.key][1], 0, channels.length - 1)]
            setFocus(to)
            grid.current?.querySelector<HTMLElement>(`[data-cell="${to[0]}:${to[1]}"]`)?.focus()
          }}
        >
          <div role="row" className="-mx-2 grid items-end px-2 pb-1" style={{ gridTemplateColumns: cols }}>
            <span role="columnheader" aria-label="Notification" />
            {channels.map((ch, c) => {
              const Icon = ch.icon
              return (
                <span key={ch.id} role="columnheader" className="grid justify-items-center">
                  <button type="button" onClick={() => column(c)} title={`Turn all ${ch.label.toLowerCase()} on or off`} className="press flex w-14 flex-col items-center gap-1 rounded-lg pt-1.5 pb-1 text-[12px] leading-4 font-medium text-ink-2 hover:bg-hover hover:text-ink">
                    <Icon className="size-4 shrink-0" strokeWidth={1.75} />{ch.label}
                  </button>
                </span>
              )
            })}
          </div>
          {groups.map((g) => (
            <div key={g} role="rowgroup" className="border-t border-line pt-1.5 pb-1 first-of-type:border-t-0">
              <div role="row" className="flex h-7 items-end pb-1"><span role="rowheader" className="text-[12px] font-medium text-ink-3">{g}</span></div>
              {events.map((e, r) => e.group !== g ? null : (
                <div key={e.id} role="row" className="-mx-2 grid min-h-10 items-center rounded-lg px-2 transition-colors duration-100 hover:bg-hover" style={{ gridTemplateColumns: cols }}>
                  <span role="rowheader" className="py-1.5 pr-3 text-pretty">{e.label}</span>
                  {channels.map((ch, c) => {
                    const lock = locked(r, c), v = shown(r, c), held = !!stroke && !lock && inside(r, c, stroke)
                    return (
                      <span key={ch.id} role="gridcell" className="grid justify-items-center">
                        <button
                          type="button"
                          role="checkbox"
                          data-cell={`${r}:${c}`}
                          aria-checked={v}
                          aria-disabled={!!lock || undefined}
                          aria-label={`${ch.label} for ${e.label.toLowerCase()}`}
                          aria-describedby={lock ? `${id}-${r}-${c}` : undefined}
                          title={lock}
                          tabIndex={focus[0] === r && focus[1] === c ? 0 : -1}
                          onFocus={() => setFocus([r, c])}
                          onPointerDown={(ev) => {
                            if (ev.button !== 0 || lock) return
                            ev.preventDefault()
                            grid.current?.setPointerCapture(ev.pointerId)
                            moved.current = false
                            setFocus([r, c])
                            setStroke({ r0: r, c0: c, r1: r, c1: c, on: !has(r, c) })
                          }}
                          onClick={(ev) => { if (ev.detail === 0 && !lock) commit({ r0: r, c0: c, r1: r, c1: c, on: !has(r, c) }) }}
                          className={cn('hit relative grid size-6 place-items-center rounded-[7px] transition-[background-color,box-shadow,color] duration-150',
                            lock ? 'cursor-not-allowed bg-sunken text-ink-3' : 'cursor-pointer touch-none',
                            !lock && (held ? (v ? 'bg-live text-live-ink shadow-[inset_0_0_0_1.5px_var(--live-line)]' : 'bg-live-soft shadow-[inset_0_0_0_1.5px_var(--live-line)]')
                              : v ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)] hover:bg-hover hover:shadow-[inset_0_0_0_1.5px_var(--ink-3)]'))}
                        >
                          {lock ? <Lock className="size-3" strokeWidth={2.25} aria-hidden /> : <Check className={cn('size-3.5 transition-[opacity,scale] duration-150', v ? 'opacity-100' : 'scale-50 opacity-0')} strokeWidth={3} aria-hidden />}
                          {lock && <span id={`${id}-${r}-${c}`} className="sr-only">{lock}</span>}
                        </button>
                      </span>
                    )
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className={cn('rounded-b-2xl border-t border-line bg-sunken px-5 pt-5 pb-4 max-sm:px-4', SKY)}>
          <h4 className="text-[13px] font-medium text-ink-2">Tomorrow, going by {basis}</h4>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              {strips.map((ch) => { const n = tally(pings(ch)), w = ch.each ?? 'one'; return <Big key={ch.id} n={n} word={n === 1 ? w : many(w)} /> })}
              {app && <Big n={appCount} word="in the app" />}
            </p>
            <p className="flex items-center gap-1.5 pb-1.5 text-[12.5px] text-ink-3">
              <MousePointer2 className="size-3.5 pointer-coarse:hidden" strokeWidth={2} aria-hidden /><Pointer className="hidden size-3.5 pointer-coarse:block" strokeWidth={2} aria-hidden />
              <span className="pointer-coarse:hidden">Point along a line to read each one</span><span className="hidden pointer-coarse:inline">Touch a line to read each one</span>
            </p>
          </div>
          <div className="mt-4 space-y-2.5" onPointerLeave={(e) => e.pointerType === 'mouse' && setLook(null)}>
            {strips.map((ch) => <Strip key={ch.id} channel={ch} pings={pings(ch)} quiet={quiet} setQuiet={(q) => { setQuiet(q); tellQuiet.current?.(q) }} onLook={setLook} looking={look} />)}
          </div>
          <div className="mt-1.5 flex justify-between pr-px pl-[76px] text-[11.5px] text-ink-3 nums max-sm:pl-0" aria-hidden>
            {[0, 6, 12, 18, 24].map((h) => <span key={h} className="w-0 overflow-visible whitespace-nowrap [&:not(:first-child):not(:last-child)]:flex [&:not(:first-child):not(:last-child)]:justify-center last:flex last:justify-end">{clock((h % 24) * 60, { compact: true })}</span>)}
          </div>
          <p className="mt-3 min-h-5 text-[13px] text-ink-2">
            <Swap id={look ? look.key : quiet.from + '-' + quiet.to}>
              {look ? <span className="flex min-w-0 gap-2"><span className="shrink-0 font-medium text-ink nums">{clock(look.held ? quiet.to : look.at)}</span><span className="min-w-0 truncate">{look.text}{look.held ? `, held from ${clock(look.at)}` : ''}</span></span>
                : <span>Quiet from {clock(quiet.from)} to {clock(quiet.to)}. Your phone holds what comes in and tells you at {clock(quiet.to)}.</span>}
            </Swap>
          </p>
        </div>
        {region}
      </section>
    </Kit>
  )
}

/** One channel’s day: a mark for every notification, at the time it would arrive. */
function Strip({ channel, pings, quiet, setQuiet, onLook, looking }: { channel: Channel; pings: Ping[]; quiet: { from: number; to: number }; setQuiet: (q: { from: number; to: number }) => void; onLook: (p: Ping | null) => void; looking: Ping | null }) {
  const track = useRef<HTMLDivElement>(null)
  const still = useStill()
  const held = pings.filter((p) => p.held).length
  const count = tally(pings)
  const word = channel.each ?? 'one'
  const near = (x: number) => {
    const r = track.current!.getBoundingClientRect(), t = ((x - r.left) / r.width) * DAY
    let best: Ping | null = null, d = Infinity
    for (const p of pings) { const at = p.held ? quiet.to : p.at, gap = Math.abs(at - t); if (gap < d) { d = gap; best = p } }
    return d < 50 ? best : null
  }
  /* Quiet hours drawn as one band, or two when they run past midnight. */
  const bands = !channel.quiet ? [] : quiet.from > quiet.to ? [[quiet.from, DAY], [0, quiet.to]] : [[quiet.from, quiet.to]]
  return (
    <div className="flex items-center gap-3 max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5">
      <p className="w-16 shrink-0 text-[13px] font-medium max-sm:w-auto">{channel.label}</p>
      <div
        ref={track}
        className="relative h-11 min-w-0 flex-1 cursor-crosshair touch-pan-y rounded-xl shadow-[inset_0_0_0_1px_var(--line),inset_0_1px_2px_oklch(0_0_0/0.04)] max-sm:flex-none"
        style={{ backgroundImage: sky }}
        onPointerMove={(e) => { if (!(e.target as HTMLElement).closest('[role="slider"]')) onLook(near(e.clientX)) }}
        onPointerDown={(e) => { if (e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('[role="slider"]')) onLook(near(e.clientX)) }}
      >
        {[6, 12, 18].map((h) => <span key={h} aria-hidden className="absolute inset-y-2.5 w-px bg-ink/[0.07] dark:bg-white/[0.07]" style={{ left: pct(h * 60) }} />)}
        {bands.map(([a, b], i) => (
          <span key={i} aria-hidden className={cn('absolute inset-y-0 bg-[oklch(0.32_0.05_258/0.075)] dark:bg-black/30', a === 0 && 'rounded-l-xl', b === DAY && 'rounded-r-xl')} style={{ left: pct(a), width: pct(b - a) }}>
            {b - a === Math.max(...bands.map(([x, y]) => y - x)) && b - a > 120 && <Moon className="absolute top-1/2 left-1/2 size-3.5 -translate-1/2 text-[oklch(0.5_0.05_258)] dark:text-[oklch(0.75_0.04_258)]" strokeWidth={1.75} />}
          </span>
        ))}
        <AnimatePresence initial={false}>
          {pings.map((p) => <Mark key={p.key} at={p.held ? quiet.to : p.at} from={p.at} held={p.held} looking={looking?.key === p.key} still={still} />)}
        </AnimatePresence>
        {channel.quiet && held > 0 && (
          <span aria-hidden className="pointer-events-none absolute top-0 z-30 grid h-[18px] min-w-[18px] -translate-x-1/2 -translate-y-1/2 animate-appear place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-surface shadow-[0_0_0_2px_var(--sunken)]" style={{ left: pct(quiet.to) }}>
            <RollingNumber value={String(held)} />
          </span>
        )}
        {channel.quiet && (
          <>
            <Grip label="Quiet hours start" value={quiet.from} onChange={(v) => setQuiet({ ...quiet, from: v })} track={track} />
            <Grip label="Quiet hours end" value={quiet.to} onChange={(v) => setQuiet({ ...quiet, to: v })} track={track} />
          </>
        )}
        <span className="sr-only">{count ? `${plural(count, word, many(word))}${held ? `, ${held} held until ${clock(quiet.to)}` : ''}. First at ${clock(Math.min(...pings.map((p) => (p.held ? quiet.to : p.at))))}.` : `No ${many(word)}.`}</span>
      </div>
    </div>
  )
}

/** One notification on the day. It drops in, or sinks away, in the order the day would bring them: a wave from morning to night. */
function Mark({ at, from, held, looking, still }: { at: number; from: number; held: boolean; looking: boolean; still: boolean }) {
  const [fresh, setFresh] = useState(true)
  const wave = still ? 0 : (from / DAY) * 0.42
  return (
    <motion.span
      aria-hidden
      initial={{ y: -14, opacity: 0, scaleY: 0.5, left: pct(at) }}
      animate={{ left: pct(at), y: 0, opacity: held ? 0 : 1, scaleY: looking ? 1.3 : 1 }}
      exit={{ y: 10, opacity: 0, scaleY: 0.3, transition: { duration: still ? 0 : 0.28, delay: wave * 0.7, ease: [0.4, 0, 1, 1] } }}
      transition={still ? { duration: 0 } : { left: move, scaleY: { duration: 0.15 }, default: fresh ? { type: 'spring', visualDuration: 0.42, bounce: 0.42, delay: wave } : move }}
      onAnimationComplete={() => setFresh(false)}
      className="absolute top-1/2 -mt-[9px] -ml-[2px] h-[18px] w-1 rounded-full"
    >
      <span className={cn('absolute inset-0 rounded-full transition-colors duration-150', looking ? 'bg-live-line' : 'bg-ink/85 shadow-[0_1px_1.5px_oklch(0_0_0/0.18)]')} />
      {/* Where it lands, a ring spreads, like a drop on water */}
      {fresh && !still && <motion.span className="absolute top-1/2 left-1/2 -mt-2 -ml-2 size-4 rounded-full shadow-[0_0_0_1px_var(--ink-3)]" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: [0.3, 2.4], opacity: [0.7, 0] }} transition={{ duration: 0.7, delay: wave + 0.12, ease: 'easeOut' }} />}
    </motion.span>
  )
}

function Big({ n, word }: { n: number; word: string }) {
  return (
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <RollingNumber value={String(n)} className="text-[30px] leading-9 font-semibold tracking-[-0.02em] [font-variant-numeric:proportional-nums]! max-sm:text-[26px]" />
      <span className="text-[13px] text-ink-2">{word}</span>
    </span>
  )
}

/** An edge of the quiet hours. Drag it, or use the arrow keys: a quarter of an hour at a time, an hour with Shift. */
function Grip({ label, value, onChange, track }: { label: string; value: number; onChange: (v: number) => void; track: React.RefObject<HTMLDivElement | null> }) {
  const [held, setHeld] = useState(false)
  const set = (v: number) => onChange(((Math.round(v / 15) * 15) % DAY + DAY) % DAY)
  return (
    <span
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={DAY - 15}
      aria-valuenow={value}
      aria-valuetext={clock(value)}
      onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true }); setHeld(true) }}
      onPointerMove={(e) => { if (!held) return; const r = track.current!.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width, 0, 0.999) * DAY) }}
      onPointerUp={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
      onKeyDown={(e) => {
        const by = { ArrowLeft: -15, ArrowDown: -15, ArrowRight: 15, ArrowUp: 15 }[e.key]
        if (!by) return
        e.preventDefault()
        set(value + by * (e.shiftKey ? 4 : 1))
      }}
      className={cn('group absolute inset-y-0 z-20 -ml-3 grid w-6 touch-none place-items-center rounded-md outline-offset-0', held ? 'cursor-grabbing' : 'cursor-grab')}
      style={{ left: pct(value) }}
    >
      <span className={cn('h-6 w-1.5 rounded-full shadow-[0_0_0_2px_var(--surface)] transition-[background-color,height] duration-150', held ? 'h-7 bg-live-line' : 'bg-ink-3 group-hover:bg-ink')} />
    </span>
  )
}
