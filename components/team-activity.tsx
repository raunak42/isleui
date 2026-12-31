'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronDown, MessageSquare, PenLine, Plus, Tag, Trash2, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Phrase } from './ui/phrase'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { enter, exit, fold, move } from './lib/motion'
import { useStill } from './lib/still'

export type Person = { id: string; name: string }
export type Change = {
  id: string
  /** When it happened, in ms. */
  at: number
  /** Who did it: a person id. */
  who: string
  /** A key into `kinds`. */
  kind: string
  /** What it was done to, as people call it. */
  item: string
  /** For changed values. Changes that end where they started are folded away. */
  from?: number
  to?: number
  /** What a comment said. */
  text?: string
  /** Mentions you or answers you. These are never folded into a group. */
  forYou?: boolean
}
export type Kind = {
  /** “changed the price of” for one, as in “Ana changed the price of Burrata”. */
  one: string
  /** “changed”, as in “Ana changed 12 prices”. */
  many: string
  noun: [string, string]
  /** How a value reads. With it, a group says which way things moved. */
  value?: (v: number) => string
  icon?: 'price' | 'add' | 'remove' | 'comment' | 'edit'
  /** How it reads in the summary when it’s meant for you: “left you a comment”. */
  you?: string
}
type Props = {
  people: Person[]
  changes: Change[]
  kinds: Record<string, Kind>
  /** When you last looked. Everything after it is summed up at the top. */
  seen: number
  /** Whose changes these are, for the heading: “Spring menu”. */
  title: string
  /** Changes by one person, of one kind, this close together, read as one line. */
  window?: number
}
type Group = { id: string; who: string; kind: string; at: number; all: Change[]; net: Net[]; back: string[] }
type Net = { item: string; from?: number; to?: number; text?: string; at: number }

const icons: Record<NonNullable<Kind['icon']>, LucideIcon> = { price: Tag, add: Plus, remove: Trash2, comment: MessageSquare, edit: PenLine }
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
const list = (w: string[], max = 2) => (w.length <= max + 1 ? (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`) : `${w.slice(0, max).join(', ')} and ${w.length - max} more`)
const first = (name: string) => name.split(' ')[0]
const clockOf = (ms: number) => new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit' }).format(ms)
const ago = (ms: number, now: number) => { const m = Math.floor((now - ms) / 60000); return m < 1 ? 'Now' : m < 60 ? `${m} min ago` : clockOf(ms) }
const dayOf = (ms: number) => new Date(ms).toDateString()

/**
 * Who did what, as sentences. One person doing the same thing many times reads as one line,
 * and a value changed and then put back isn’t news, so it isn’t counted.
 */
export function group(changes: Change[], kinds: Record<string, Kind>, window = 45 * 60000): Group[] {
  const open = new Map<string, Group>()
  const out: Group[] = []
  for (const c of [...changes].sort((a, b) => b.at - a.at)) {
    const key = `${c.who}·${c.kind}`
    const g = open.get(key)
    if (!c.forYou && g && g.all.at(-1)!.at - c.at <= window && dayOf(g.at) === dayOf(c.at)) { g.all.push(c); continue }
    const fresh: Group = { id: c.id, who: c.who, kind: c.kind, at: c.at, all: [c], net: [], back: [] }
    out.push(fresh)
    if (!c.forYou) open.set(key, fresh)
  }
  for (const g of out) {
    /* The group is named after its first change, so it keeps its name as more arrive. */
    g.id = g.all.at(-1)!.id
    const valued = !!kinds[g.kind]?.value
    const by = new Map<string, Change[]>()
    for (const c of [...g.all].reverse()) by.set(c.item, [...(by.get(c.item) ?? []), c])
    for (const [item, cs] of by) {
      const a = cs[0], z = cs.at(-1)!
      if (valued && a.from === z.to) g.back.push(item)
      else g.net.push({ item, from: a.from, to: z.to, text: z.text, at: z.at })
    }
    g.net.sort((a, b) => b.at - a.at)
  }
  return out
}

/** “9 up, 3 down” or “All up, 6% on average”. */
function drift(net: Net[]) {
  const moves = net.filter((n) => n.from != null && n.to != null).map((n) => (n.to! - n.from!) / n.from!)
  if (!moves.length) return ''
  const up = moves.filter((m) => m > 0).length, down = moves.length - up
  const avg = Math.round((moves.reduce((s, m) => s + Math.abs(m), 0) / moves.length) * 100)
  if (moves.length === 1) return ''
  if (!down || !up) return `All ${up ? 'up' : 'down'}, ${avg}% on average`
  return `${up} up, ${down} down`
}

export function TeamActivity({ people, changes, kinds, seen, title, window }: Props) {
  const groups = useMemo(() => group(changes, kinds, window), [changes, kinds, window])
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? 'Someone'
  const [only, setOnly] = useState<'all' | 'you'>('all')
  const [open, setOpen] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [lit, setLit] = useState<string | null>(null)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const cards = useRef(new Map<string, HTMLElement>())
  const heard = useRef(new Set(changes.map((c) => c.id)))

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 20000); return () => clearInterval(t) }, [])
  /* Read out what’s new, once each, in words. */
  useEffect(() => {
    const fresh = changes.filter((c) => !heard.current.has(c.id))
    fresh.forEach((c) => heard.current.add(c.id))
    if (fresh.length) { const c = fresh.at(-1)!, k = kinds[c.kind]; say(`${name(c.who)} ${k?.one ?? ''} ${c.item}${c.forYou ? ', for you' : ''}`) }
    setNow(Date.now())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changes])
  useEffect(() => { if (!lit) return; const t = setTimeout(() => setLit(null), 1400); return () => clearTimeout(t) }, [lit])

  const fresh = groups.filter((g) => g.at > seen)
  const shown = only === 'you' ? groups.filter((g) => g.all.some((c) => c.forYou)) : groups
  const waiting = groups.filter((g) => g.at > seen && g.all.some((c) => c.forYou)).length
  const dividerAt = shown.findIndex((g) => g.at <= seen)

  /* The top line: what each person did since you looked, biggest first. */
  const sums = useMemo(() => {
    const by = new Map<string, { who: string; kind: string; n: number; at: number; id: string; you: boolean }>()
    for (const g of fresh) {
      const key = `${g.who}·${g.kind}`, n = Math.max(1, g.net.length)
      const had = by.get(key)
      if (had) { had.n += n; had.you ||= g.all.some((c) => c.forYou) } else by.set(key, { who: g.who, kind: g.kind, n, at: g.at, id: g.id, you: g.all.some((c) => c.forYou) })
    }
    return [...by.values()].sort((a, b) => b.n - a.n || b.at - a.at)
  }, [fresh])
  const go = (id: string) => {
    setOnly('all')
    requestAnimationFrame(() => { const el = cards.current.get(id); el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); el?.focus({ preventScroll: true }) })
    setLit(id)
  }

  /* Four fit in a sentence. Past that, the rest is counted, but anything for you is always named. */
  const named = sums.length <= 4 ? sums : sums.filter((s, i) => i < 3 || s.you)
  const clauses: ReactNode[] = named.map((s) => {
    const k = kinds[s.kind]
    return (
      <Phrase key={`${s.who}${s.kind}`} onPress={() => go(s.id)} className="-mx-0.5 cursor-pointer rounded-md px-0.5 [box-decoration-break:clone] transition-colors duration-150 hover:bg-hover">
        <span className="font-semibold text-ink">{first(name(s.who))}</span>{' '}
        {s.you && s.n === 1 && k.you ? <span className="text-[var(--you-ink)]">{k.you}</span>
          : s.n === 1 ? <>{k.one} <span className="text-ink">{fresh.find((g) => g.id === s.id)?.net[0]?.item ?? 'something'}</span></>
          : <>{k.many} <RollingNumber value={String(s.n)} className="text-ink" /> <span className="text-ink">{k.noun[1]}</span></>}
        {s.you && !(s.n === 1 && k.you) && <span className="text-[var(--you-ink)]">, some for you</span>}
      </Phrase>
    )
  })
  const rest = sums.length - named.length

  return (
    <Kit>
      <section aria-label={`Activity on ${title}`} className="w-full max-w-[600px] rounded-[20px] bg-surface shadow-1 [--you-ink:var(--live-ink)] [--you-on:var(--live-ink)] [[data-theme=dark]_&]:[--you-ink:var(--live-line)] [[data-theme=dark]_&]:[--you-on:var(--ink)]">
        <header className="px-6 pt-5 pb-5 max-sm:px-4 max-sm:pt-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="min-w-0 truncate text-[13px] font-medium text-ink-2">Activity <span className="text-ink-3">·</span> {title}</h3>
            <div role="radiogroup" aria-label="Show" className="flex shrink-0 rounded-[10px] bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
              {(['all', 'you'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={only === v}
                  onClick={() => setOnly(v)}
                  className={cn('press relative flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium transition-colors duration-150', only === v ? 'text-ink' : 'text-ink-2 hover:text-ink')}
                >
                  {only === v && <motion.span layoutId="activity-show" transition={move} className="absolute inset-0 rounded-lg bg-raised shadow-1" />}
                  <span className="relative">{v === 'all' ? 'Everything' : 'For you'}</span>
                  {v === 'you' && waiting > 0 && <span className="relative grid h-4 min-w-4 place-items-center rounded-full bg-live px-1 text-[11px] leading-none font-semibold text-live-ink nums">{waiting}</span>}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[21px] leading-[30px] font-normal tracking-[-0.015em] text-pretty text-ink-2 max-sm:text-[18px] max-sm:leading-[27px]">
            {sums.length ? (
              <>
                Since {clockOf(seen)},{' '}
                {clauses.map((c, i) => <span key={i}>{c}{i < clauses.length - 2 ? ', ' : i === clauses.length - 2 ? (rest > 0 ? ', ' : ' and ') : ''}</span>)}
                {rest > 0 && <> and {rest < 10 ? words[rest] : rest} more {rest === 1 ? 'thing' : 'things'}</>}.
              </>
            ) : <>Nothing new since {clockOf(seen)}. It’s all as you left it.</>}
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            <span className="flex gap-1">
              {[...new Set(fresh.map((g) => g.who))].map((id) => <span key={id} title={name(id)} className="rounded-full shadow-[0_0_0_2px_var(--surface)]"><Avatar name={name(id)} size={26} /></span>)}
            </span>
            <span className="text-[12.5px] text-ink-3 nums">{fresh.reduce((s, g) => s + g.all.length, 0)} edits, read as {fresh.length} {fresh.length === 1 ? 'line' : 'lines'}</span>
          </div>
        </header>

        <div className="rounded-b-[20px] bg-sunken px-3 pt-3 pb-4 shadow-[inset_0_1px_0_var(--line)] max-sm:px-2">
          <ol className="flex flex-col">
            <AnimatePresence initial={false}>
              {shown.map((g, i) => (
                <motion.li
                  key={g.id}
                  layout="position"
                  transition={move}
                  exit={{ opacity: 0, transition: exit }}
                >
                  {/* Opens a space as it arrives, so what’s below moves down instead of being covered. */}
                  <motion.div
                    className="overflow-clip px-3 -mx-3"
                    initial={still ? false : { height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...enter, delay: 0.1 } } }}
                  >
                  {i === dividerAt && <p className={cn('px-2 pb-2 text-[12px] font-medium text-ink-3', i > 0 && 'pt-3')}>Before {clockOf(seen)}, when you were last here</p>}
                  {i === 0 && dividerAt !== 0 && <p className="px-2 pb-2 text-[12px] font-medium text-ink-3">New</p>}
                  <Card
                    g={g}
                    kind={kinds[g.kind]}
                    name={name(g.who)}
                    now={now}
                    open={open === g.id}
                    lit={lit === g.id}
                    onToggle={() => setOpen((o) => (o === g.id ? null : g.id))}
                    cardRef={(el) => { if (el) cards.current.set(g.id, el); else cards.current.delete(g.id) }}
                  />
                  </motion.div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
          {!shown.length && <p className="px-2 py-8 text-center text-[13px] text-ink-3">Nothing for you right now. When someone mentions you, it shows here.</p>}
        </div>
        {region}
      </section>
    </Kit>
  )
}

/**
 * One line of the feed. Several changes sit under it like a stack of paper, and a new one is
 * seen arriving on top before it joins the pile and the count goes up.
 */
function Card({ g, kind, name, now, open, lit, onToggle, cardRef }: { g: Group; kind: Kind; name: string; now: number; open: boolean; lit: boolean; onToggle: () => void; cardRef: (el: HTMLElement | null) => void }) {
  const still = useStill()
  const n = g.net.length || g.back.length
  const many = g.all.length > 1
  const latest = g.all[0]
  const [count, setCount] = useState(n)
  const [landing, setLanding] = useState<Change | null>(null)
  const was = useRef({ size: g.all.length, top: latest.id })

  /* A change that joins this pile: show it landing, then count it. */
  useLayoutEffect(() => {
    const before = was.current
    was.current = { size: g.all.length, top: latest.id }
    if (g.all.length <= before.size || latest.id === before.top || still) { setCount(n); return }
    setLanding(latest)
    const t1 = setTimeout(() => setCount(n), 980)
    const t2 = setTimeout(() => setLanding(null), 1500)
    return () => { clearTimeout(t1); clearTimeout(t2); setCount(n) }
  }, [g.all.length, latest, n, still])

  const sheets = !many || open ? 0 : Math.min(2, n - 1)
  const Icon = icons[kind.icon ?? 'add']
  const you = g.all.some((c) => c.forYou)
  const single = g.net[0] ?? { item: g.back[0] ?? latest.item }
  const detail = kind.value ? drift(g.net) : many ? list(g.net.map((x) => x.item)) : ''
  const backNote = g.back.length ? `${g.back.length === 1 ? 'One' : words[g.back.length] ?? g.back.length} put back as ${g.back.length === 1 ? 'it was' : 'they were'}` : ''
  const sentence = many && count > 1
    ? <><span className="font-semibold">{first(name)}</span> {kind.many} <span className="font-semibold"><RollingNumber value={String(count)} /> {kind.noun[1]}</span></>
    : <><span className="font-semibold">{first(name)}</span> {kind.one} <span className="font-semibold">{single.item}</span>{!many && kind.value && single.from != null && single.to != null && <span className="text-ink-2"> to {kind.value(single.to)}</span>}</>

  return (
    <motion.div initial={false} animate={{ paddingBottom: sheets * 6 + 8 }} transition={still ? { duration: 0 } : move}>
      <div className="relative">
      {/* The pile underneath. */}
      {[2, 1].map((k) => (
        <motion.span
          key={k}
          aria-hidden
          className="absolute inset-0 rounded-[14px] bg-surface shadow-1"
          initial={false}
          animate={{ y: sheets >= k ? k * 6 : 0, scaleX: 1 - k * 0.04, opacity: sheets >= k ? 1 - k * 0.2 : 0 }}
          transition={still ? { duration: 0 } : move}
        />
      ))}
      <motion.div
        initial={false}
        animate={landing ? { scale: [1, 1, 0.985, 1] } : { scale: 1 }}
        transition={{ duration: 0.5, times: [0, 0.4, 0.62, 1], ease: 'easeOut' }}
        className={cn('relative rounded-[14px] bg-surface shadow-1 transition-shadow duration-500', lit && 'shadow-[var(--shadow-1),0_0_0_3px_color-mix(in_oklab,var(--ink),transparent_88%)]')}
      >
        <Row
          ref={cardRef}
          many={many}
          open={open}
          onToggle={onToggle}
          className="group flex w-full items-start gap-3 rounded-[14px] p-3.5 text-left outline-offset-2 max-sm:gap-2.5 max-sm:p-3"
        >
          <span className="relative mt-px shrink-0">
            <Avatar name={name} size={32} />
            <span aria-hidden className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-surface text-ink-2 shadow-[0_0_0_1px_var(--line-2)]">
              <Icon className="size-2.5" strokeWidth={2.5} />
            </span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-3">
              <span className="min-w-0 flex-1 text-[14px] leading-5 text-pretty">{sentence}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-ink-3 nums">
                {you && <span className="size-1.5 rounded-full bg-live-line" aria-label="For you" />}
                {ago(g.at, now)}
              </span>
            </span>
            {(detail || backNote) && !open && <span className="mt-0.5 line-clamp-2 block text-[13px] text-pretty text-ink-2">{[detail, backNote].filter(Boolean).join(' · ')}</span>}
            {!many && latest.text && (
              <span className={cn('mt-2 block rounded-[10px] px-3 py-2 text-[13.5px] leading-5 text-pretty', you ? 'bg-live-soft text-[var(--you-on)]' : 'bg-sunken text-ink')}>{latest.text}</span>
            )}
          </span>
          {many ? <ChevronDown aria-hidden className={cn('mt-0.5 size-4 shrink-0 text-ink-3 transition-[rotate,color] duration-200 group-hover:text-ink', open && 'rotate-180')} /> : <span aria-hidden className="w-4 shrink-0" />}
        </Row>

        <AnimatePresence initial={false}>
          {open && many && (
            <Fold key="list">
              <ul className="px-3.5 pb-3 pl-[58px] max-sm:pl-3">
                {g.net.map((x, i) => (
                  <motion.li
                    key={x.item}
                    initial={still ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0, transition: { ...enter, delay: Math.min(i, 10) * 0.025 } }}
                    className="flex items-baseline gap-3 py-[5px] text-[13px] shadow-[0_-1px_0_var(--line)] first:shadow-none"
                  >
                    <span className="min-w-0 flex-1 truncate text-ink">{x.item}</span>
                    {kind.value && x.from != null && x.to != null ? (
                      <>
                        <span className="shrink-0 text-ink-3 nums"><span className="line-through decoration-ink-3/60">{kind.value(x.from)}</span> <span aria-label="to">→</span> <span className="text-ink">{kind.value(x.to)}</span></span>
                        <span className="w-11 shrink-0 text-right text-[12.5px] text-ink-2 nums">{x.to > x.from ? '+' : '−'}{Math.round((Math.abs(x.to - x.from) / x.from) * 100)}%</span>
                      </>
                    ) : x.text ? <span className="min-w-0 flex-[2] truncate text-ink-2">{x.text}</span> : null}
                  </motion.li>
                ))}
                {g.back.length > 0 && <li className="pt-1.5 text-[12.5px] text-ink-3">Changed and put back: {list(g.back, 3)}</li>}
              </ul>
            </Fold>
          )}
        </AnimatePresence>

        {/* The newest change, seen arriving before it joins the pile. */}
        <AnimatePresence>
          {landing && (
            <motion.div
              key={landing.id}
              aria-hidden
              className="pointer-events-none absolute inset-0 z-10 flex items-center gap-3 rounded-[14px] bg-surface px-3.5 shadow-2 max-sm:px-3"
              initial={{ opacity: 0, y: -18, scale: 1.02 }}
              animate={{ opacity: [0, 1, 1, 0], y: [-18, 0, 0, 0], scale: [1.02, 1, 1, 1] }}
              transition={{ duration: 1.4, times: [0, 0.16, 0.76, 1], ease: [0.32, 0.72, 0, 1] }}
            >
              <Avatar name={name} size={32} />
              <span className="min-w-0 flex-1 truncate text-[14px]">
                {kind.value && landing.from != null && landing.to != null
                  ? <><span className="font-semibold">{landing.item}</span><span className="text-ink-2 nums"> {kind.value(landing.from)} → <span className="text-ink">{kind.value(landing.to)}</span></span></>
                  : <><span className="font-semibold">{first(name)}</span> {kind.one} <span className="font-semibold">{landing.item}</span></>}
              </span>
              <span className="shrink-0 text-[12.5px] text-ink-3">Now</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      </div>
    </motion.div>
  )
}

/** A pile opens like a button. A single change is just a line, but it can still be taken to from the summary. */
function Row({ many, open, onToggle, className, children, ref }: { many: boolean; open: boolean; onToggle: () => void; className: string; children: ReactNode; ref: (el: HTMLElement | null) => void }) {
  if (many) return <button ref={ref} type="button" aria-expanded={open} onClick={onToggle} className={className}>{children}</button>
  return <div ref={ref} tabIndex={-1} className={cn(className, 'cursor-default')}>{children}</div>
}
