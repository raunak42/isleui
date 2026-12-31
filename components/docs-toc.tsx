'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronDown, CornerDownRight } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { highlight, type Lang } from './lib/docs-tokens'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type DocSection = { id: string; title: string; blocks: (string | { code: string; lang: Lang })[] }
type Props = {
  /** Where the reading position is kept between visits. Use one per page. */
  doc: string
  eyebrow?: string
  title: string
  sections: DocSection[]
  /** Height of the reading pane. */
  height?: number
}

const WPM = 200
const water = 'color-mix(in oklab, var(--info) 55%, var(--ok))'
const mins = (words: number) => Math.max(1, Math.round(words / WPM))
const WIDE = '(min-width: 768px)'
const watchWide = (tell: () => void) => { const m = matchMedia(WIDE); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell) }
/* The list lives in one place at a time, the side column or the phone bar, so the thread measures the one you can see. */
const useWide = () => useSyncExternalStore(watchWide, () => matchMedia(WIDE).matches, () => true)

/**
 * A docs page whose contents column tells you three honest things: which sections are on your screen right now
 * (a dark bracket on the thread), how much you've actually read (water filling the thread, which stays when you
 * scroll back up to check something), and how many minutes are left, section by section. Come back tomorrow
 * and it offers to take you to where you stopped, without jumping there on its own.
 */
export function DocsToc({ doc, eyebrow, title, sections, height = 620 }: Props) {
  const pane = useRef<HTMLDivElement>(null)
  const heads = useRef<(HTMLElement | null)[]>([])
  const rows = useRef<(HTMLLIElement | null)[]>([])
  const still = useStill()
  const id = useId()
  const KEY = `isle:toc:${doc}`
  const [words, setWords] = useState<number[]>(() => sections.map(() => 0))
  /* How far each section has been read, 0 to 1. Only ever goes up. */
  const [read, setRead] = useState<number[]>(() => sections.map(() => 0))
  const [view, setView] = useState<{ from: number; to: number; first: number }>({ from: 0, to: 0, first: 0 })
  const [rowBox, setRowBox] = useState<{ top: number; h: number }[]>([])
  const [resume, setResume] = useState<{ at: number; section: number } | null>(null)
  const [open, setOpen] = useState(false)
  const wide = useWide()
  const pace = useRef({ top: 0, t: 0 })
  /* True while a contents link is carrying the page somewhere, until the scrolling stops. */
  const jumping = useRef(false)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)
  /* Where you are and what you've read, kept for next time. */
  const at = useRef(0)
  const target = useRef(0)

  /* Where each section starts and ends inside the pane, in pixels. */
  const spans = useCallback(() => {
    const p = pane.current
    if (!p) return []
    return sections.map((_, i) => {
      const top = heads.current[i]?.offsetTop ?? 0
      const next = heads.current[i + 1]?.offsetTop ?? p.scrollHeight
      return { top, bottom: next }
    })
  }, [sections])

  const measure = useCallback(() => {
    const p = pane.current
    if (!p) return
    const s = spans()
    const top = p.scrollTop, bottom = top + p.clientHeight
    const end = p.scrollHeight - p.clientHeight
    /*
      Reading moves forward only from where you left off in each section, and only while that point is on your
      screen, as it passes a line a third of the way down. So a section you jumped or flung past stays unread,
      even if you scroll slowly afterwards. At the very end the last lines count too, since they never reach the line.
    */
    const t = performance.now(), last = pace.current
    const speed = Math.abs(top - last.top) / Math.max(1, t - last.t) * 1000
    pace.current = { top, t }
    if (!jumping.current && top > last.top && speed < 2400) {
      const reach = top >= end - 2 ? Infinity : top + p.clientHeight * 0.3
      setRead((was) => {
        const next = was.map((r, i) => {
          const { top: a, bottom: b } = s[i], f = a + r * (b - a)
          if (f < last.top - 8 || reach <= f) return r
          return Math.max(r, Math.min(1, (Math.min(b, reach) - a) / (b - a)))
        })
        return next.some((r, i) => r !== was[i]) ? next : was
      })
    }
    const pos = (y: number) => {
      const i = Math.max(0, s.findIndex((x) => y < x.bottom))
      const k = i < 0 ? s.length - 1 : i
      return k + Math.min(1, Math.max(0, (y - s[k].top) / (s[k].bottom - s[k].top)))
    }
    const from = pos(top), to = pos(bottom - 1)
    setView({ from, to, first: Math.min(sections.length - 1, Math.floor(from + 0.08)) })
    if (top > 120) at.current = Math.round(top)
  }, [spans, sections.length, KEY])

  useLayoutEffect(() => {
    setWords(heads.current.map((h, i) => {
      let n = 0, el: Element | null | undefined = h?.parentElement
      if (el) n = (el.textContent ?? '').split(/\s+/).filter(Boolean).length
      return n || sections[i].blocks.join(' ').split(/\s+/).length
    }))
    const boxes = () => setRowBox(rows.current.map((r) => ({ top: r?.offsetTop ?? 0, h: r?.offsetHeight ?? 0 })))
    boxes()
    const ro = new ResizeObserver(() => { boxes(); measure() })
    rows.current.forEach((r) => r && ro.observe(r))
    if (pane.current) ro.observe(pane.current)
    return () => ro.disconnect()
  }, [sections, measure, open, wide])

  useEffect(() => {
    const p = pane.current
    if (!p) return
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf); raf = requestAnimationFrame(measure)
      if (!jumping.current) return
      const land = () => { jumping.current = false; pace.current = { top: p.scrollTop, t: performance.now() } }
      clearTimeout(settle.current)
      /* The jump is over when it arrives, or when the page stops moving short of it. */
      if (Math.abs(p.scrollTop - target.current) < 0.5) land()
      else settle.current = setTimeout(land, 160)
    }
    p.addEventListener('scroll', on, { passive: true })
    measure()
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at: number; read: number[] } | null
      if (saved?.read?.length === sections.length) setRead(saved.read)
      if (saved && saved.at > 120) {
        const s = spans()
        setResume({ at: saved.at, section: Math.max(0, s.findIndex((x) => saved.at < x.bottom)) })
        at.current = saved.at
      }
    } catch { /* private mode */ }
    return () => { p.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [measure, spans, KEY, sections.length])

  useEffect(() => {
    const t = setTimeout(() => { try { if (at.current > 120 || read.some((r) => r > 0)) localStorage.setItem(KEY, JSON.stringify({ at: at.current, read })) } catch { /* private mode */ } }, 250)
    return () => clearTimeout(t)
  }, [read, view, KEY])

  const go = (i: number) => {
    const p = pane.current, h = heads.current[i]
    if (!p || !h) return
    target.current = Math.min(p.scrollHeight - p.clientHeight, Math.max(0, h.offsetTop - 20))
    jumping.current = Math.abs(p.scrollTop - target.current) > 2
    p.scrollTo({ top: target.current, behavior: still ? 'auto' : 'smooth' })
    h.focus({ preventScroll: true })
    setOpen(false)
  }
  const pickUp = () => {
    if (!resume || !pane.current) return
    target.current = resume.at
    jumping.current = Math.abs(pane.current.scrollTop - resume.at) > 2
    pane.current.scrollTo({ top: resume.at, behavior: still ? 'auto' : 'smooth' })
    heads.current[resume.section]?.focus({ preventScroll: true })
    setResume(null)
  }

  const left = sections.reduce((m, _, i) => m + words[i] * (1 - read[i]), 0)
  const total = words.reduce((a, b) => a + b, 0)
  const done = read.every((r) => r > 0.98)
  const progress = total ? 1 - left / total : 0
  /* Map a reading position (section index plus fraction) onto the thread beside the list. */
  const y = (p: number) => {
    const i = Math.min(rowBox.length - 1, Math.floor(p)), b = rowBox[i]
    return b ? b.top + Math.min(1, p - i) * b.h : 0 /* past the last row, its bottom edge */
  }

  const list = (
    <ol className="relative">
      {/* What's on your screen now: a soft band behind those rows, moving with the page. */}
      {rowBox.length > 0 && (
        <motion.span
          aria-hidden
          className="absolute right-0 left-3 rounded-[10px] bg-[color-mix(in_oklab,var(--ink)_5.5%,transparent)] shadow-[inset_0_0_0_1px_var(--line)]"
          initial={false}
          animate={{ top: y(Math.floor(view.from)), height: Math.max(16, y(Math.min(rowBox.length, Math.floor(view.to - 0.001) + 1)) - y(Math.floor(view.from))) }}
          transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.2, bounce: 0 }}
        />
      )}
      {sections.map((s, i) => {
        const r = read[i], finished = r > 0.98, here = i >= Math.floor(view.from) && i <= Math.floor(view.to - 0.001)
        const m = Math.ceil((words[i] * (1 - r)) / WPM)
        return (
          <li key={s.id} ref={(el) => { rows.current[i] = el }} className="relative pl-4">
            <span aria-hidden className="absolute top-0 bottom-0 left-px w-px bg-line-2" />
            {/* The water: how much of this section you've read. It stays when you scroll back up. */}
            <span aria-hidden className={cn('absolute top-0 left-0 w-[3px] transition-[height] duration-300 ease-[var(--ease-out)]', i === 0 && 'rounded-t-full', r < 1 && 'rounded-b-full')} style={{ height: `${r * 100}%`, background: water, boxShadow: `0 0 8px color-mix(in oklab, ${water} 45%, transparent)` }} />
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === view.first ? 'location' : undefined}
              className={cn('press group/row relative flex w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left text-[13.5px] leading-5 transition-colors duration-200 hover:bg-hover [--press-to:0.985]', here ? 'text-ink' : finished ? 'text-ink-2' : 'text-ink-3 hover:text-ink-2')}
            >
              <span className={cn('min-w-0 flex-1', here && 'font-medium')}>{s.title}</span>
              <span className="nums shrink-0 text-[12px] text-ink-3">
                {finished ? <Check aria-label="Read" className="inline size-3.5 text-ok" strokeWidth={2.5} /> : <span aria-label={`${m} minute${m === 1 ? '' : 's'} left`}>{m}m</span>}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )

  const summary = (
    <span className="nums text-[13px] text-ink-2">
      {done ? 'All read' : `${mins(left)} min left`}
      <span className="text-ink-3"> · {Math.round(progress * 100)}%</span>
    </span>
  )

  return (
    <Kit>
      <section aria-labelledby={`${id}-t`} className="grid w-full max-w-[1000px] grid-cols-1 overflow-hidden rounded-[28px] bg-surface shadow-1 md:grid-cols-[minmax(0,1fr)_252px]">
        <div className="relative min-w-0">
          {/* On a phone the contents fold into a bar at the top of the page. */}
          {!wide && <div className="absolute inset-x-0 top-0 z-20">
            <div className="border-b border-line bg-surface/92 backdrop-blur-md">
              <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={`${id}-m`} className="flex h-12 w-full items-center gap-3 px-5 text-left">
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{sections[view.first]?.title}</span>
                {summary}
                <ChevronDown aria-hidden className={cn('size-4 text-ink-3 transition-transform duration-200', open && 'rotate-180')} />
              </button>
              <AnimatePresence initial={false}>
                {open && <Fold><nav id={`${id}-m`} aria-label="On this page" className="px-4 pb-3">{list}</nav></Fold>}
              </AnimatePresence>
              <span aria-hidden className="absolute bottom-0 left-0 h-[2px] rounded-full transition-[width] duration-300" style={{ width: `${progress * 100}%`, background: water }} />
            </div>
          </div>}

          <div ref={pane} tabIndex={0} aria-label={`${title}, reading pane`} className="overflow-y-auto overscroll-contain outline-offset-[-3px] [scrollbar-width:thin]" style={{ height }}>
            <article className="mx-auto max-w-[620px] px-5 pt-20 sm:px-9 md:pt-10" style={{ paddingBottom: height * 0.45 }}>
              {eyebrow && <p className="text-[13px] text-ink-3">{eyebrow}</p>}
              <h2 id={`${id}-t`} className="mt-1.5 text-[clamp(26px,3.4vw,34px)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">{title}</h2>
              <p className="nums mt-2 text-[13px] text-ink-3">{mins(total)} minute read</p>
              {sections.map((s, i) => (
                <div key={s.id} className="mt-10 first-of-type:mt-8">
                  <h3 ref={(el) => { heads.current[i] = el }} id={`${id}-${s.id}`} tabIndex={-1} className="scroll-mt-6 text-[19px] leading-7 font-semibold tracking-[-0.012em] outline-none">{s.title}</h3>
                  {s.blocks.map((b, k) => typeof b === 'string'
                    ? <p key={k} className="mt-3 text-[15px] leading-[26px] text-pretty text-ink-2"><Inline text={b} /></p>
                    : (
                      <pre key={k} className="mt-4 overflow-x-auto rounded-2xl bg-sunken px-4 py-3.5 font-mono text-[13px] leading-[22px] shadow-[inset_0_0_0_1px_var(--line)] [scrollbar-width:thin]">
                        <code>{b.code.split('\n').map((l, j) => <div key={j} className="whitespace-pre">{l ? highlight(l, b.lang) : ' '}</div>)}</code>
                      </pre>
                    ))}
                </div>
              ))}
              <p className="mt-12 border-t border-line pt-5 text-[13px] text-ink-3">That’s the whole page.</p>
            </article>
          </div>

          <AnimatePresence>
            {resume && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { ...enter, delay: 0.2 } }}
                exit={{ opacity: 0, y: 4, transition: exit }}
                className="absolute inset-x-0 bottom-5 z-10 flex justify-center px-4"
              >
                <div className="flex max-w-full min-w-0 items-center gap-1 rounded-full bg-raised p-1 shadow-2 sm:pl-4">
                  <span className="hidden truncate text-[13px] text-ink-2 sm:block">You stopped in <span className="text-ink">{sections[resume.section]?.title}</span></span>
                  <button type="button" onClick={pickUp} className="press flex h-8 min-w-0 items-center gap-1.5 truncate rounded-full bg-ink sm:ml-2 px-3.5 text-[13px] font-medium text-surface hover:bg-ink/88">
                    <CornerDownRight aria-hidden className="size-3.5" /><span className="sm:hidden">Back to {sections[resume.section]?.title}</span><span className="hidden sm:inline">Pick up there</span>
                  </button>
                  <button type="button" onClick={() => setResume(null)} className="press h-8 shrink-0 rounded-full px-3 text-[13px] text-ink-3 hover:bg-hover hover:text-ink">Not now</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {wide && <nav aria-label="On this page" className="min-w-0 border-l border-line bg-sunken/60 px-5 pt-10 pb-6">
          <p className="text-[12.5px] font-medium text-ink-3">On this page</p>
          <p className="mt-1">{summary}</p>
          <div className="mt-5 -ml-0.5">{list}</div>
        </nav>}
      </section>
    </Kit>
  )
}

function Inline({ text }: { text: string }) {
  return text.split('`').map((p, i) => i % 2
    ? <code key={i} className="rounded-[5px] bg-sunken px-[5px] py-px font-mono text-[13px] text-ink shadow-[inset_0_0_0_1px_var(--line)]">{p}</code>
    : <Fragment key={i}>{p}</Fragment>)
}
