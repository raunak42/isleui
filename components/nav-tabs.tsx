'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type WaterTab = { id: string; label: string; count?: number; panel: ReactNode }

type Props = {
  tabs: WaterTab[]
  /** Names the tab list for screen readers. */
  label: string
  value?: string
  defaultValue?: string
  onChange?: (id: string) => void
}

/* Two edges on two springs: the edge in front pulls, the one behind follows, so the drop stretches as it travels and gathers when it lands. Both are critically damped, so it never overshoots the tab. */
const FRONT = 620
const BACK = 210
/* The water inside is the only thing allowed to wobble. About two sloshes a second, settling in roughly one. */
const SLOSH = 2 * Math.PI * 2.1
const SLOSH_DAMP = 0.16
const PUSH = 0.00105

type Sim = { l: number; r: number; vl: number; vr: number; tl: number; tr: number; tilt: number; vt: number; lean: number; phase: number; h: number }

export function NavTabs({ tabs, label, value, defaultValue, onChange }: Props) {
  const [own, setOwn] = useState(defaultValue ?? tabs[0]?.id)
  const current = value ?? own
  const index = Math.max(0, tabs.findIndex((t) => t.id === current))
  const [from, setFrom] = useState(index)
  const still = useStill()
  const uid = useId()

  const list = useRef<HTMLDivElement>(null)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const drop = useRef<HTMLSpanElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const water = useRef<SVGPathElement>(null)
  const shine = useRef<SVGPathElement>(null)
  const sim = useRef<Sim | null>(null)
  const frame = useRef(0)

  const draw = useCallback(() => {
    const s = sim.current
    if (!s || !drop.current || !svg.current || !water.current || !shine.current) return
    const w = Math.max(1, s.r - s.l)
    const h = s.h
    drop.current.style.transform = `translate3d(${s.l}px,0,0)`
    drop.current.style.width = `${w}px`
    svg.current.setAttribute('viewBox', `0 0 ${w} ${h}`)
    /* Resting level sits a third of the way down, so most of the label reads against water. */
    const level = h * 0.34
    const ripple = Math.min(2.4, Math.abs(s.vt) * 2.2)
    let top = ''
    for (let i = 0; i <= 40; i++) {
      const x = (w * i) / 40
      /* The meniscus: water climbs a little where it meets the glass. */
      const wall = -1.6 * (Math.exp(-x / 5) + Math.exp(-(w - x) / 5))
      const y = level + s.tilt * (x - w / 2) + ripple * Math.sin((x / w) * Math.PI * 2.4 + s.phase) + wall
      top += `${top ? 'L' : 'M'}${x.toFixed(2)} ${Math.min(h - 4, Math.max(2, y)).toFixed(2)}`
    }
    shine.current.setAttribute('d', top)
    water.current.setAttribute('d', `${top}L${w} ${h}L0 ${h}Z`)
    /* Each label darkens as the water reaches it, rather than all at once on click. */
    buttons.current.forEach((b) => {
      if (!b) return
      const wet = Math.max(0, Math.min(s.r, b.offsetLeft + b.offsetWidth) - Math.max(s.l, b.offsetLeft)) / Math.max(1, Math.max(b.offsetWidth, w))
      b.style.setProperty('--wet', `${Math.round(wet * 100)}%`)
    })
  }, [])

  const measure = useCallback((i: number) => {
    const b = buttons.current[i]
    if (!b) return null
    return { l: b.offsetLeft, r: b.offsetLeft + b.offsetWidth, h: b.offsetHeight }
  }, [])

  const run = useCallback(() => {
    if (frame.current) return
    let last = performance.now()
    const tick = (now: number) => {
      const s = sim.current
      if (!s) return
      /* Long frames (a busy tab, a stall) are cut into small steps, so the springs never explode. */
      let dt = Math.min(0.05, (now - last) / 1000)
      last = now
      while (dt > 0) {
        const step = Math.min(dt, 1 / 240)
        dt -= step
        const right = (s.tl + s.tr) / 2 > (s.l + s.r) / 2
        const kl = right ? BACK : FRONT
        const kr = right ? FRONT : BACK
        const al = kl * (s.tl - s.l) - 2 * Math.sqrt(kl) * s.vl
        const ar = kr * (s.tr - s.r) - 2 * Math.sqrt(kr) * s.vr
        s.vl += al * step
        s.vr += ar * step
        s.l += s.vl * step
        s.r += s.vr * step
        /* The glass speeds up to the right, so the water is left behind and piles up on the left. */
        const push = ((al + ar) / 2) * PUSH
        const at = -SLOSH * SLOSH * (s.tilt - s.lean) - 2 * SLOSH_DAMP * SLOSH * s.vt + push
        s.vt += at * step
        s.tilt = Math.max(-0.3, Math.min(0.3, s.tilt + s.vt * step))
        s.phase += step * (4 + Math.abs(s.vl + s.vr) * 0.01)
      }
      draw()
      const calm =
        Math.abs(s.tl - s.l) < 0.15 && Math.abs(s.tr - s.r) < 0.15 && Math.abs(s.vl) + Math.abs(s.vr) < 0.3 && Math.abs(s.tilt - s.lean) < 0.0015 && Math.abs(s.vt) < 0.004
      if (calm) {
        Object.assign(s, { l: s.tl, r: s.tr, vl: 0, vr: 0, tilt: s.lean, vt: 0 })
        draw()
        frame.current = 0
        return
      }
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }, [draw])

  /* Puts the drop where it belongs. From nowhere, on resize, or with motion off, it's simply there. */
  const settle = useCallback(
    (i: number, instant: boolean) => {
      const m = measure(i)
      if (!m) return
      const s = sim.current
      if (!s || instant) {
        if (frame.current) cancelAnimationFrame(frame.current)
        frame.current = 0
        sim.current = { l: m.l, r: m.r, vl: 0, vr: 0, tl: m.l, tr: m.r, tilt: s?.lean ?? 0, vt: 0, lean: s?.lean ?? 0, phase: s?.phase ?? 0, h: m.h }
        draw()
        return
      }
      Object.assign(s, { tl: m.l, tr: m.r, h: m.h })
      run()
    },
    [draw, measure, run],
  )

  useLayoutEffect(() => settle(index, still || !sim.current), [index, still, settle])
  const at = useRef(index)
  at.current = index
  useEffect(() => {
    const el = list.current
    if (!el) return
    /* Only a real change of size jumps the drop. The observer's first report is just the size it started with. */
    let size = ''
    const ro = new ResizeObserver(([e]) => {
      const next = `${Math.round(e.contentRect.width)}x${Math.round(e.contentRect.height)}`
      if (size && next !== size) settle(at.current, true)
      size = next
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [settle])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  /* The water leans a touch toward the tab you're pointing at, as if it wants to go there. */
  const lean = (to: number | null) => {
    const s = sim.current
    if (!s || still) return
    s.lean = to === null || to === index ? 0 : to > index ? -0.1 : 0.1
    run()
  }

  const pick = (i: number, focus = false) => {
    const t = tabs[i]
    if (!t) return
    if (focus) buttons.current[i]?.focus()
    if (t.id === current) return
    setFrom(index)
    if (sim.current) sim.current.lean = 0
    setOwn(t.id)
    onChange?.(t.id)
  }

  const onKey = (e: React.KeyboardEvent) => {
    const n = tabs.length
    const to = e.key === 'ArrowRight' ? (index + 1) % n : e.key === 'ArrowLeft' ? (index - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    pick(to, true)
  }

  const dir = index >= from ? 1 : -1
  const active = tabs[index]

  return (
    <Kit>
      <div className="w-full min-w-0">
        <div className="-mx-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div
            ref={list}
            role="tablist"
            aria-label={label}
            onKeyDown={onKey}
            onPointerLeave={() => lean(null)}
            className="relative inline-flex min-w-max rounded-full bg-sunken p-1 shadow-[inset_0_1px_2px_oklch(0_0_0/0.06),inset_0_0_0_1px_var(--line)]"
          >
            <span
              ref={drop}
              aria-hidden
              className="nav-water pointer-events-none absolute top-1 left-0 h-[calc(100%-8px)] overflow-hidden rounded-full will-change-transform"
            >
              <svg ref={svg} className="absolute inset-0 size-full" preserveAspectRatio="none">
                <defs>
                  <linearGradient id={`${uid}-w`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="var(--nw-top)" />
                    <stop offset="1" stopColor="var(--nw-deep)" />
                  </linearGradient>
                </defs>
                <path ref={water} fill={`url(#${uid}-w)`} />
                <path ref={shine} fill="none" stroke="var(--nw-shine)" strokeWidth="1.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </span>
            {tabs.map((t, i) => {
              const on = i === index
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    buttons.current[i] = el
                  }}
                  role="tab"
                  id={`${uid}-t-${t.id}`}
                  aria-selected={on}
                  aria-controls={`${uid}-p-${t.id}`}
                  tabIndex={on ? 0 : -1}
                  onClick={() => pick(i)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && lean(i)}
                  className={cn(
                    'relative z-10 flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium whitespace-nowrap select-none sm:px-4',
                    'text-[color-mix(in_oklab,var(--nw-ink)_var(--wet,0%),var(--dry))] [--dry:var(--ink-2)] [--dry-2:var(--ink-3)] focus-visible:outline-offset-0',
                    !on && 'transition-[--dry] duration-150 ease-out hover:[--dry:var(--ink)]',
                  )}
                >
                  {t.label}
                  {t.count !== undefined && (
                    <span className="nums hidden text-[12px] text-[color-mix(in_oklab,var(--nw-ink-2)_var(--wet,0%),var(--dry-2))] sm:inline">{t.count}</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative mt-4 grid">
          <AnimatePresence initial={false} custom={dir}>
            {active && (
              <motion.div
                key={active.id}
                role="tabpanel"
                id={`${uid}-p-${active.id}`}
                aria-labelledby={`${uid}-t-${active.id}`}
                tabIndex={0}
                custom={dir}
                variants={{
                  in: (d: number) => ({ opacity: 0, x: still ? 0 : d * 10 }),
                  /* A handover, never a double exposure: the old list is gone in 90ms, and the new one starts 70ms in. */
                  at: { opacity: 1, x: 0, transition: { ...enter, duration: 0.24, delay: 0.07 } },
                  out: (d: number) => ({ opacity: 0, x: still ? 0 : d * -6, transition: { ...exit, duration: 0.09 } }),
                }}
                initial="in"
                animate="at"
                exit="out"
                className="rounded-xl outline-offset-4 [grid-area:1/1]"
              >
                {active.panel}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <style>{css}</style>
    </Kit>
  )
}

/* The water's own colors. Shallow aquamarine by day; at night it deepens and the label lightens with it. */
const css = `
@property --dry { syntax: '<color>'; inherits: true; initial-value: transparent; }
.isle .nav-water { --nw-top: oklch(0.93 0.05 182); --nw-deep: oklch(0.85 0.075 192); --nw-shine: oklch(1 0 0 / 0.9);
  background: oklch(0.97 0.018 190 / 0.9);
  box-shadow: 0 1px 2px oklch(0.45 0.06 200 / 0.14), 0 4px 12px -4px oklch(0.5 0.08 200 / 0.28), inset 0 0 0 1px oklch(0.6 0.06 195 / 0.16), inset 0 1px 0 oklch(1 0 0 / 0.9); }
.isle { --nw-ink: oklch(0.27 0.05 215); --nw-ink-2: oklch(0.42 0.05 210); }
.isle[data-theme='dark'], [data-theme='dark'] .isle:not([data-theme='light']), .dark .isle:not([data-theme='light']) { --nw-ink: oklch(0.97 0.02 190); --nw-ink-2: oklch(0.85 0.04 190); }
.isle[data-theme='dark'] .nav-water, [data-theme='dark'] .isle:not([data-theme='light']) .nav-water, .dark .isle:not([data-theme='light']) .nav-water {
  --nw-top: oklch(0.52 0.075 188); --nw-deep: oklch(0.4 0.07 205); --nw-shine: oklch(0.9 0.06 185 / 0.75);
  background: oklch(0.3 0.03 200 / 0.9);
  box-shadow: 0 1px 2px oklch(0 0 0 / 0.4), 0 6px 14px -6px oklch(0.1 0.05 200 / 0.7), inset 0 0 0 1px oklch(0.8 0.06 190 / 0.14), inset 0 1px 0 oklch(1 0 0 / 0.12); }
`
