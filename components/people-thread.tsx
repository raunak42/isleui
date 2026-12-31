'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, ChevronsUpDown, CornerDownRight, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, fold } from './lib/motion'
import { useStill } from './lib/still'

export type Comment = { id: string; who: string; text: string; at: string; /** The comment this one answers. */ replyTo?: string }
type Props = {
  title: string
  /** Your id in `people`. */
  you: string
  people: Record<string, string>
  comments: Comment[]
  /** How many of the latest stay open. The first always does, and so does anything that answers you. */
  keep?: number
  /** Reject to say it didn’t send. The words stay in the box. */
  onSend?: (text: string, replyTo?: string) => void | Promise<void>
}
type Group = { fold: false; c: Comment } | { fold: true; key: string; items: Comment[] }

const list = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`)

/**
 * A long thread folds its middle into a small stack of paper, with the faces of who wrote in it, so the start and the end stay in view.
 * What usual threads lose, this one keeps: an answer to you is never folded away, and every reply says what it
 * answers. Press that and the pleat opens to it, however deep it was.
 */
export function PeopleThread({ title, you, people, comments: start, keep = 1, onSend }: Props) {
  const [comments, setComments] = useState(start)
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [glow, setGlow] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [fresh, setFresh] = useState<Set<string>>(new Set())
  const [say, region] = useAnnouncer()
  const rows = useRef(new Map<string, HTMLElement>())
  const field = useRef<HTMLTextAreaElement>(null)
  const uid = useId()
  const still = useStill()
  const name = (id: string) => (id === you ? 'You' : people[id] ?? id)
  const face = (id: string) => people[id] ?? id
  const first = (id: string) => (id === you ? 'you' : name(id).split(' ')[0])
  const byId = new Map(comments.map((c) => [c.id, c]))
  /* Who wrote in a fold, in order, with you last. */
  const who = (items: Comment[]) => [...new Set(items.map((c) => c.who))].sort((a, b) => (a === you ? 1 : b === you ? -1 : 0))

  /* What stays in view: the first, the latest few, anything answering you, and anything just sent. */
  const kept = (c: Comment, i: number) => i === 0 || i >= comments.length - keep || byId.get(c.replyTo ?? '')?.who === you || fresh.has(c.id)
  const groups: Group[] = []
  comments.forEach((c, i) => {
    if (kept(c, i)) return groups.push({ fold: false, c })
    const last = groups.at(-1)
    if (last?.fold) last.items.push(c)
    else groups.push({ fold: true, key: c.id, items: [c] })
  })
  /* One reply on its own isn’t worth a fold. */
  const flat: Group[] = groups.flatMap((g) => (g.fold && g.items.length < 2 ? g.items.map((c): Group => ({ fold: false, c })) : [g]))
  const groupOf = (id: string) => flat.find((g) => g.fold && g.items.some((c) => c.id === id)) as Extract<Group, { fold: true }> | undefined

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const later = (fn: () => void, ms: number) => { const t = setTimeout(() => { timers.current.delete(t); fn() }, ms); timers.current.add(t) }
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout) }, [])

  const unfold = (key: string, items: Comment[]) => {
    setOpen((s) => new Set(s).add(key))
    say(`${items.length} replies opened`)
  }
  /* Goes to what a reply answers, opening the pleat it sits in first. */
  const goTo = (id: string) => {
    const g = groupOf(id)
    const wasShut = g && !open.has(g.key)
    if (g && wasShut) setOpen((s) => new Set(s).add(g.key))
    later(() => {
      rows.current.get(id)?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
      rows.current.get(id)?.focus({ preventScroll: true })
      setGlow(id)
      later(() => setGlow((x) => (x === id ? null : x)), 1700)
    }, wasShut && !still ? 120 + g!.items.length * 45 + 280 : 0)
    const c = byId.get(id)
    if (c) say(`${name(c.who)}: ${c.text}`)
  }
  const reply = (id: string) => {
    setTo(id)
    field.current?.focus()
  }
  const send = async () => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      await onSend?.(body, to ?? undefined)
      const id = `you-${Date.now()}`
      setComments((all) => [...all, { id, who: you, text: body, at: 'Now', replyTo: to ?? undefined }])
      setFresh((s) => new Set(s).add(id))
      setText(''); setTo(null)
      say(to ? `Reply to ${first(byId.get(to)!.who)} sent` : 'Reply sent')
    } catch {
      say('That didn’t send. Your words are still in the box')
    } finally { setBusy(false) }
  }
  const target = to ? byId.get(to) : undefined

  /* The box grows with what you write, up to five lines. */
  useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 5 * 20 + 20)}px`
  }, [text])

  return (
    <Kit>
      <section aria-labelledby={`${uid}-t`} className="w-full max-w-[560px] rounded-[20px] bg-surface shadow-2">
        <header className="flex items-baseline justify-between gap-3 px-6 pt-5 pb-1 max-sm:px-4">
          <h3 id={`${uid}-t`} className="min-w-0 truncate font-semibold">{title}</h3>
          <span className="nums shrink-0 text-[13px] text-ink-3">{comments.length - 1} replies</span>
        </header>

        <ol className="px-3 pb-2 max-sm:px-1.5">
          {flat.map((g) =>
            g.fold ? (
              <Pleat
                key={g.key}
                items={g.items}
                open={open.has(g.key)}
                onOpen={() => unfold(g.key, g.items)}
                onClose={() => { setOpen((s) => { const n = new Set(s); n.delete(g.key); return n }); say('Replies folded') }}
                still={still}
                faces={who(g.items).map(face)}
                from={list(who(g.items).map(first))}
                render={(c) => <Row c={c} name={name} face={face} quote={c.replyTo ? byId.get(c.replyTo) : undefined} you={you} glow={glow === c.id} onQuote={goTo} onReply={reply} rows={rows} />}
              />
            ) : (
              <motion.li
                key={g.c.id}
                initial={fresh.has(g.c.id) ? { opacity: 0, height: 0 } : false}
                animate={{ opacity: 1, height: 'auto', transition: { height: fold, opacity: { ...enter, delay: 0.08 } } }}
                className="list-none overflow-clip"
              >
                <Row c={g.c} name={name} face={face} quote={g.c.replyTo ? byId.get(g.c.replyTo) : undefined} you={you} glow={glow === g.c.id} onQuote={goTo} onReply={reply} rows={rows} />
              </motion.li>
            ),
          )}
        </ol>

        <form className="border-t border-line px-6 pt-3 pb-4 max-sm:px-4" onSubmit={(e) => { e.preventDefault(); void send() }}>
          <AnimatePresence initial={false}>
            {target && (
              <Fold key="to" bleed>
                <div className="mb-2 flex items-center gap-2 text-[13px] text-ink-2">
                  <CornerDownRight aria-hidden className="size-3.5 shrink-0 text-ink-3" />
                  <span className="min-w-0 truncate">Replying to <span className="font-medium text-ink">{name(target.who)}</span> · {target.text}</span>
                  <button type="button" onClick={() => { setTo(null); field.current?.focus() }} aria-label="Reply to everyone instead" className="press hit ml-auto grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
                    <X aria-hidden className="size-3.5" />
                  </button>
                </div>
              </Fold>
            )}
          </AnimatePresence>
          <div className="flex items-end gap-2 rounded-[14px] bg-sunken py-1.5 pr-1.5 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)] transition-shadow duration-150 focus-within:shadow-[inset_0_0_0_1.5px_var(--line-2)]">
            <label htmlFor={`${uid}-r`} className="sr-only">{target ? `Reply to ${name(target.who)}` : 'Reply to the thread'}</label>
            <textarea
              id={`${uid}-r`}
              ref={field}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send() }
                if (e.key === 'Escape' && to) { e.preventDefault(); setTo(null) }
              }}
              placeholder={target ? `Reply to ${first(target.who)}` : 'Reply to everyone'}
              className="min-w-0 flex-1 resize-none bg-transparent py-1 outline-none [overflow-wrap:anywhere]"
            />
            <button type="submit" disabled={!text.trim() || busy} aria-label="Send" className="press grid size-8 shrink-0 place-items-center rounded-[10px] bg-ink text-surface transition-opacity disabled:opacity-25">
              <ArrowUp aria-hidden className="size-4" strokeWidth={2.25} />
            </button>
          </div>
        </form>
        {region}
      </section>
    </Kit>
  )
}

type RowProps = { c: Comment; name: (id: string) => string; face: (id: string) => string; quote?: Comment; you: string; glow: boolean; onQuote: (id: string) => void; onReply: (id: string) => void; rows: React.RefObject<Map<string, HTMLElement>> }

function Row({ c, name, face, quote, you, glow, onQuote, onReply, rows }: RowProps) {
  const mine = c.who === you
  return (
    <article
      ref={(el) => { if (el) rows.current.set(c.id, el); else rows.current.delete(c.id) }}
      tabIndex={-1}
      aria-label={`${name(c.who)}, ${c.at}`}
      className={cn('group relative flex gap-3 rounded-[14px] px-3 py-3 outline-none transition-colors duration-700', glow ? 'bg-info-soft duration-150' : 'bg-transparent')}
    >
      <Avatar name={face(c.who)} size={30} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-semibold">{name(c.who)}</span>
          <span className="shrink-0 text-[12.5px] text-ink-3">{c.at}</span>
          {!mine && (
            <button
              type="button"
              onClick={() => onReply(c.id)}
              className="press hit ml-auto shrink-0 rounded-md px-1.5 text-[12.5px] font-medium text-ink-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 hover:text-ink focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
            >
              Reply<span className="sr-only"> to {name(c.who)}</span>
            </button>
          )}
        </div>
        {quote && (
          <button
            type="button"
            onClick={() => onQuote(quote.id)}
            className="press mt-1 -ml-1.5 flex max-w-[calc(100%+6px)] items-center gap-1.5 rounded-md py-0.5 pr-2 pl-1.5 text-left text-[13px] text-ink-2 [--press-to:0.985] hover:bg-hover hover:text-ink"
          >
            <CornerDownRight aria-hidden className="size-3.5 shrink-0 text-ink-3" />
            <span className="min-w-0 truncate"><span className="font-medium">{quote.who === you ? 'You' : name(quote.who).split(' ')[0]}</span>: {quote.text}</span>
            <span className="sr-only">. Go to it</span>
          </button>
        )}
        <p className="mt-0.5 text-pretty [overflow-wrap:anywhere]">{c.text}</p>
      </div>
    </article>
  )
}

type PleatProps = { items: Comment[]; faces: string[]; open: boolean; onOpen: () => void; onClose: () => void; from: string; still: boolean; render: (c: Comment) => React.ReactNode }

/** The folded middle: a small stack of paper with the faces of who wrote in it. Opening it unfolds the replies in a zigzag, like a map. */
function Pleat({ items, faces, open, onOpen, onClose, from, still, render }: PleatProps) {
  const opener = useRef<HTMLButtonElement>(null)
  return (
    <li className="list-none">
      <AnimatePresence initial={false}>
        {open && (
          <Fold key="close">
            <div className="flex justify-center pt-1">
              <button type="button" onClick={() => { onClose(); requestAnimationFrame(() => opener.current?.focus()) }} className="press rounded-full px-3 py-1 text-[12.5px] font-medium text-ink-3 hover:bg-hover hover:text-ink">
                Fold {items.length} replies
              </button>
            </div>
          </Fold>
        )}
      </AnimatePresence>
      <motion.div
        className="overflow-hidden"
        initial={false}
        animate={{ height: open ? 0 : 'auto', opacity: open ? 0 : 1 }}
        transition={{ height: fold, opacity: open ? exit : enter }}
      >
        <div className="px-0.5 pt-1.5 pb-6">
          <button
            ref={opener}
            type="button"
            aria-expanded={open}
            onClick={onOpen}
            tabIndex={open ? -1 : 0}
            aria-hidden={open || undefined}
            className={cn('group/p press relative block w-full rounded-[14px] text-left [--press-to:0.99]', open && 'pointer-events-none')}
          >
            {/* Two sheets under the top one, so it reads as a few replies stacked, not one. They part a little on hover. */}
            <span aria-hidden className="absolute inset-x-6 top-3 -bottom-[15px] rounded-[12px] bg-raised shadow-1 transition-transform duration-200 ease-out group-hover/p:translate-y-[3px]" />
            <span aria-hidden className="absolute inset-x-3 top-1.5 -bottom-[8px] rounded-[13px] bg-raised shadow-1 transition-transform duration-200 ease-out group-hover/p:translate-y-[1.5px]" />
            <span className="relative flex items-center gap-3 rounded-[14px] bg-raised pr-3.5 pl-2.5 py-2.5 shadow-1 transition-shadow duration-200 group-hover/p:shadow-2">
              <span className="flex shrink-0 items-center">
                {faces.slice(0, 4).map((f) => <Avatar key={f} name={f} size={22} className="ring-2 ring-raised not-first:-ml-0.5" />)}
              </span>
              <span className="min-w-0 flex-1 text-[13px] font-medium text-pretty text-ink-2 transition-colors group-hover/p:text-ink">{items.length} replies<span className="max-sm:sr-only"> from {from}</span></span>
              <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-ink-3 transition-colors group-hover/p:text-ink" />
            </span>
          </button>
        </div>
      </motion.div>
      <ol aria-hidden={!open || undefined} inert={!open} className="[perspective:900px]">
        {items.map((c, i) => {
          const up = i % 2 === 1
          const delay = open ? (still ? 0 : i * 0.045) : (still ? 0 : (items.length - 1 - i) * 0.025)
          return (
            <motion.li
              key={c.id}
              className="relative list-none overflow-hidden"
              initial={false}
              animate={{ height: open ? 'auto' : 0 }}
              transition={{ ...fold, delay }}
            >
              <motion.div
                initial={false}
                style={{ transformOrigin: up ? '50% 100%' : '50% 0%' }}
                animate={open ? { rotateX: 0, opacity: 1 } : { rotateX: up ? 72 : -72, opacity: 0 }}
                transition={{ rotateX: { ...fold, delay }, opacity: { duration: 0.2, delay: open ? delay + 0.06 : delay } }}
              >
                {render(c)}
              </motion.div>
            </motion.li>
          )
        })}
      </ol>
    </li>
  )
}
