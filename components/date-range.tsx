'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { addMonths, monthLength, parseSpan, parts, show, showSpan, toDay, type Span } from './lib/dates'
import { clamp, plural } from './lib/format'
import { enter } from './lib/motion'

type Props = {
  value: Span
  onChange: (span: Span) => void
  today: number
  /** Return a reason and that day can’t be part of a range. */
  blocked?: (day: number) => string | undefined
  presets?: string[]
}
type Drag = { kind: 'start' | 'end' | 'move' | 'new'; from: number; was: Span; moved: boolean }

const monthName = (y: number, m: number) => new Date(Date.UTC(y, m, 1)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' })

/** Type it, tap it, or take hold of it: either end, or the middle to move the whole thing. */
export function DateRange({ value, onChange, today, blocked = () => undefined, presets = ['This week', 'Next 7 days', 'This month', 'Next month', 'Last 30 days'] }: Props) {
  const [view, setView] = useState(() => parts(value.start))
  const [turned, setTurned] = useState(0)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [anchor, setAnchor] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [focus, setFocus] = useState(value.start)
  const [why, setWhy] = useState<string | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const moveFocus = useRef(false)
  const keyedAt = useRef(0)
  const [say, region] = useAnnouncer()

  /* Furthest you can stretch from one day toward another before hitting a blocked one. */
  const reach = (from: number, to: number) => {
    const dir = Math.sign(to - from)
    let at = from
    while (at !== to && !blocked(at + dir)) at += dir
    if (at !== to) setWhy(blocked(at + dir) ?? null)
    return at
  }
  const clear = (s: Span) => {
    for (let d = s.start; d <= s.end; d++) {
      const reason = blocked(d)
      if (reason) return `${show(d)}: ${reason}`
    }
    return null
  }
  const span = (a: number, b: number): Span => ({ start: Math.min(a, b), end: Math.max(a, b) })
  const typed = draft === null ? null : parseSpan(draft, today)
  const typedBlock = typed && clear(typed)
  /* What the calendar shows now: what you're typing, what a second click would pick, or the value. */
  const shown = typed && !typedBlock ? typed : anchor !== null ? span(anchor, hover === null ? anchor : reachQuiet(anchor, hover)) : value
  function reachQuiet(from: number, to: number) {
    const dir = Math.sign(to - from)
    let at = from
    while (at !== to && !blocked(at + dir)) at += dir
    return at
  }
  const held = drag?.moved || anchor !== null
  const days = shown.end - shown.start + 1

  const look = (day: number) => {
    const p = parts(day)
    const first = view.y * 12 + view.m
    const want = p.y * 12 + p.m
    const two = grid.current ? grid.current.clientWidth > 520 : true
    if (want >= first && want <= first + (two ? 1 : 0)) return
    turn(want < first ? want - first : want - first - (two ? 1 : 0))
  }
  const turn = (by: number) => {
    setTurned(Math.sign(by))
    setView((v) => parts(toDay(v.y, v.m + by, 1)))
  }
  const commit = (s: Span, tell = true) => {
    setAnchor(null)
    setHover(null)
    onChange(s)
    if (tell) say(`${showSpan(s, today)}, ${plural(s.end - s.start + 1, 'day')}`)
  }

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    grid.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus()
  }, [focus, view])
  useEffect(() => {
    if (!why) return
    const t = setTimeout(() => setWhy(null), 3000)
    return () => clearTimeout(t)
  }, [why])
  useEffect(() => {
    if (!drag && anchor === null) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (drag) onChange(drag.was)
      setDrag(null)
      setAnchor(null)
      setHover(null)
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [drag, anchor, onChange])

  const dayAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-day]')
    return el && grid.current?.contains(el) ? Number(el.dataset.day) : null
  }
  const press = (day: number, e: React.PointerEvent) => {
    if (e.button !== 0) return
    setWhy(blocked(day) ? `${show(day)}: ${blocked(day)}` : null)
    if (blocked(day)) return
    const inside = day > value.start && day < value.end
    const kind = anchor !== null ? 'new' : day === value.start && value.start !== value.end ? 'start' : day === value.end && value.start !== value.end ? 'end' : inside ? 'move' : 'new'
    grid.current?.setPointerCapture(e.pointerId)
    setFocus(day)
    setDrag({ kind, from: day, was: value, moved: false })
  }
  const pull = (e: React.PointerEvent) => {
    const day = dayAt(e.clientX, e.clientY)
    if (day === null) return
    if (!drag) {
      if (e.pointerType !== 'touch' && anchor !== null) setHover(day)
      return
    }
    if (day === drag.from && !drag.moved) return
    if (!drag.moved) {
      setAnchor(null)
      setDrag({ ...drag, moved: true })
    }
    const { was, from, kind } = drag
    let next = value
    if (kind === 'new') next = span(from, reach(from, day))
    else if (kind === 'start') next = span(was.end, reach(was.end, day))
    else if (kind === 'end') next = span(was.start, reach(was.start, day))
    else {
      const to = { start: was.start + day - from, end: was.end + day - from }
      const stop = clear(to)
      if (stop) setWhy(stop)
      else next = to
    }
    if (next.start !== value.start || next.end !== value.end) onChange(next)
  }
  const drop = () => {
    if (!drag) return
    const { from, moved } = drag
    setDrag(null)
    if (moved) return say(`${showSpan(value, today)}, ${plural(value.end - value.start + 1, 'day')}`)
    pick(from)
  }
  const pick = (day: number) => {
    if (blocked(day)) return setWhy(`${show(day)}: ${blocked(day)}`)
    if (anchor === null) {
      setAnchor(day)
      setHover(day)
      say(`From ${show(day, { weekday: true })}. Pick the last day`)
    } else commit(span(anchor, reach(anchor, day)))
  }
  const keys = (e: React.KeyboardEvent) => {
    const { w } = parts(focus)
    const by: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -w, End: 6 - w }
    const to = e.key in by ? focus + by[e.key] : e.key === 'PageUp' ? addMonths(focus, -1) : e.key === 'PageDown' ? addMonths(focus, 1) : null
    if (to !== null) {
      e.preventDefault()
      moveFocus.current = true
      if (e.shiftKey && anchor === null) {
        /* Shift stretches whichever end you're on. */
        const other = focus === value.start ? value.end : value.start
        commit(span(other, reach(other, to)), false)
      } else if (anchor !== null) setHover(to)
      setFocus(to)
      look(to)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      keyedAt.current = performance.now()
      setWhy(null)
      pick(focus)
    }
  }

  const note = why ?? (draft !== null && draft.trim() ? (typedBlock ?? (typed ? `Enter to use ${showSpan(typed, today)}` : 'Try “jan 12 to 20” or “next week”')) : anchor !== null ? `From ${show(anchor, { weekday: true })}. Now the last day` : `${show(shown.start, { weekday: true })} to ${show(shown.end, { weekday: true })}`)
  const visible = [view, parts(toDay(view.y, view.m + 1, 1))]

  return (
    <Kit>
      <section aria-label="Date range" className="@container w-full max-w-[716px] overflow-hidden rounded-2xl bg-surface shadow-1">
        <div className="flex items-center gap-3 border-b border-line p-3 pr-5">
          <input
            ref={field}
            aria-label="Date range"
            aria-invalid={(draft !== null && !!draft.trim() && !typed) || undefined}
            spellCheck={false}
            autoComplete="off"
            value={draft ?? showSpan(shown, today)}
            onFocus={(e) => { setDraft(showSpan(value, today)); const el = e.currentTarget; requestAnimationFrame(() => el.select()) }}
            onChange={(e) => {
              setDraft(e.target.value)
              const s = parseSpan(e.target.value, today)
              if (s) look(s.start)
            }}
            onBlur={() => { if (typed && !typedBlock) commit(typed); setDraft(null) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (typed && !typedBlock) e.currentTarget.blur() }
              if (e.key === 'Escape') { setDraft(null); look(value.start); const el = e.currentTarget; setTimeout(() => el.blur()) }
            }}
            className={cn('h-9 min-w-0 flex-1 rounded-lg px-2.5 text-[15px] font-medium outline-none hover:bg-hover focus:bg-surface focus:shadow-[0_0_0_1.5px_var(--ink)]', held && 'bg-live text-live-ink hover:bg-live')}
          />
          <span className="shrink-0 text-ink-2"><RollingNumber value={String(days)} instant={held} className="font-semibold text-ink" /> {days === 1 ? 'day' : 'days'}</span>
        </div>

        <div className="flex @max-[560px]:flex-col-reverse">
          <ul className="flex w-36 shrink-0 flex-col gap-0.5 border-r border-line p-2 @max-[560px]:w-full @max-[560px]:flex-row @max-[560px]:overflow-x-auto @max-[560px]:border-t @max-[560px]:border-r-0">
            {presets.map((p) => {
              const s = parseSpan(p, today)!
              const on = s.start === value.start && s.end === value.end
              const stop = clear(s)
              return (
                <li key={p}>
                  <button type="button" aria-pressed={on} title={stop ?? undefined} aria-disabled={!!stop || undefined} onClick={() => (stop ? setWhy(stop) : (commit(s), look(s.start)))} className={cn('press h-8 w-full rounded-md px-2.5 text-left whitespace-nowrap', on ? 'bg-press font-medium text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink', stop && 'text-ink-3')}>
                    {p}
                  </button>
                </li>
              )
            })}
          </ul>

          <div className="relative min-w-0 flex-1 p-4 pt-3">
            <div className="absolute inset-x-3 top-3 z-10 flex justify-between">
              <Button size="icon" variant="ghost" aria-label="Previous month" onClick={() => turn(-1)}><ChevronLeft className="size-4" /></Button>
              <Button size="icon" variant="ghost" aria-label="Next month" onClick={() => turn(1)}><ChevronRight className="size-4" /></Button>
            </div>
            <div
              ref={grid}
              role="group"
              aria-label="Calendar"
              onPointerMove={pull}
              onPointerUp={drop}
              onPointerCancel={() => { if (drag?.moved) onChange(drag.was); setDrag(null) }}
              onPointerLeave={() => anchor !== null && !drag && setHover(anchor)}
              onKeyDown={keys}
              className="select-none"
            >
              <motion.div key={`${view.y}-${view.m}`} initial={{ opacity: 0, x: turned * 16 }} animate={{ opacity: 1, x: 0 }} transition={enter} className="flex gap-6">
                {visible.map((v, i) => (
                  <Month key={`${v.y}-${v.m}`} y={v.y} m={v.m} {...{ shown, today, focus, blocked, press }} tap={(day) => { if (performance.now() - keyedAt.current > 400) pick(day) }} live={!!held} moving={drag?.moved ? drag.kind : null} ghost={i === 1 && 'hidden @min-[640px]:block'} tab={i === 0 && !visible.some((x) => { const f = parts(focus); return f.y === x.y && f.m === x.m })} onFocusDay={setFocus} />
                ))}
              </motion.div>
            </div>
          </div>
        </div>

        <div className="flex h-10 items-center border-t border-line bg-sunken px-5 text-[13px]">
          <Swap id={why ? 'why' : draft !== null ? 'typing' : anchor !== null ? 'half' : 'rest'}><span className={cn(why || typedBlock ? 'text-warn' : 'text-ink-2')}>{note}</span></Swap>
        </div>
        {region}
      </section>
    </Kit>
  )
}

type MonthProps = {
  y: number; m: number; shown: Span; today: number; focus: number; live: boolean; moving: Drag['kind'] | null; ghost: string | false; tab: boolean
  blocked: (day: number) => string | undefined
  press: (day: number, e: React.PointerEvent) => void
  /** A click with no press behind it, from a screen reader. */
  tap: (day: number) => void
  onFocusDay: (day: number) => void
}

function Month({ y, m, shown, today, focus, live, moving, ghost, tab, blocked, press, tap, onFocusDay }: MonthProps) {
  const first = toDay(y, m, 1)
  const last = first + monthLength(y, m) - 1
  const lead = parts(first).w
  const weeks = Math.ceil((lead + last - first + 1) / 7)
  return (
    <div className={cn('min-w-0 flex-1', ghost)}>
      <div className="flex h-7 items-center justify-center font-medium">{monthName(y, m)}</div>
      <div aria-hidden className="mt-2 grid grid-cols-7 text-center text-[12px] text-ink-3">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="mt-1 space-y-0.5">
        {Array.from({ length: 6 }, (_, wk) => {
          if (wk >= weeks) return <div key={wk} className="h-9" />
          const monday = first - lead + wk * 7
          const lo = Math.max(first, monday)
          const hi = Math.min(last, monday + 6) + 1
          /* Weeks outside the range keep an empty band parked at the near edge, so it pours in and out. */
          const a = clamp(shown.start, lo, hi)
          const b = clamp(shown.end + 1, lo, hi)
          return (
            <div key={wk} className="relative grid h-9 grid-cols-7">
              <div aria-hidden className={cn('absolute inset-y-0 rounded-[10px] transition-[left,width,background-color] duration-150 ease-out motion-reduce:transition-none', live ? 'bg-live/55' : 'bg-press')} style={{ left: `${((a - monday) / 7) * 100}%`, width: `${((b - a) / 7) * 100}%` }} />
              {Array.from({ length: 7 }, (_, i) => {
                const day = monday + i
                if (day < first || day > last) return <span key={i} />
                const edge = day === shown.start || day === shown.end
                const inside = day > shown.start && day < shown.end
                const off = blocked(day)
                return (
                  <button
                    key={i}
                    type="button"
                    data-day={day}
                    tabIndex={day === focus || (tab && day === first) ? 0 : -1}
                    aria-label={`${show(day, { weekday: true, year: true })}${day === today ? ', today' : ''}${off ? `, ${off}` : ''}`}
                    aria-pressed={edge || inside}
                    aria-disabled={!!off || undefined}
                    title={off}
                    onFocus={() => onFocusDay(day)}
                    onPointerDown={(e) => press(day, e)}
                    onClick={(e) => e.detail === 0 && tap(day)}
                    className={cn(
                      'nums relative grid place-items-center rounded-[10px] transition-[background-color,color,box-shadow] duration-100',
                      edge && (live ? 'bg-live font-semibold text-live-ink shadow-[inset_0_0_0_1.5px_var(--live-line)]' : 'bg-ink font-semibold text-surface'),
                      /* Elsewhere a finger can still scroll the page. */
                      edge || inside ? 'touch-none' : 'touch-pan-y',
                      edge && shown.start !== shown.end && (moving ? 'cursor-grabbing' : 'cursor-ew-resize'),
                      inside && (moving === 'move' ? 'cursor-grabbing' : 'cursor-grab'),
                      !edge && !inside && !off && 'hover:bg-hover',
                      off && 'cursor-not-allowed text-ink-3 line-through decoration-ink-3/50',
                    )}
                  >
                    {parts(day).d}
                    {day === today && <span aria-hidden className={cn('absolute bottom-1 size-1 rounded-full', edge && !live ? 'bg-surface' : 'bg-ink')} />}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
