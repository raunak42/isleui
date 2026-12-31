'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, Check } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type Person = {
  id: string
  name: string
  /** Their color, mid-tone so it reads on light and dark. */
  color: string
  role?: string
  /** Why they won’t see it straight away, as in “Off until Monday”. */
  away?: string
  /** Can’t open this note yet. Mentioning them invites them. */
  outside?: boolean
}
export type Note = { id: string; who: string; at: number; text: string; done?: number[] }
/** What happens after a note is posted: someone writes back, or ticks off their line. */
export type Reaction = { after: number; who: string } & ({ text: string } | { tick: number })
type Props = {
  title: string
  people: Person[]
  me: string
  notes: Note[]
  draft?: string
  onSend?: (note: Note, plan: Plan) => void
  /** Simulated or real: what others do once they’ve seen it. */
  respond?: (note: Note, plan: Plan) => Reaction[]
}
export type Plan = { tasks: { who: string; what: string; due?: string }[]; told: string[]; invited: string[] }
type Token = { kind: 'text' | 'mention' | 'due'; value: string; person?: Person }
type Line = { raw: string; tokens: Token[]; task?: { person: Person; what: string; due?: string } }

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const DUE = /\b(?:by\s+)?(today|tonight|tomorrow|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi
const first = (n: string) => n.split(' ')[0]
const initials = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('')
const list = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`)
const ago = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'Now' : m < 60 ? `${m} min ago` : new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit' }).format(at) }

/** “by Thursday” to “Thu 1 Jan”. Days always mean the next one coming. */
export function when(word: string, today = new Date()) {
  const w = word.toLowerCase()
  if (w === 'today' || w === 'tonight') return w === 'tonight' ? 'tonight' : 'today'
  const d = new Date(today)
  if (w === 'tomorrow') d.setDate(d.getDate() + 1)
  else { const i = DAYS.findIndex((x) => x.startsWith(w.slice(0, 3))); d.setDate(d.getDate() + (((i - d.getDay() + 7) % 7) || 7)) }
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(d)
}

/**
 * Reads a note the way a person would. “@Ana” anywhere tells Ana. A line that starts with someone is theirs to
 * do, and a day in it is when.
 */
export function read(text: string, people: Person[]): Line[] {
  const find = (n: string) => people.find((p) => first(p.name).toLowerCase() === n.toLowerCase())
  return text.split('\n').map((raw) => {
    const tokens: Token[] = []
    const rx = new RegExp(`@([\\p{L}]+)|${DUE.source}`, 'giu')
    let at = 0, m: RegExpExecArray | null, due: string | undefined
    while ((m = rx.exec(raw))) {
      const person = m[1] ? find(m[1]) : undefined
      if (m[1] && !person) continue
      if (m.index > at) tokens.push({ kind: 'text', value: raw.slice(at, m.index) })
      if (person) tokens.push({ kind: 'mention', value: m[0], person })
      else { tokens.push({ kind: 'due', value: m[0] }); due ??= when(m[2]) }
      at = m.index + m[0].length
    }
    if (at < raw.length) tokens.push({ kind: 'text', value: raw.slice(at) })
    const lead = raw.match(/^\s*(?:[-•]\s*)?@([\p{L}]+)/u)
    const owner = lead ? find(lead[1]) : undefined
    const what = owner ? raw.replace(/^\s*(?:[-•]\s*)?@[\p{L}]+[,:]?\s*/u, '').replace(/^(can you|could you|please)\s+/i, '').replace(new RegExp(`\\s*,?\\s*${DUE.source}`, 'i'), '').replace(/[\s,.?]+$/, '').trim() : ''
    const task = owner && what ? { person: owner, what, due } : undefined
    /* A day only means a due date on a line that belongs to someone. Elsewhere it’s just a word. */
    return { raw, tokens: task ? tokens : tokens.map((t) => (t.kind === 'due' ? { kind: 'text' as const, value: t.value } : t)), task }
  })
}

export function TeamMentions({ title, people, me, notes: given, draft = '', onSend, respond }: Props) {
  const [notes, setNotes] = useState(given)
  const [text, setText] = useState(draft)
  const [added, setAdded] = useState<string[]>([])
  const [pick, setPick] = useState<{ from: number; query: string; at?: { x: number; y: number }; i: number } | null>(null)
  const [writing, setWriting] = useState<string | null>(null)
  const [flights, setFlights] = useState<{ id: string; person: Person; from: DOMRect; to?: DOMRect }[]>([])
  const [say, region] = useAnnouncer()
  const still = useStill()
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLElement>(null)
  const thread = useRef<HTMLOListElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const person = (pid: string) => people.find((p) => p.id === pid)
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const lines = useMemo(() => read(text, people), [text, people])
  const mentioned = [...new Map(lines.flatMap((l) => l.tokens).filter((t) => t.person && t.person.id !== me).map((t) => [t.person!.id, t.person!])).values()]
  const tasks = lines.filter((l) => l.task && l.task.person.id !== me).map((l) => l.task!)
  const tasked = new Set(tasks.map((t) => t.person.id))
  /* People named who can’t see the space yet. One tap adds them; until then they aren’t told. */
  const pending = mentioned.filter((p) => p.outside && !added.includes(p.id))
  /* Newly added people go last, so adding someone reads as them joining. */
  const told = [...mentioned.filter((p) => !p.outside), ...mentioned.filter((p) => p.outside && !pending.includes(p))]
  const away = told.filter((p) => p.away)
  const whoLine = told.length ? `${list(told.map((p) => first(p.name)))} will be told.${away.length ? ` ${list(away.map((p) => first(p.name)))} ${away.length === 1 ? 'is' : 'are'} ${away[0].away!.toLowerCase()}.` : ''}` : pending.length ? 'No one else will be told.' : 'Only you will see this.'
  const add = () => {
    setAdded((a) => [...a, ...pending.map((p) => p.id)])
    say(`${list(pending.map((p) => first(p.name)))} will be added to ${title} when you send`)
  }

  /* Who the picker offers: whatever follows the @ you’re typing. */
  const offers = pick ? people.filter((p) => p.id !== me && first(p.name).toLowerCase().startsWith(pick.query.toLowerCase())).slice(0, 5) : []

  const caretSpot = (offset: number) => {
    const m = mirror.current, c = card.current
    if (!m || !c) return { x: 0, y: 0 }
    const before = text.slice(0, offset), row = before.split('\n').length - 1, col = before.length - before.lastIndexOf('\n') - 1
    const lineEl = m.children[row] as HTMLElement | undefined
    if (!lineEl) return { x: 0, y: 0 }
    const walk = document.createTreeWalker(lineEl, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('[data-owner]') || n.textContent === '\u200b' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) })
    let left = col, node: Text | null = null
    while (walk.nextNode()) { const t = walk.currentNode as Text; if (left <= t.length) { node = t; break } left -= t.length }
    const r = document.createRange()
    if (node) { r.setStart(node, left); r.setEnd(node, left) } else r.selectNodeContents(lineEl)
    const b = r.getClientRects()[0] ?? lineEl.getBoundingClientRect(), o = c.getBoundingClientRect()
    return { x: b.left - o.left, y: b.bottom - o.top }
  }
  const look = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart, before = el.value.slice(0, pos), m = before.match(/(^|\s)@([\p{L}]*)$/u)
    if (!m || el.selectionEnd !== pos) { setPick(null); return }
    const from = pos - m[2].length - 1
    setPick((p) => ({ from, query: m[2], at: p?.from === from ? p.at : undefined, i: p?.from === from ? p.i : 0 }))
  }
  /* The picker hangs from the @ itself, measured once the text has been drawn. */
  useLayoutEffect(() => { if (pick && !pick.at) setPick((p) => p && { ...p, at: caretSpot(p.from) }) })

  const choose = (p: Person) => {
    if (!pick || !box.current) return
    const el = box.current, end = el.selectionStart
    const next = `${text.slice(0, pick.from)}@${first(p.name)} ${text.slice(end)}`
    const caret = pick.from + first(p.name).length + 2
    setText(next)
    setPick(null)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(caret, caret) })
    say(`${p.name} mentioned${p.away ? `. ${p.away}` : ''}${p.outside ? `. Not in ${title} yet` : ''}`)
  }

  const send = () => {
    if (!text.trim()) return
    /* Where each face is now, so it can travel to its line in the posted note. */
    const from = mirror.current ? [...mirror.current.querySelectorAll<HTMLElement>('[data-owner]')].map((el) => ({ pid: el.dataset.owner!, r: el.getBoundingClientRect() })) : []
    const note: Note = { id: `n${Date.now()}`, who: me, at: Date.now(), text: text.trim(), done: [] }
    const plan: Plan = { tasks: tasks.map((t) => ({ who: t.person.id, what: t.what, due: t.due })), told: told.filter((p) => !tasked.has(p.id)).map((p) => p.id), invited: told.filter((p) => p.outside).map((p) => p.id) }
    setNotes((n) => [...n, note])
    setText('')
    setAdded([])
    onSend?.(note, plan)
    if (!still) setFlights(from.map((f, i) => ({ id: `${note.id}-${i}`, person: person(f.pid)!, from: f.r })))
    say(`Sent. ${[tasks.length ? `${list(tasks.map((t) => first(t.person.name)))} got ${tasks.length === 1 ? 'a task' : 'tasks'}` : '', plan.told.length ? `${list(plan.told.map((p) => first(person(p)!.name)))} will be told` : ''].filter(Boolean).join('. ')}`)
    for (const r of respond?.(note, plan) ?? []) {
      if ('text' in r) {
        timers.current.push(setTimeout(() => setWriting(r.who), Math.max(0, r.after - 1600)))
        timers.current.push(setTimeout(() => { setWriting(null); setNotes((n) => [...n, { id: `r${Date.now()}`, who: r.who, at: Date.now(), text: r.text }]); say(`${first(person(r.who)!.name)} replied: ${r.text}`) }, r.after))
      } else timers.current.push(setTimeout(() => { setNotes((n) => n.map((x) => (x.id === note.id ? { ...x, done: [...(x.done ?? []), r.tick] } : x))); say(`${first(person(r.who)!.name)} ticked off their task`) }, r.after))
    }
  }
  /* After posting, find where each face lands and send it there. */
  useLayoutEffect(() => {
    if (!flights.length || flights.every((f) => f.to)) return
    const last = thread.current?.lastElementChild
    const spots = last ? [...last.querySelectorAll<HTMLElement>('[data-owner]')] : []
    setFlights((fs) => fs.map((f, i) => ({ ...f, to: spots[i]?.getBoundingClientRect() ?? f.from })))
  }, [flights])

  const o = card.current?.getBoundingClientRect()

  return (
    <Kit>
      <section ref={card} aria-label={`New note to ${title}`} className="relative w-full max-w-[600px] rounded-[22px] bg-surface shadow-2">
        {/* Notes already sent sit above, so the one being written stays the focus. */}
        <ol ref={thread} className={cn('px-2', notes.length > 0 && 'pt-2')}>
          <AnimatePresence initial={false}>
            {notes.map((n) => (
              <motion.li key={n.id} exit={{ opacity: 0 }}>
                <Fold>
                  <Posted n={n} people={people} me={me} hidden={flights.length > 0 && n === notes.at(-1)} onTick={(i) => setNotes((ns) => ns.map((x) => (x.id === n.id ? { ...x, done: x.done?.includes(i) ? x.done.filter((d) => d !== i) : [...(x.done ?? []), i] } : x)))} />
                </Fold>
              </motion.li>
            ))}
            {writing && (
              <motion.li key="writing" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} className="flex items-center gap-3 px-2 py-1.5 text-[13px] text-ink-3">
                <Face p={person(writing)!} size={24} />
                {first(person(writing)!.name)} is writing
                <span className="flex gap-0.5" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="size-1 animate-pulse rounded-full bg-ink-3 motion-reduce:animate-none" style={{ animationDelay: `${i * 160}ms` }} />)}</span>
              </motion.li>
            )}
          </AnimatePresence>
        </ol>

        {/* The header belongs to the note being written, so it sits with it, below anything already sent. */}
        <header className={cn('flex items-center gap-3 pt-4 pr-5 pl-4 transition-shadow duration-300', notes.length > 0 && 'mt-1 shadow-[inset_0_1px_0_var(--line)]')}>
          <Face p={person(me)!} size={24} />
          <p className="min-w-0 truncate text-[13px] text-ink-3">New note to <span className="font-medium text-ink">{title}</span></p>
        </header>

        <label htmlFor={id} className="sr-only">Write a note. Type @ to mention someone. Start a line with them to give them a task.</label>
        <div className="relative mx-2 grid rounded-[14px] has-[textarea:focus-visible]:shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--ink),transparent_86%)]">
          {/* What you typed, drawn again underneath with names and days marked. The real text box sits on top. */}
          <div ref={mirror} aria-hidden className="pointer-events-none pt-2.5 pr-3 pb-4 pl-[44px] text-[17px] leading-7 tracking-[-0.005em] break-words whitespace-pre-wrap text-ink [grid-area:1/1]">
            {lines.map((l, i) => (
              <div key={i} className="relative">
                <AnimatePresence>
                  {l.task && (
                    <motion.span
                      key={l.task.person.id}
                      data-owner={l.task.person.id}
                      className="absolute top-0.5 -left-9"
                      initial={still ? false : { opacity: 0, x: 10, scale: 0.5 }}
                      animate={{ opacity: 1, x: 0, scale: 1, transition: { type: 'spring', visualDuration: 0.38, bounce: 0.3 } }}
                      exit={{ opacity: 0, scale: 0.5, transition: exit }}
                    >
                      <Face p={l.task.person} size={24} box />
                    </motion.span>
                  )}
                </AnimatePresence>
                {l.tokens.length ? l.tokens.map((t, k) => <Mark key={k} t={t} />) : '\u200b'}
              </div>
            ))}
          </div>
          <textarea
            ref={box}
            id={id}
            value={text}
            rows={2}
            spellCheck
            placeholder="Write a note. Type @ to bring someone in."
            onChange={(e) => { setText(e.target.value); look(e.target) }}
            onSelect={(e) => look(e.currentTarget)}
            onBlur={() => setTimeout(() => setPick(null), 120)}
            onKeyDown={(e) => {
              if (pick && offers.length) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setPick((p) => p && { ...p, i: (p.i + (e.key === 'ArrowDown' ? 1 : -1) + offers.length) % offers.length }); return }
                if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(offers[pick.i]); return }
                if (e.key === 'Escape') { e.preventDefault(); setPick(null); return }
              }
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() }
            }}
            aria-autocomplete="list"
            aria-expanded={!!(pick && offers.length)}
            aria-controls={`${id}-people`}
            aria-activedescendant={pick && offers.length ? `${id}-p${pick.i}` : undefined}
            aria-describedby={`${id}-who`}
            className="resize-none overflow-hidden rounded-[10px] bg-transparent pt-2.5 pr-3 pb-4 pl-[44px] text-[17px] leading-7 tracking-[-0.005em] break-words whitespace-pre-wrap text-transparent caret-ink outline-none [grid-area:1/1] selection:bg-live/40 selection:text-transparent placeholder:text-ink-3"
          />
        </div>

        {/* The one thing that needs you: someone named here can’t see this space yet. */}
        <AnimatePresence initial={false}>
          {pending.length > 0 && (
            <Fold key="pending">
              <div className="px-3 pb-3">
                <div className="flex items-center gap-3 rounded-[14px] bg-[color-mix(in_oklab,var(--live),transparent_86%)] py-2 pr-2 pl-1 [[data-theme=dark]_&]:bg-[color-mix(in_oklab,var(--live),transparent_78%)]">
                  <span className="flex shrink-0 gap-0.5">{pending.map((p) => <Face key={p.id} p={p} size={24} box />)}</span>
                  <p className="min-w-0 flex-1 text-pretty text-[13.5px] leading-5 text-ink">
                    {list(pending.map((p) => first(p.name)))} {pending.length === 1 ? 'isn’t' : 'aren’t'} in {title}, so won’t see this.
                  </p>
                  <button type="button" onClick={add} className="press shrink-0 rounded-[10px] bg-surface px-3 py-1.5 text-[13px] font-medium text-ink shadow-1 hover:shadow-2">
                    {pending.length === 1 ? `Add ${first(pending[0].name)}` : 'Add them'}
                  </button>
                </div>
              </div>
            </Fold>
          )}
        </AnimatePresence>

        <footer className="flex items-center gap-3 rounded-b-[22px] py-3 pr-3 pl-4 shadow-[inset_0_1px_0_var(--line)]">
          <div id={`${id}-who`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex shrink-0 items-center gap-0.5" aria-hidden>
              <AnimatePresence initial={false}>
                {told.map((p) => (
                  <motion.span key={p.id} layout={!still} initial={still ? false : { opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1, transition: { type: 'spring', visualDuration: 0.34, bounce: 0.25 } }} exit={{ opacity: 0, scale: 0.5, transition: exit }} transition={move} className="rounded-full">
                    <Face p={p} size={24} box />
                  </motion.span>
                ))}
              </AnimatePresence>
            </span>
            <p className="min-w-0 text-pretty text-[13px] leading-5 text-ink-2">
              <Swap id={whoLine}>{whoLine}</Swap>
            </p>
          </div>
          <button type="button" onClick={send} disabled={!text.trim()} className="press flex h-9 shrink-0 items-center gap-1.5 rounded-[11px] bg-ink pr-3 pl-3.5 text-[13.5px] font-medium text-surface transition-opacity disabled:opacity-30">
            Send<ArrowUp className="size-3.5" strokeWidth={2.5} />
          </button>
        </footer>

        {/* The people picker hangs from the @. */}
        <AnimatePresence>
          {pick?.at && offers.length > 0 && (
            <motion.ul
              key="pick"
              id={`${id}-people`}
              role="listbox"
              aria-label="People"
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
              exit={{ opacity: 0, transition: exit }}
              className="absolute z-20 w-[260px] origin-top-left rounded-xl bg-raised p-1 shadow-3"
              style={{ left: Math.max(8, Math.min(pick.at.x - 8, (o?.width ?? 600) - 268)), top: pick.at.y + 6 }}
            >
              {offers.map((p, i) => (
                <li
                  key={p.id}
                  id={`${id}-p${i}`}
                  role="option"
                  aria-selected={i === pick.i}
                  onPointerDown={(e) => { e.preventDefault(); choose(p) }}
                  onPointerEnter={() => setPick((x) => x && { ...x, i })}
                  className={cn('flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5', i === pick.i && 'bg-hover')}
                >
                  <Face p={p} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{p.name}</span>
                    <span className={cn('block truncate text-[12px]', p.outside || p.away ? 'text-ink-2' : 'text-ink-3')}>{p.outside ? `Not in ${title} yet` : p.away ?? p.role}</span>
                  </span>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>

        {/* Faces traveling from the draft to the note they now belong to. */}
        {o && flights.map((f) => f.to && (
          <motion.span
            key={f.id}
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 z-30"
            initial={{ x: f.from.left - o.left, y: f.from.top - o.top, scale: 1 }}
            animate={{ x: f.to.left - o.left, y: f.to.top - o.top, scale: f.to.width / f.from.width }}
            style={{ originX: 0, originY: 0 }}
            transition={{ type: 'spring', visualDuration: 0.55, bounce: 0.12 }}
            onAnimationComplete={() => setFlights((fs) => fs.filter((x) => x.id !== f.id))}
          >
            <Face p={f.person} size={24} box />
          </motion.span>
        ))}
        {region}
      </section>
    </Kit>
  )
}

function Mark({ t }: { t: Token }) {
  if (t.kind === 'text') return <>{t.value}</>
  if (t.kind === 'due') return <span className="rounded-[4px] bg-[color-mix(in_oklab,var(--ink),transparent_93%)] shadow-[0_0_0_1.5px_color-mix(in_oklab,var(--ink),transparent_93%)]">{t.value}</span>
  const c = t.person!.color
  return <span className="rounded-[5px]" style={{ background: `color-mix(in oklab, ${c}, transparent 82%)`, boxShadow: `0 0 0 2px color-mix(in oklab, ${c}, transparent 82%)`, color: `color-mix(in oklab, ${c}, var(--ink) 45%)` }}>{t.value}</span>
}

/** A face. As `box`, it’s also the tick box for that person’s line. */
function Face({ p, size, box, done }: { p: Person; size: number; box?: boolean; done?: boolean }) {
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full font-semibold text-white select-none" style={{ width: size, height: size, fontSize: size * 0.4, background: p.color, boxShadow: box ? `0 0 0 2px var(--surface), 0 0 0 3.5px color-mix(in oklab, ${p.color}, transparent 55%)` : undefined }}>
      {initials(p.name)}
      <AnimatePresence>
        {done && (
          <motion.span key="done" className="absolute inset-0 grid place-items-center rounded-full bg-ok text-surface" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: { type: 'spring', visualDuration: 0.3, bounce: 0.35 } }} exit={{ opacity: 0 }}>
            <Check className="size-3" strokeWidth={3.5} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

/** A note in the thread. Lines that belong to someone can be ticked off. */
function Posted({ n, people, me, hidden, onTick }: { n: Note; people: Person[]; me: string; hidden: boolean; onTick: (line: number) => void }) {
  const author = people.find((p) => p.id === n.who)!
  const lines = read(n.text, people)
  return (
    <div className="flex gap-3 rounded-xl px-2 py-2.5">
      <Face p={author} size={24} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2 text-[13px]"><span className="font-semibold">{n.who === me ? 'You' : first(author.name)}</span><span className="text-[12px] text-ink-3 nums">{ago(n.at)}</span></p>
        <div className="mt-0.5 space-y-1 text-[14px] leading-[22px]">
          {lines.map((l, i): ReactNode => {
            if (!l.raw.trim()) return null
            if (!l.task) return <p key={i} className="text-pretty break-words">{l.tokens.map((t, k) => <Mark key={k} t={t} />)}</p>
            const done = n.done?.includes(i)
            return (
              <div key={i} className="-ml-1 flex items-start gap-2 rounded-lg bg-sunken py-1.5 pr-2.5 pl-1.5">
                <button type="button" role="checkbox" aria-checked={!!done} aria-label={`${l.task.person.name}: ${l.task.what}`} onClick={() => onTick(i)} className="press mt-px shrink-0 rounded-full" data-owner={l.task.person.id} style={{ opacity: hidden ? 0 : 1 }}>
                  <Face p={l.task.person} size={22} box done={done} />
                </button>
                <span className={cn('min-w-0 flex-1 text-pretty break-words transition-colors duration-300', done && 'text-ink-3')}>{l.tokens.map((t, k) => <Mark key={k} t={t} />)}</span>
                {l.task.due && <span className="mt-px shrink-0 rounded-md bg-surface px-1.5 text-[12px] leading-5 text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] nums">{l.task.due}</span>}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
