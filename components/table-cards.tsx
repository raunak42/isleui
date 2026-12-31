'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, AnimatePresence, motion, useMotionValue, type Transition } from 'motion/react'
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Popover } from './ui/popover'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type Stage = 'applied' | 'screen' | 'interview' | 'offer' | 'hired'
export type Candidate = {
  id: string
  name: string
  email: string
  role: string
  stage: Stage
  /** Out of 5, from the interviewers. */
  score: number
  city: string
  /** Days since they applied. */
  applied: number
  /** Thousands a year. */
  ask: number
  owner: string
}
type Key = 'name' | 'role' | 'stage' | 'score' | 'city' | 'applied' | 'ask' | 'owner'
type Mode = 'wide' | 'mid' | 'cards'
type Props = { title: string; people: Candidate[] }

const STAGES: Stage[] = ['applied', 'screen', 'interview', 'offer', 'hired']
const STAGE: Record<Stage, string> = { applied: 'Applied', screen: 'Phone screen', interview: 'Interviews', offer: 'Offer out', hired: 'Hired' }
const LABEL: Record<Key, string> = { name: 'Name', role: 'Role', stage: 'Stage', score: 'Score', city: 'Based in', applied: 'Applied', ask: 'Asking', owner: 'Recruiter' }
const HEIGHT: Record<Mode, number> = { wide: 60, mid: 68, cards: 266 }
/* Where each layout starts, measured on the list itself rather than the window, so it works in a sidebar as well as on a phone. */
const modeFor = (w: number): Mode => (w >= 800 ? 'wide' : w >= 520 ? 'mid' : 'cards')
const ago = (d: number) => (d === 0 ? 'Today' : d === 1 ? 'Yesterday' : d < 14 ? `${d} days ago` : `${Math.round(d / 7)} weeks ago`)
const SORTS: { key: Key; label: string; dir: 1 | -1 }[] = [
  { key: 'score', label: 'Score', dir: -1 },
  { key: 'applied', label: 'Newest', dir: 1 },
  { key: 'stage', label: 'Stage', dir: -1 },
  { key: 'ask', label: 'Asking', dir: -1 },
  { key: 'name', label: 'Name', dir: 1 },
]

/**
 * One list that is a table when there's room and a stack of cards when there isn't.
 * Every value travels to its new place instead of being hidden, and your sort and your place in the list come along.
 */
export function TableCards({ title, people }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<Mode>('wide')
  const [morph, setMorph] = useState(false)
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'score', dir: -1 })
  /* Scroll position, tagged with the layout it was read in. Right after a change we already know where the list will sit, so the rows on screen stay mounted instead of blinking. */
  const [scroll, setScroll] = useState({ y: 0, mode: 'wide' as Mode })
  const [h, setH] = useState(520)
  const still = useStill()
  const [say, region] = useAnnouncer()
  const first = useRef(true)
  const place = useRef(0)
  /* Where the rows were on screen just before a change, so each one can travel from there rather than from its old place in the whole list. */
  const shift = useRef<Shift>({ was: 60, place: 0, rest: 0, at: -1e9 })

  /* Watch our own width. Only crossing a line changes the layout, so dragging is free between them. */
  useLayoutEffect(() => {
    const el = box.current!
    const o = new ResizeObserver(() => {
      const next = modeFor(el.clientWidth)
      setMode((m) => {
        if (m === next) return m
        const st = list.current?.scrollTop ?? 0
        place.current = Math.round(st / HEIGHT[m])
        shift.current = { was: HEIGHT[m], place: place.current, rest: st - place.current * HEIGHT[m], at: performance.now() }
        return next
      })
    })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  useLayoutEffect(() => {
    const el = list.current!
    const o = new ResizeObserver(() => setH(el.clientHeight))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  /* Same first row in view before and after. */
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = list.current
    if (el) {
      el.scrollTop = place.current * HEIGHT[mode]
      setScroll({ y: el.scrollTop, mode })
    }
    setMorph(true)
    say(mode === 'cards' ? 'Shown as cards' : mode === 'mid' ? 'Shown as a compact table' : 'Shown as a table')
    const t = setTimeout(() => setMorph(false), 700)
    return () => clearTimeout(t)
  }, [mode, say])

  const rows = useMemo(() => {
    const by = (c: Candidate) => (sort.key === 'stage' ? STAGES.indexOf(c.stage) : c[sort.key])
    return [...people].sort((a, b) => {
      const x = by(a)
      const y = by(b)
      return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * sort.dir || a.name.localeCompare(b.name)
    })
  }, [people, sort])

  const H = HEIGHT[mode]
  const top = scroll.mode === mode ? scroll.y : place.current * H
  const from = Math.max(0, Math.floor(top / H) - 2)
  const to = Math.min(rows.length, Math.ceil((top + h) / H) + 2)

  const sortBy = (key: Key) => {
    const s = SORTS.find((x) => x.key === key)!
    const next = { key, dir: sort.key === key ? ((sort.dir * -1) as 1 | -1) : s.dir }
    setSort(next)
    say(`Sorted by ${LABEL[key].toLowerCase()}, ${next.dir === s.dir ? 'the usual way' : 'reversed'}`)
  }

  return (
    <Kit>
      <section ref={box} aria-label={title} className="w-full overflow-hidden rounded-2xl bg-surface shadow-1">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 pt-5 pb-4 max-sm:px-4">
          <div className="min-w-0">
            <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.01em]">{title}</h3>
            <p className="nums mt-0.5 text-[13px] text-ink-3">
              {people.length} people · {people.filter((p) => p.stage === 'interview').length} in interviews · {people.filter((p) => p.stage === 'offer').length} offers out
            </p>
          </div>
          <AnimatePresence initial={false}>
            {mode === 'cards' && <SortPicker key="sort" sort={sort} onSort={sortBy} />}
          </AnimatePresence>
        </header>

        <div role="table" aria-label={title} aria-rowcount={rows.length + 1} className="border-t border-line">
          <AnimatePresence initial={false} mode="popLayout">
            {mode !== 'cards' && (
              <motion.div key={mode} role="row" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.12 } }} exit={{ opacity: 0, transition: exit }} className="flex h-9 items-center border-b border-line bg-sunken/50 px-6 text-[12px] font-medium text-ink-3">
                {(mode === 'wide' ? (['name', 'role', 'stage', 'score', 'city', 'applied', 'ask', 'owner'] as Key[]) : (['name', 'stage', 'score', 'ask'] as Key[])).map((k) => (
                  <span key={k} role="columnheader" aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} className={cn(W[mode][k], 'flex items-center', RIGHT.includes(k) && 'justify-end')}>
                    <button type="button" onClick={() => sortBy(k)} className={cn('press -mx-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 hover:bg-hover hover:text-ink', sort.key === k && 'text-ink-2')}>
                      {mode === 'mid' && k === 'name' ? 'Candidate' : LABEL[k]}
                      {sort.key === k && (sort.dir === 1 ? <ArrowUp className="size-3" strokeWidth={2.5} /> : <ArrowDown className="size-3" strokeWidth={2.5} />)}
                    </button>
                  </span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={list} onScroll={(e) => setScroll({ y: e.currentTarget.scrollTop, mode })} className={cn('relative h-[548px] overflow-y-auto overscroll-contain transition-[background-color] duration-500 [scrollbar-width:thin]', mode === 'cards' ? 'bg-sunken' : 'bg-surface')}>
            <div className="relative" style={{ height: rows.length * H + (mode === 'cards' ? 12 : 0) }}>
              {rows.slice(from, to).map((c, k) => (
                <Row key={c.id} c={c} i={from + k} order={Math.max(0, from + k - Math.floor(top / H))} mode={mode} morph={(morph || performance.now() - shift.current.at < 150) && !still} shift={shift.current} />
              ))}
            </div>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}

const RIGHT: Key[] = ['score', 'ask', 'applied']
const W: Record<'wide' | 'mid', Partial<Record<Key, string>>> = {
  wide: { name: 'min-w-0 flex-1', role: 'w-[150px]', stage: 'w-[132px]', score: 'w-[64px]', city: 'w-[96px] pl-5', applied: 'w-[96px]', ask: 'w-[76px]', owner: 'w-[92px] pl-5' },
  mid: { name: 'min-w-0 flex-1', stage: 'w-[128px]', score: 'w-[60px]', ask: 'w-[76px]' },
}

type Shift = { was: number; place: number; rest: number; at: number }

function Row({ c, i, order, mode, morph, shift }: { c: Candidate; i: number; order: number; mode: Mode; morph: boolean; shift: Shift }) {
  const H = HEIGHT[mode]
  const y = useMotionValue(0)
  const tall = useMotionValue(H)
  /* Contents change one after another from the top, a few hundredths of a second apart, so the list unfolds rather than jumping. */
  const lag = morph ? Math.min(order, 9) * 0.035 : 0
  /* Boxes all move as one so they never overlap; only what's inside arrives in turn. */
  const grow: Transition = morph ? { type: 'spring', visualDuration: 0.5, bounce: 0 } : { duration: 0 }
  const v = (children: ReactNode, className?: string) => <span className={cn('block', className)}>{children}</span>
  const name = v(c.name, 'truncate text-[14px] leading-5 font-medium')
  const avatar = <Avatar name={c.name} size={mode === 'cards' ? 36 : 30} />
  const stage = <StageBar stage={c.stage} wide={mode === 'cards'} />
  const score = v(c.score.toFixed(1), cn('nums font-medium', c.score >= 4.3 ? 'text-ok' : 'text-ink'))
  const ask = v('$' + c.ask + 'k', 'nums text-ink')
  const email = v(c.email, 'truncate text-[12.5px] leading-[17px] text-ink-3')
  const city = v(c.city, 'truncate text-ink-2')
  const applied = v(ago(c.applied), 'nums truncate text-ink-2')
  const role = v(c.role, 'truncate text-ink-2')
  const owner = (
    <span className="flex min-w-0 items-center gap-1.5 text-ink-2">
      <Avatar name={c.owner} size={18} />
      <span className="truncate">{c.owner.split(' ')[0]}</span>
    </span>
  )

  const inner =
    mode === 'wide' ? (
      <div className="flex h-full items-center px-6 text-[13.5px]">
        <span aria-hidden className="absolute inset-x-6 bottom-0 h-px bg-line" />
        <span role="cell" className={cn(W.wide.name, 'flex items-center gap-3')}>
          {avatar}
          <span className="min-w-0">
            {name}
            {email}
          </span>
        </span>
        <span role="cell" className={cn(W.wide.role, 'min-w-0 pr-3')}>{role}</span>
        <span role="cell" className={W.wide.stage}>{stage}</span>
        <span role="cell" className={cn(W.wide.score, 'flex justify-end')}>{score}</span>
        <span role="cell" className={cn(W.wide.city, 'min-w-0')}>{city}</span>
        <span role="cell" className={cn(W.wide.applied, 'flex min-w-0 justify-end')}>{applied}</span>
        <span role="cell" className={cn(W.wide.ask, 'flex justify-end')}>{ask}</span>
        <span role="cell" className={cn(W.wide.owner, 'min-w-0')}>{owner}</span>
      </div>
    ) : mode === 'mid' ? (
      <div className="flex h-full items-center px-6 text-[13.5px]">
        <span aria-hidden className="absolute inset-x-6 bottom-0 h-px bg-line" />
        <span role="cell" className={cn(W.mid.name, 'flex items-center gap-3')}>
          {avatar}
          <span className="min-w-0">
            {name}
            {/* The columns that didn't fit fold into this line, in the order they had. */}
            <span className="block truncate text-[12.5px] leading-[17px] text-ink-2">
              {c.role}
              <Dot />
              {c.city}
              <Dot />
              {ago(c.applied)}
              <Dot />
              {c.owner.split(' ')[0]}
            </span>
            <span className="sr-only">{c.email}</span>
          </span>
        </span>
        <span role="cell" className={W.mid.stage}>{stage}</span>
        <span role="cell" className={cn(W.mid.score, 'flex justify-end')}>{score}</span>
        <span role="cell" className={cn(W.mid.ask, 'flex justify-end')}>{ask}</span>
      </div>
    ) : (
      <div className="h-full px-3 pt-3 max-sm:px-2.5">
        <div className="flex h-full flex-col overflow-hidden rounded-[14px] bg-surface p-4 text-[13.5px] shadow-1">
          <div className="flex items-center gap-3">
            {avatar}
            <span role="cell" className="min-w-0 flex-1">
              {name}
              {email}
            </span>
            <span role="cell" className="flex items-baseline gap-1 text-[18px] leading-6">
              {score}
              <span className="text-[12px] text-ink-3">/ 5</span>
            </span>
          </div>
          <span role="cell" className="mt-3.5 block">{stage}</span>
          {/* Label and value, two to a line. Nothing the table had is missing. */}
          <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5">
            {([['role', role], ['ask', ask], ['city', city], ['applied', applied]] as const).map(([k, val]) => (
              <div key={k} role="cell" className="min-w-0">
                <dt className="text-[11.5px] leading-4 text-ink-3">{LABEL[k]}</dt>
                <dd className="mt-0.5 min-w-0">{val}</dd>
              </div>
            ))}
          </dl>
          <div role="cell" className="mt-auto flex items-center justify-between border-t border-line pt-3 text-[12.5px]">
            <span className="text-ink-3">Recruiter</span>
            {owner}
          </div>
        </div>
      </div>
    )

  /* The row's box grows or shrinks to its new height from where it sat on screen; what's inside fades from one arrangement to the next. Nothing is stretched. */
  const fresh = useRef(true)
  useLayoutEffect(() => {
    const born = fresh.current
    fresh.current = false
    if (!morph || performance.now() - shift.at > 150) {
      y.jump(0)
      tall.jump(H)
      return
    }
    y.jump((i - shift.place) * (shift.was - H) - shift.rest)
    tall.jump(born ? H : shift.was)
    const a = animate(y, 0, grow)
    const b = animate(tall, H, grow)
    return () => {
      a.stop()
      b.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])
  return (
    <motion.div
      role="row"
      aria-rowindex={i + 2}
      initial={morph ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ opacity: { duration: 0.28, ease, delay: 0.03 + lag } }}
      style={{ top: i * H, height: tall, y }}
      className="absolute inset-x-0"
    >
      {/* The old layout lets go quickly and the new one comes in just after, so a row never shows table text and card text over each other. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6, zIndex: 1 }}
          animate={{ opacity: 1, y: 0, zIndex: 1, transition: { duration: 0.28, ease, delay: 0.09 + lag } }}
          exit={{ opacity: 0, zIndex: 0, transition: { duration: 0.1, ease, delay: lag * 0.5 } }}
          className="absolute inset-0"
        >
          {inner}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}

function Dot() {
  return <span aria-hidden className="mx-1.5 inline-block size-[3px] -translate-y-[3px] rounded-full bg-ink-3/50" />
}
/** Where they are, as five steps. Readable at a glance in a column and across a card. */
function StageBar({ stage, wide }: { stage: Stage; wide?: boolean }) {
  const n = STAGES.indexOf(stage)
  const done = stage === 'hired' || stage === 'offer'
  return (
    <span className="flex min-w-0 flex-col gap-1.5">
      <span className={cn('flex items-center justify-between gap-2 text-[12.5px] leading-4 font-medium', done ? 'text-ok' : 'text-ink-2')}>
        {STAGE[stage]}
        {wide && <span className="nums font-normal text-ink-3">Step {n + 1} of 5</span>}
      </span>
      <span aria-hidden className={cn('flex gap-[3px]', wide ? 'w-full' : 'w-[92px]')}>
        {STAGES.map((s, i) => (
          <span key={s} className={cn('h-1 flex-1 rounded-full', i <= n ? (done ? 'bg-ok' : 'bg-ink/70') : 'bg-line-2')} />
        ))}
      </span>
    </span>
  )
}

function SortPicker({ sort, onSort }: { sort: { key: Key; dir: 1 | -1 }; onSort: (k: Key) => void }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
  }, [open])
  const s = SORTS.find((x) => x.key === sort.key)
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.15 } }} exit={{ opacity: 0, transition: exit }}>
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="press inline-flex h-8 items-center gap-1.5 rounded-lg bg-raised px-3 text-[13px] font-medium shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]"
      >
        <span className="text-ink-3">Sort</span> {s?.label}
        {sort.dir !== s?.dir && <span className="text-ink-3">, reversed</span>}
        <ChevronDown className="size-3.5 text-ink-3" strokeWidth={2.5} />
      </button>
      <Popover open={open} anchor={btn} panel={panel} align="end" onClose={() => { setOpen(false); btn.current?.focus() }} className="w-[180px] p-1.5">
        <div
          role="menu"
          aria-label="Sort by"
          onKeyDown={(e) => {
            const all = [...(panel.current?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])]
            const i = all.indexOf(document.activeElement as HTMLElement)
            const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
            if (!by) return
            e.preventDefault()
            all[(i + by + all.length) % all.length]?.focus()
          }}
        >
          {SORTS.map((x) => (
            <button
              key={x.key}
              type="button"
              role="menuitemradio"
              aria-checked={sort.key === x.key}
              onClick={() => {
                onSort(x.key)
                setOpen(false)
                btn.current?.focus()
              }}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13.5px] outline-none hover:bg-hover focus-visible:bg-hover"
            >
              <span className={cn('flex-1', sort.key === x.key ? 'font-medium text-ink' : 'text-ink-2')}>{x.label}</span>
              {sort.key === x.key && (sort.dir === 1 ? <ArrowUp className="size-3.5 text-ink-3" /> : <ArrowDown className="size-3.5 text-ink-3" />)}
            </button>
          ))}
        </div>
      </Popover>
    </motion.div>
  )
}
