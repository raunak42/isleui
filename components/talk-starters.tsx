'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, Check, Highlighter, ListChecks, NotebookPen, SquarePen, X } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Md, plain, useReveal } from './ui/chat-text'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

/** Something you were just doing, kept exactly as you left it. */
export type Trace =
  | { kind: 'highlight'; text: string; /** The words you marked, as they appear in `text`. */ marked: string }
  | { kind: 'quiz'; question: string; picked: string; right: string }
  | { kind: 'note'; text: string }

export type Starter = {
  id: string
  trace: Trace
  /** Where it came from, short: "p. 112", "Quiz 4", "9:41 pm". */
  where: string
  /** The question it suggests, in your words. */
  ask: string
}

type Props = {
  /** What the chat is about, shown at the top. */
  title: string
  heading: string
  sub: string
  starters: Starter[]
  placeholder?: string
  /** Writes the answer. `starter` is what was attached, if anything. */
  reply: (text: string, starter: Starter | null, signal: AbortSignal) => AsyncIterable<string>
  height?: number
}

/* Every trace is drawn at one size, so the attachment in the box below can be the same drawing, only smaller. */
const W = 212, H = 112

/**
 * An empty chat whose starters are the actual things you were just looking at: the line you highlighted, the quiz
 * question you got wrong, the note you left yourself. Pick one and that very snippet lifts out of its card into
 * your message, with the question ready to edit. Most empty states offer generic prompts; these show their source,
 * so you can tell at a glance why each one is there.
 */
export function TalkStarters({ title, heading, sub, starters, placeholder = 'Ask anything', reply, height = 580 }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [picked, setPicked] = useState<Starter | null>(null)
  const [text, setText] = useState('')
  const [sent, setSent] = useState<{ text: string; starter: Starter | null } | null>(null)
  const [answer, setAnswer] = useState('')
  const [writing, setWriting] = useState(false)
  /* A new chat gets fresh names for its snippets, so nothing flies back from the last one. */
  const [round, setRound] = useState(0)
  const box = useRef<HTMLTextAreaElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const stop = useRef<AbortController | null>(null)
  useEffect(() => () => stop.current?.abort(), [])

  const pick = (s: Starter) => {
    if (picked?.id === s.id) { unpick(); return }
    setPicked(s)
    setText(s.ask)
    say(`Added ${label(s.trace)}, ${s.where}, to your message. ${s.ask}`)
    /* The question is yours to change: the caret goes to its end. */
    requestAnimationFrame(() => { const el = box.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) } })
  }
  const unpick = (keepText = false) => {
    if (!picked) return
    if (!keepText && text === picked.ask) setText('')
    say(`Removed ${label(picked.trace)} from your message`)
    setPicked(null)
  }
  const send = () => {
    const t = text.trim()
    if (!t || writing) return
    setSent({ text: t, starter: picked })
    setPicked(null)
    setText('')
    setAnswer('')
    setWriting(true)
    const control = new AbortController()
    stop.current = control
    ;(async () => {
      let all = ''
      for await (const piece of reply(t, picked, control.signal)) {
        if (control.signal.aborted) return
        all += piece
        setAnswer(all)
      }
      if (control.signal.aborted) return
      setWriting(false)
      say(plain(all))
    })()
  }
  const fresh = () => {
    stop.current?.abort()
    setSent(null); setAnswer(''); setWriting(false); setPicked(null); setText(''); setRound((r) => r + 1)
    say('New chat')
    requestAnimationFrame(() => box.current?.focus())
  }
  useLayoutEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [answer])

  const key = (s: Starter) => `${id}-${round}-${s.id}`
  return (
    <Kit>
      <LayoutGroup id={id}>
        <section
          aria-label={title}
          className="[--hl:oklch(0.92_0.13_102)] [--paper:oklch(0.99_0.007_85)] [--rule:oklch(0.62_0.06_235/0.16)] dark:[--hl:oklch(0.8_0.14_98/0.34)] dark:[--paper:oklch(0.245_0.006_85)] dark:[--rule:oklch(0.75_0.05_235/0.14)] flex w-full max-w-[760px] flex-col overflow-hidden rounded-[24px] bg-surface shadow-1"
          style={{ height }}
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 pr-3 pl-5">
            <p className="truncate text-[13px] font-medium text-ink-2">{title}</p>
            <AnimatePresence initial={false}>
              {sent && (
                <motion.button
                  key="new"
                  type="button"
                  onClick={fresh}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="press flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 hover:bg-hover hover:text-ink"
                >
                  <SquarePen className="size-3.5" />New chat
                </motion.button>
              )}
            </AnimatePresence>
          </header>

          <div className="relative min-h-0 flex-1">
            <AnimatePresence initial={false} mode="popLayout">
              {!sent ? (
                <motion.div
                  key={`empty-${round}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { ...enter, delay: 0.08 } }}
                  exit={{ opacity: 0, transition: exit }}
                  className="absolute inset-0 flex flex-col justify-center overflow-y-auto pb-6"
                >
                  <div className="px-6 max-sm:px-5">
                    <h2 className="text-[clamp(24px,3.2vw,30px)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">{heading}</h2>
                    <p className="mt-2 text-[14.5px] leading-[22px] text-ink-2">{sub}</p>
                  </div>
                  <ul
                    aria-label="Starting points"
                    className="mt-7 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pt-1 pb-4 [scrollbar-width:none] max-sm:px-5 sm:grid sm:grid-cols-3 sm:justify-items-stretch sm:overflow-visible"
                  >
                    {starters.map((s, i) => (
                      <motion.li
                        key={s.id}
                        className="shrink-0 snap-start scroll-ml-5"
                        initial={still ? false : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0, transition: { ...enter, duration: 0.4, delay: 0.06 * i } }}
                      >
                        <Card s={s} on={picked?.id === s.id} onPick={() => pick(s)} layoutId={key(s)} />
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              ) : (
                <motion.div
                  key={`thread-${round}`}
                  ref={log}
                  layoutScroll
                  role="log"
                  aria-label="Conversation"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { ...enter, delay: 0.05 } }}
                  exit={{ opacity: 0, transition: exit }}
                  className="absolute inset-0 overflow-y-auto overscroll-contain px-6 pt-2 pb-4 [scrollbar-width:thin] max-sm:px-5 [mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-16px),transparent)]"
                >
                  <div className="ml-auto flex w-fit max-w-[85%] flex-col items-end gap-2">
                    {sent.starter && <Tile s={sent.starter} layoutId={key(sent.starter)} k={0.78} />}
                    <motion.p initial={still ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: { ...enter, delay: sent.starter ? 0.2 : 0 } }} className="rounded-[18px] rounded-br-md bg-press px-3.5 py-2 text-[14.5px] leading-[22px] text-pretty">{sent.text}</motion.p>
                  </div>
                  <Answer text={answer} live={writing} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="shrink-0 px-3 pt-1 pb-3">
            <form
              onSubmit={(e) => { e.preventDefault(); send() }}
              className="flex items-end gap-0 rounded-[20px] bg-surface p-2 shadow-[0_0_0_1px_var(--line-2),0_6px_18px_-10px_oklch(0_0_0/0.18)] transition-shadow duration-150 has-[textarea:focus-visible]:shadow-[0_0_0_1.5px_color-mix(in_oklab,var(--ink)_42%,transparent),0_6px_18px_-10px_oklch(0_0_0/0.18)]"
            >
              {/* The attachment's slot opens to make room; the snippet itself isn't clipped, so it can fly in from its card. */}
              <motion.div
                className="relative h-[60px] shrink-0"
                initial={false}
                animate={{ width: picked ? Math.round(W * (60 / H)) + 10 : 0 }}
                transition={still ? { duration: 0 } : move}
              >
                <AnimatePresence>
                  {picked && (
                    <motion.div key={picked.id} className="absolute top-0 left-0" exit={{ opacity: 0, transition: { duration: 0.01, delay: 0.3 } }}>
                      <Tile s={picked} layoutId={key(picked)} k={60 / H} onRemove={() => { unpick(); box.current?.focus() }} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              <textarea
                ref={box}
                value={text}
                rows={2}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() }
                  if (e.key === 'Backspace' && picked && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0) { e.preventDefault(); unpick(true) }
                }}
                aria-label="Message"
                placeholder={placeholder}
                className="h-[60px] min-w-0 flex-1 resize-none bg-transparent px-2.5 py-[7px] text-[14.5px] leading-[22px] outline-none"
              />
              <button
                type="submit"
                aria-label="Send"
                aria-disabled={!text.trim() || writing}
                className={cn('press hit mb-0.5 grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-150', text.trim() && !writing ? 'bg-ink text-surface hover:bg-ink/88' : 'cursor-default bg-press text-ink-3')}
              >
                <ArrowUp className="size-4" strokeWidth={2.25} />
              </button>
            </form>
          </div>
          {region}
        </section>
      </LayoutGroup>
    </Kit>
  )
}

const label = (t: Trace) => ({ highlight: 'your highlight', quiz: 'the quiz question', note: 'your note' })[t.kind]

function Card({ s, on, onPick, layoutId }: { s: Starter; on: boolean; onPick: () => void; layoutId: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${s.ask}. From ${label(s.trace)}, ${s.where}`}
      onClick={onPick}
      className={cn(
        'press group/card flex h-full w-[228px] flex-col rounded-[20px] p-2 sm:w-full text-left [--press-to:0.985] transition-[background-color,box-shadow] duration-200',
        on ? 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]' : 'bg-raised shadow-1 hover:shadow-2',
      )}
    >
      <span className="relative mx-auto block" style={{ width: W, height: H }}>
        {/* Where the snippet sits. While it's in your message, a hollow stays behind, so you can see where it went from. */}
        <span aria-hidden className={cn('absolute inset-0 grid place-items-center rounded-[14px] transition-opacity duration-200', on ? 'opacity-100' : 'opacity-0')}>
          <span className="absolute inset-0 rounded-[14px] bg-[color-mix(in_oklab,var(--sunken),var(--ink)_3%)] shadow-[inset_0_1px_3px_oklch(0_0_0/0.08)]" />
          <span className="relative flex items-center gap-1.5 text-[12.5px] text-ink-3"><Check className="size-3.5" strokeWidth={2.5} />In your message</span>
        </span>
        {!on && (
          <motion.span layoutId={layoutId} transition={move} className="absolute inset-0 block overflow-hidden" style={{ borderRadius: 14 }}>
            <Snippet s={s} />
          </motion.span>
        )}
      </span>
      <span className="flex flex-1 items-start justify-between gap-2 px-2 pt-3 pb-1.5">
        <span className={cn('text-[14px] leading-[20px] font-medium text-pretty transition-colors', on ? 'text-ink-2' : 'text-ink')}>{s.ask}</span>
        <ArrowUp aria-hidden className={cn('mt-0.5 size-4 shrink-0 rotate-45 text-ink-3 transition-[opacity,translate] duration-200', on ? 'opacity-0' : 'opacity-0 group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5 group-hover/card:opacity-100 group-focus-visible/card:opacity-100')} />
      </span>
    </button>
  )
}

/** The snippet at a smaller size: the same drawing scaled as one piece, so nothing reflows while it flies. */
function Tile({ s, layoutId, k, onRemove }: { s: Starter; layoutId: string; k: number; onRemove?: () => void }) {
  return (
    <motion.div layoutId={layoutId} transition={move} className="group/tile relative shadow-1" style={{ width: W * k, height: H * k, borderRadius: 14 * k + 2 }}>
      <div className="overflow-hidden" style={{ width: W * k, height: H * k, borderRadius: 14 * k + 2 }}>
        <div aria-hidden style={{ width: W, height: H, transform: `scale(${k})`, transformOrigin: '0 0' }}><Snippet s={s} /></div>
      </div>
      <span className="sr-only">{label(s.trace)}, {s.where}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label(s.trace)}`}
          className="press hit absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink text-surface opacity-0 shadow-1 transition-opacity duration-150 group-hover/tile:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
        >
          <X className="size-3" strokeWidth={2.75} />
        </button>
      )}
    </motion.div>
  )
}

/** One trace, drawn as the thing it was: a page with your marker on it, a marked quiz, a ruled note. */
function Snippet({ s }: { s: Starter }) {
  const t = s.trace
  const foot = (icon: ReactNode, text: string) => (
    <span className="absolute right-3 bottom-2.5 left-3 flex items-center gap-1.5 text-[11.5px] leading-4 font-medium text-ink-3">{icon}<span className="truncate">{text}</span></span>
  )
  return (
    <span className="relative block bg-(--paper) shadow-[inset_0_0_0_1px_var(--line)]" style={{ width: W, height: H, borderRadius: 14 }}>
      {t.kind === 'highlight' && (() => {
        const at = t.text.indexOf(t.marked)
        return (
          <>
            <span className="line-clamp-3 px-3 pt-2.5 text-[12.5px] leading-[19px] text-ink-2">
              {t.text.slice(0, at)}
              <mark className="rounded-[3px] bg-(--hl) px-0.5 text-ink [box-decoration-break:clone]">{t.marked}</mark>
              {t.text.slice(at + t.marked.length)}
            </span>
            {foot(<Highlighter className="size-3" strokeWidth={2.25} />, `Your highlight · ${s.where}`)}
          </>
        )
      })()}
      {t.kind === 'quiz' && (
        <>
          <span className="block truncate px-3 pt-2.5 text-[12.5px] leading-[19px] text-ink-2">{t.question}</span>
          <span className="mt-1.5 flex flex-col gap-1 px-3 text-[12.5px] leading-[18px]">
            <span className="flex items-center gap-1.5 text-bad"><X className="size-3.5 shrink-0" strokeWidth={2.75} /><span className="truncate line-through decoration-bad/60">{t.picked}</span><span className="ml-auto text-[11.5px] text-ink-3">yours</span></span>
            <span className="flex items-center gap-1.5 font-medium text-ok"><Check className="size-3.5 shrink-0" strokeWidth={2.75} /><span className="truncate">{t.right}</span></span>
          </span>
          {foot(<ListChecks className="size-3" strokeWidth={2.25} />, s.where)}
        </>
      )}
      {t.kind === 'note' && (
        <>
          {/* Ruled like a notebook, the lines sitting exactly under each row of writing. */}
          <span aria-hidden className="absolute inset-x-0 top-[6px] h-[58px] bg-[repeating-linear-gradient(to_bottom,transparent_0_18px,var(--rule)_18px_19px)]" />
          <span className="relative line-clamp-3 px-3 pt-2 text-[13px] leading-[19px] text-ink">{t.text}</span>
          {foot(<NotebookPen className="size-3" strokeWidth={2.25} />, `Your note · ${s.where}`)}
        </>
      )}
    </span>
  )
}

function Answer({ text, live }: { text: string; live: boolean }) {
  const shown = useReveal(text, live)
  return (
    <div className="mt-5 max-w-[60ch] text-[14.5px]">
      {!text ? <span className="thinking text-[13.5px]">Reading it</span> : <Md text={shown} live={live} />}
    </div>
  )
}
