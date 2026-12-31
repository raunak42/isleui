'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CornerDownLeft, Plus } from 'lucide-react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { parseSpan, show, toDay } from './lib/dates'
import { ease, move } from './lib/motion'
import { useStill } from './lib/still'

export type Person = { id: string; name: string }
export type Project = { id: string; name: string; owner?: Person; /** Days since 1970, see `@/lib/dates`. */ due?: number }
type Props = {
  title?: string
  people: Person[]
  /** What a project looks like here, shown as ghosts until real ones take their place. */
  examples: { name: string; owner: string; due: string }[]
  onAdd?: (project: Project) => void
  /** Days since 1970. Defaults to today. */
  today?: number
}
type Bit = { text: string; kind: 'name' | 'owner' | 'date' }
type Read = { bits: Bit[]; name: string; owner?: Person; due?: number; stranger?: string }
type Hop = { kind: 'owner' | 'date'; key: string; text: string; owner?: Person; due?: string; from: { x: number; y: number }; to: { x: number; y: number } }

const hues = ['oklch(0.72 0.11 205)', 'oklch(0.75 0.12 85)', 'oklch(0.7 0.11 355)', 'oklch(0.7 0.1 160)', 'oklch(0.68 0.1 255)']
const now = () => { const d = new Date(); return toDay(d.getFullYear(), d.getMonth(), d.getDate()) }

/** Picks “@theo” and “by Friday” out of a sentence and leaves the rest as the name. */
function read(text: string, people: Person[], today: number): Read {
  const marks: { from: number; to: number; kind: 'owner' | 'date' }[] = []
  let owner: Person | undefined, due: number | undefined, stranger: string | undefined
  for (const m of text.matchAll(/(^|\s)@([\p{L}-]+)/gu)) {
    const who = people.find((p) => p.name.toLowerCase().startsWith(m[2].toLowerCase()))
    if (who && !owner) { owner = who; marks.push({ from: m.index! + m[1].length, to: m.index! + m[0].length, kind: 'owner' }) }
    else if (!who) stranger = m[2]
  }
  for (const m of text.matchAll(/(^|\s)(by|on|due|today|tomorrow)\b/gi)) {
    if (due !== undefined) break
    const at = m.index! + m[1].length, kw = m[2].toLowerCase()
    if (kw === 'today' || kw === 'tomorrow') { due = parseSpan(kw, today)?.start; marks.push({ from: at, to: at + kw.length, kind: 'date' }); continue }
    const rest = text.slice(at + kw.length).match(/^\s+([^\s,]+)(\s+[^\s,]+)?/)
    if (!rest) continue
    /* “by march 14” before “by march”, so the longer reading wins. */
    for (const take of [rest[0], rest[0].slice(0, (rest[0].length - (rest[2]?.length ?? 0)))]) {
      const day = parseSpan(take.trim().toLowerCase().replace(/[.,]$/, ''), today)?.start
      if (day !== undefined && day >= today) { due = day; marks.push({ from: at, to: at + kw.length + take.length, kind: 'date' }); break }
    }
  }
  marks.sort((a, b) => a.from - b.from)
  const bits: Bit[] = []
  let at = 0
  for (const k of marks) { if (k.from > at) bits.push({ text: text.slice(at, k.from), kind: 'name' }); bits.push({ text: text.slice(k.from, k.to), kind: k.kind }); at = k.to }
  if (at < text.length) bits.push({ text: text.slice(at), kind: 'name' })
  const name = bits.filter((b) => b.kind === 'name').map((b) => b.text).join('').replace(/\s+/g, ' ').trim().replace(/[\s,;–-]+$/, '')
  return { bits, name, owner, due, stranger }
}

const when = (day: number, today: number) => (day === today ? 'Today' : day === today + 1 ? 'Tomorrow' : show(day, { weekday: day - today < 7 }))

/**
 * An empty list that shows what will be there: a few misty examples, getting fainter the further down they are.
 * The first one is where you type. Write a project the way you’d say it, and the owner and the date come into focus
 * as you name them. Each one you add takes a ghost’s place.
 */
export function StartEmptyList({ title = 'Projects', people, examples, onAdd, today: given }: Props) {
  const today = given ?? now()
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [text, setText] = useState('')
  const [made, setMade] = useState<(Project & { bits: Bit[]; hue: string })[]>([])
  const [focus, setFocus] = useState(false)
  const [landed, setLanded] = useState<{ owner?: Person; due?: number }>({})
  const [hops, setHops] = useState<Hop[]>([])
  const root = useRef<HTMLElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const mirror = useRef<HTMLSpanElement>(null)
  const tokens = useRef(new Map<string, HTMLSpanElement>())
  const ownerSlot = useRef<HTMLSpanElement>(null)
  const dueSlot = useRef<HTMLSpanElement>(null)
  const r = read(text, people, today)

  /* Rub out a name or a date and its slot empties at once. */
  if (landed.owner && landed.owner.id !== r.owner?.id) setLanded((l) => ({ ...l, owner: undefined }))
  if (landed.due !== undefined && landed.due !== r.due) setLanded((l) => ({ ...l, due: undefined }))
  /* Once you pause, what you named hops out of the sentence and lands where it goes. Not while you’re mid-word. */
  useEffect(() => {
    const owner = r.owner && r.owner.id !== landed.owner?.id && !hops.some((h) => h.kind === 'owner') ? r.owner : undefined
    const due = r.due !== undefined && r.due !== landed.due && !hops.some((h) => h.kind === 'date') ? r.due : undefined
    if (!owner && due === undefined) return
    const t = setTimeout(() => {
      const o = root.current?.getBoundingClientRect()
      const at = (el: Element | null | undefined) => el?.getBoundingClientRect()
      const fresh: Hop[] = []
      const a = at(tokens.current.get('owner')), b = at(ownerSlot.current)
      if (owner) {
        if (still || !o || !a || !b) setLanded((l) => ({ ...l, owner }))
        else fresh.push({ kind: 'owner', key: `o${owner.id}${Date.now()}`, text: r.bits.find((x) => x.kind === 'owner')!.text, owner, from: { x: a.left + a.width / 2 - o.left, y: a.top + a.height / 2 - o.top }, to: { x: b.left + b.width / 2 - o.left, y: b.top + b.height / 2 - o.top } })
      }
      const c = at(tokens.current.get('date')), d = at(dueSlot.current)
      if (due !== undefined) {
        if (still || !o || !c || !d) setLanded((l) => ({ ...l, due }))
        else fresh.push({ kind: 'date', key: `d${due}${Date.now()}`, text: r.bits.find((x) => x.kind === 'date')!.text, due: when(due, today), from: { x: c.right - o.left, y: c.top + c.height / 2 - o.top }, to: { x: d.right - o.left, y: d.top + d.height / 2 - o.top } })
      }
      if (fresh.length) setHops((all) => [...all, ...fresh])
    }, still ? 0 : 420)
    return () => clearTimeout(t)
  })
  const land = (h: Hop) => {
    setHops((all) => all.filter((x) => x !== h))
    /* Only if it’s still what the sentence says. */
    if (h.kind === 'owner' && h.owner?.id === read(field.current?.value ?? '', people, today).owner?.id) setLanded((l) => ({ ...l, owner: h.owner }))
    if (h.kind === 'date') { const now = read(field.current?.value ?? '', people, today).due; if (now !== undefined && when(now, today) === h.due) setLanded((l) => ({ ...l, due: now })) }
  }
  const ghosts = examples.slice(made.length, examples.length)
  const hue = hues[made.length % hues.length]

  const add = () => {
    if (!r.name) { if (row.current && !still) animate(row.current, { x: [0, -5, 4, -2, 0] }, { duration: 0.32, ease: 'easeOut' }); say('Give it a name first'); return }
    const p = { id: `${Date.now()}`, name: r.name, owner: r.owner, due: r.due }
    setMade((all) => [...all, { ...p, bits: r.bits, hue }])
    setText('')
    setLanded({})
    setHops([])
    if (mirror.current) mirror.current.style.transform = ''
    onAdd?.(p)
    say(`Added ${p.name}${p.owner ? `, for ${p.owner.name}` : ''}${p.due !== undefined ? `, due ${show(p.due, { weekday: true })}` : ''}`)
  }

  return (
    <Kit>
      <section ref={root} aria-label={title} className="relative w-full max-w-[600px] rounded-2xl bg-surface shadow-2">
        <header className="flex h-14 items-center justify-between gap-3 border-b border-line pr-3 pl-5">
          <h3 className="flex min-w-0 items-baseline gap-2 text-[15px] font-semibold tracking-[-0.01em]">
            {title}
            <span className="nums text-[13px] font-normal text-ink-3"><Swap id={String(made.length)}>{made.length ? made.length : 'None yet'}</Swap></span>
          </h3>
          <Button variant="soft" onClick={() => field.current?.focus()}><Plus className="size-3.5" aria-hidden />New project</Button>
        </header>

        <AnimatePresence initial={false}>
          {!made.length && (
            <Fold key="intro">
              <div className="px-5 pt-6 pb-1">
                <p className="text-[20px] leading-7 font-semibold tracking-[-0.015em]">Your projects will live here</p>
                <p className="mt-1 text-[13.5px] text-pretty text-ink-2">Type one the way you’d say it. Name someone and a day, and they’ll fill themselves in.</p>
              </div>
            </Fold>
          )}
        </AnimatePresence>

        <ul className="px-2 pt-3 pb-2">
          {made.map((p) => (
            <motion.li key={p.id} layout={still ? false : 'position'} transition={move} className="relative">
              <Row dot={p.hue} name={<Settle bits={p.bits} still={still} />} owner={p.owner} due={p.due !== undefined ? when(p.due, today) : undefined} />
              {!still && <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl" style={{ background: `radial-gradient(60% 140% at 4% 50%, color-mix(in oklab, ${p.hue} 28%, transparent), transparent 70%)` }} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 1.4, ease }} />}
            </motion.li>
          ))}

          {/* Where you type. It looks like the row it will become. */}
          <motion.li key="new" layout={still ? false : 'position'} transition={move}>
            <div
              ref={row}
              className={cn('flex h-12 items-center gap-3 rounded-xl px-3 transition-[background-color,box-shadow] duration-200', focus ? 'bg-surface shadow-[inset_0_0_0_1.5px_var(--live-line),0_4px_14px_-6px_oklch(0.67_0.17_34/0.25)]' : 'bg-sunken hover:bg-hover')}
            >
              <motion.span aria-hidden className="size-2.5 shrink-0 rounded-full" initial={false} animate={{ backgroundColor: r.name ? hue : 'var(--line-2)', scale: r.name ? 1 : 0.8 }} transition={{ duration: 0.3, ease }} />
              <label htmlFor={`${id}-new`} className="sr-only">New project</label>
              <span className="relative flex h-full min-w-0 flex-1 items-center">
                <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center overflow-hidden">
                  <span ref={mirror} className="font-medium whitespace-pre max-sm:text-[16px]">
                    {r.bits.map((b, i) => <span key={i} ref={(el) => { if (el && b.kind !== 'name') tokens.current.set(b.kind, el) }} className={cn(b.kind !== 'name' && 'rounded-[4px] transition-colors duration-200', b.kind === 'owner' && 'text-info [background:linear-gradient(transparent_52%,var(--info-soft)_52%,var(--info-soft)_92%,transparent_92%)]', b.kind === 'date' && 'text-warn [background:linear-gradient(transparent_52%,var(--warn-soft)_52%,var(--warn-soft)_92%,transparent_92%)]')}>{b.text}</span>)}
                  </span>
                </span>
                <input
                  ref={field}
                  id={`${id}-new`}
                  value={text}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={made.length ? 'Another one' : 'Try: Spring menu @ana by Friday'}
                  aria-describedby={`${id}-how`}
                  onChange={(e) => setText(e.target.value)}
                  onScroll={(e) => { if (mirror.current) mirror.current.style.transform = `translateX(${-e.currentTarget.scrollLeft}px)` }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } else if (e.key === 'Escape') { setText(''); e.currentTarget.blur() } }}
                  onFocus={() => setFocus(true)}
                  onBlur={() => setFocus(false)}
                  className="relative h-full w-full min-w-0 bg-transparent font-medium text-transparent caret-ink outline-none placeholder:font-normal max-sm:text-[16px]"
                />
              </span>
              <Owner ref={ownerSlot} who={landed.owner} />
              <Due ref={dueSlot} text={landed.due !== undefined ? when(landed.due, today) : undefined} ghost />
            </div>
          </motion.li>

          <AnimatePresence initial={false} mode="popLayout">
            {ghosts.map((g, i) => (
              <motion.li
                key={g.name}
                layout={still ? false : 'position'}
                aria-hidden
                initial={false}
                animate={{ opacity: [0.62, 0.4, 0.24][i] ?? 0.16, filter: `blur(${[0, 0.5, 1.1][i] ?? 1.6}px)` }}
                exit={{ opacity: 0, filter: 'blur(3px)', transition: { duration: 0.24, ease } }}
                transition={{ ...move, opacity: { duration: 0.4, ease }, filter: { duration: 0.4, ease } }}
                className="select-none"
              >
                <Row dot={hues[(made.length + i + 1) % hues.length]} name={g.name} owner={people.find((p) => p.name === g.owner) ?? { id: g.owner, name: g.owner }} due={g.due} faint />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <div id={`${id}-how`} className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-5 py-3 text-[12.5px] text-ink-3">
          <AnimatePresence initial={false} mode="wait">
            {r.stranger ? (
              <motion.span key="who" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="text-ink-2">No one called “{r.stranger}” here yet. Try {people.slice(0, 3).map((p) => `@${p.name.split(' ')[0].toLowerCase()}`).join(', ')}.</motion.span>
            ) : (
              <motion.span key="how" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <Hint k="@name">for an owner</Hint>
                <Hint k="by Friday">for a date</Hint>
                <span className="contents max-sm:hidden"><Hint k={<CornerDownLeft className="size-3" aria-label="Enter" />}>to add</Hint></span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {hops.map((h) => <Hopper key={h.key} hop={h} still={still} onLand={() => land(h)} />)}
        {region}
      </section>
    </Kit>
  )
}

function Hint({ k, children }: { k: ReactNode; children: ReactNode }) {
  return <span className="flex items-center gap-1.5"><kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] bg-sunken px-1.5 font-sans text-[12px] font-medium text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">{k}</kbd>{children}</span>
}

function Row({ dot, name, owner, due, faint }: { dot: string; name: ReactNode; owner?: Person; due?: string; faint?: boolean }) {
  return (
    <div className={cn('flex h-12 items-center gap-3 rounded-xl px-3', !faint && 'transition-colors hover:bg-hover')}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: dot }} />
      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      <Owner who={owner} />
      <Due text={due} />
      {!faint && <span className="sr-only">{[owner?.name, due].filter(Boolean).join(', ')}</span>}
    </div>
  )
}

/** Before anyone is named it’s a soft blank, so you can see something goes there. */
function Owner({ who, ref }: { who?: Person; ref?: React.Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} className="grid size-[22px] shrink-0 place-items-center">
      <AnimatePresence initial={false} mode="popLayout">
        {who ? (
          <motion.span key={who.id} className="[grid-area:1/1]" initial={false} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.15 } }}>
            <Avatar name={who.name} size={22} />
          </motion.span>
        ) : (
          <motion.span key="none" aria-hidden className="size-[22px] rounded-full bg-press [grid-area:1/1]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} />
        )}
      </AnimatePresence>
    </span>
  )
}

function Due({ text, ghost, ref }: { text?: string; ghost?: boolean; ref?: React.Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} className="nums grid w-[92px] shrink-0 justify-items-end text-[13px] text-ink-2 max-sm:w-[76px]">
      {ghost ? (
        <AnimatePresence initial={false}>
          {text ? <span key={text} className="[grid-area:1/1]">{text}</span>
            : <motion.span key="none" aria-hidden className="h-2 w-12 self-center rounded-full bg-press [grid-area:1/1]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} />}
        </AnimatePresence>
      ) : text}
    </span>
  )
}

/** A name or a date on its way from the sentence to its slot. It turns into the thing itself as it lands. */
function Hopper({ hop: { kind, text, owner, due, from, to }, still, onLand }: { hop: Hop; still: boolean; onLand: () => void }) {
  const lift = Math.min(from.y, to.y) - 26
  const chip = kind === 'owner' ? 'bg-info-soft text-info shadow-[0_0_0_3px_var(--info-soft)]' : 'bg-warn-soft text-warn shadow-[0_0_0_3px_var(--warn-soft)]'
  const out = { duration: 0.58, times: [0, 0.48, 0.64], ease: 'linear' as const }, into = { duration: 0.58, times: [0, 0.6, 0.86], ease: 'linear' as const }
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 z-20"
      initial={{ x: from.x, y: from.y }}
      animate={{ x: [from.x, from.x + (to.x - from.x) * 0.5, to.x], y: [from.y, lift, to.y] }}
      transition={{ duration: still ? 0 : 0.58, ease: [0.4, 0, 0.2, 1], times: [0, 0.45, 1] }}
      onAnimationComplete={onLand}
    >
      <span className={cn('grid', kind === 'owner' ? '-translate-x-1/2 -translate-y-1/2 place-items-center' : '-translate-x-full -translate-y-1/2 justify-items-end')}>
        <motion.span className={cn('rounded-[4px] font-medium whitespace-pre [grid-area:1/1] max-sm:text-[16px]', chip)} initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0], scale: [1, 1, 0.9] }} transition={out}>{text}</motion.span>
        {kind === 'owner' && owner
          ? <motion.span className="[grid-area:1/1]" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 0, 1], scale: [0.6, 0.6, 1] }} transition={into}><Avatar name={owner.name} size={22} /></motion.span>
          : <motion.span className="nums text-[13px] whitespace-nowrap text-ink-2 [grid-area:1/1]" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1] }} transition={into}>{due}</motion.span>}
      </span>
    </motion.span>
  )
}

/** What you typed, then the @name and the date slip out of the name and it closes up. */
function Settle({ bits, still }: { bits: Bit[]; still: boolean }) {
  const name = bits.filter((b) => b.kind === 'name').map((b) => b.text).join('').replace(/\s+/g, ' ').trim().replace(/[\s,;–-]+$/, '')
  if (still || bits.every((b) => b.kind === 'name')) return <>{name}</>
  return (
    <>
      <span className="sr-only">{name}</span>
      <span aria-hidden className="whitespace-pre">
        {bits.map((b, i) => b.kind === 'name'
          ? <span key={i}>{i === 0 || bits[i - 1].kind !== 'name' ? b.text.trimStart() : b.text}</span>
          : <motion.span key={i} className={cn('inline-block overflow-hidden align-bottom whitespace-pre', b.kind === 'owner' ? 'text-info' : 'text-warn')} initial={{ width: 'auto', opacity: 1 }} animate={{ width: 0, opacity: 0 }} transition={{ width: { duration: 0.42, delay: 0.12, ease: [0.45, 0, 0.15, 1] }, opacity: { duration: 0.2, delay: 0.1 } }}>{b.text.trim()}</motion.span>)}
      </span>
    </>
  )
}
