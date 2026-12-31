'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, Check, Copy, CornerDownRight, MessageCircleQuestion, Undo2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Md, common, useReveal } from './ui/chat-text'
import { Fold } from './ui/fold'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  /** What you asked for. */
  request: string
  /** Paragraphs split by a blank line. Only whole sentences, ending in . ? or !, can be changed. */
  draft: string
  styles: { id: string; label: string }[]
  rewrite: (sentence: string, style: string, index: number, signal: AbortSignal) => AsyncIterable<string>
  ask: (question: string, sentence: string, index: number, signal: AbortSignal) => AsyncIterable<string>
  /** Shown at the top of the letter. */
  to?: string
  subject?: string
}
/** `wet` words were just kept: their tint dries off left to right. */
type Word = { key: string; text: string; wet?: number }
/** `drop`: kept, and the struck words are falling away before the sentence closes up. */
type Job = { style: string; old: Word[]; next: string; done: boolean; drop?: boolean }
type Sentence = { id: number; para: number; fixed: boolean; words: Word[]; job?: Job }
type Shown = Word & { is: 'same' | 'old' | 'new' | 'wait' }
type Note = { id: number; s: number; q: string; a: string; done: boolean }

let uid = 0
const split = (text: string, p: string): Word[] => text.split(/\s+/).filter(Boolean).map((t) => ({ key: `${p}${++uid}`, text: t }))
const say = (ws: Word[]) => ws.map((w) => w.text).join(' ')

/** Pick any sentence and change just that one. You watch it rewrite word by word, and keep it or put it back. */
export function ChatRewrite({ request, draft, styles, rewrite, ask, to, subject }: Props) {
  const [list, setList] = useState<Sentence[]>(() => {
    let id = 0
    return draft.split(/\n\s*\n/).flatMap((para, p) => para.split(/(?<=[.?!])\s+/).map((s) => ({ id: id++, para: p, fixed: !/[.?!]$/.test(s.trim()), words: split(s, 'w') })))
  })
  const [picked, setPicked] = useState<number[]>([])
  const [mode, setMode] = useState<'pick' | 'ask' | 'work' | 'review' | 'drop'>('pick')
  const [notes, setNotes] = useState<Note[]>([])
  const [question, setQuestion] = useState('')
  const [copied, setCopied] = useState(false)
  const [spot, setSpot] = useState<{ x: number; y: number; below: boolean } | null>(null)
  /* How settled words leave: struck words fall away when kept; new ones just fade when put back. */
  const [leave, setLeave] = useState<'fall' | 'fade'>('fall')
  const keepRef = useRef<HTMLButtonElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const spans = useRef(new Map<number, HTMLElement>())
  const runs = useRef(new Set<AbortController>())
  const [announce, region] = useAnnouncer()
  const still = useStill()
  useEffect(() => { const all = runs.current; return () => all.forEach((c) => c.abort()) }, [])

  const pending = list.some((s) => s.job)
  const set = (id: number, fn: (s: Sentence) => Sentence) => setList((all) => all.map((s) => (s.id === id ? fn(s) : s)))

  /** Settles whatever was rewritten: keeps the new words, or puts the old ones back. */
  const settle = (keep: boolean) => {
    setLeave(keep ? 'fall' : 'fade')
    let order = 0
    setList((all) => all.map((s) => {
      if (!s.job) return s
      const words = keep ? shown(s).filter((w) => w.is !== 'old' && w.is !== 'wait').map(({ key, text, is }) => ({ key, text, wet: is === 'new' ? ++order : undefined })) : s.words.map(({ key, text }) => ({ key, text }))
      return { ...s, words, job: undefined }
    }))
    announce(keep ? 'Kept' : 'Put back')
    setMode('pick')
    setPicked([])
  }
  /* Keeping happens in two beats: the struck words fall away in place, then the sentence closes up. */
  const dropping = useRef(0)
  useEffect(() => () => clearTimeout(dropping.current), [])
  const keep = () => {
    if (still) return settle(true)
    setList((all) => all.map((s) => (s.job ? { ...s, job: { ...s.job, drop: true } } : s)))
    setMode('drop')
    dropping.current = window.setTimeout(() => settle(true), 520)
  }
  const choose = (ids: number[]) => {
    if (mode === 'drop') { clearTimeout(dropping.current); settle(true) }
    if (pending && mode === 'review') settle(true)
    if (mode === 'work') return
    const ok = ids.filter((i) => !list[i].fixed)
    setPicked(ok.length ? [Math.min(...ok), Math.max(...ok)] : [])
    setMode('pick')
  }
  const range = picked.length ? list.filter((s) => s.id >= picked[0] && s.id <= picked[1] && !s.fixed) : []

  const restyle = async (style: string) => {
    setMode('work')
    const label = styles.find((x) => x.id === style)!.label
    announce(`Rewriting, ${label.toLowerCase()}`)
    await Promise.all(range.map(async (s) => {
      const control = new AbortController()
      runs.current.add(control)
      const old = s.words
      set(s.id, (x) => ({ ...x, job: { style, old, next: '', done: false } }))
      let next = ''
      for await (const piece of rewrite(say(old), style, s.id, control.signal)) {
        if (control.signal.aborted) return
        next += piece
        const now = next
        set(s.id, (x) => ({ ...x, job: x.job && { ...x.job, next: now } }))
      }
      set(s.id, (x) => ({ ...x, job: x.job && { ...x.job, done: true } }))
      runs.current.delete(control)
    }))
    setMode('review')
    announce('Rewritten. Keep it, or put the old words back.')
  }
  const query = async () => {
    const q = question.trim()
    if (!q || !range.length) return
    const s = range[0], id = ++uid
    setQuestion('')
    setNotes((all) => [...all.filter((n) => n.s !== s.id), { id, s: s.id, q, a: '', done: false }])
    setPicked([])
    setMode('pick')
    const control = new AbortController()
    runs.current.add(control)
    let a = ''
    for await (const piece of ask(q, say(s.words), s.id, control.signal)) {
      if (control.signal.aborted) return
      a += piece
      const now = a
      setNotes((all) => all.map((n) => (n.id === id ? { ...n, a: now } : n)))
    }
    setNotes((all) => all.map((n) => (n.id === id ? { ...n, done: true } : n)))
    announce(a)
  }

  /* A drag across the text picks every sentence it touches, whole. */
  const fromSelection = () => {
    const sel = getSelection()
    if (!sel || sel.isCollapsed || !page.current?.contains(sel.anchorNode)) return false
    const r = sel.getRangeAt(0)
    const hit = [...spans.current].filter(([, el]) => r.intersectsNode(el)).map(([i]) => i)
    sel.removeAllRanges()
    if (!hit.length) return false
    choose(hit)
    return true
  }

  /* The bar floats over the first line of what's picked, or under the last if there's no room above. */
  useLayoutEffect(() => {
    if (!picked.length || !page.current || mode === 'work' || mode === 'review' || mode === 'drop') return setSpot(null)
    const place = () => {
      const box = page.current!.getBoundingClientRect()
      const first = spans.current.get(range[0]?.id ?? -1)?.getClientRects()[0]
      const last = [...(spans.current.get(range.at(-1)?.id ?? -1)?.getClientRects() ?? [])].at(-1)
      if (!first || !last) return
      const below = first.top - box.top < 52
      const w = bar.current?.offsetWidth ?? 300
      const x = Math.min(Math.max(0, (below ? last.left : first.left) - box.left), box.width - w)
      setSpot({ x, y: below ? last.bottom - box.top + 8 : first.top - box.top - 8, below })
    }
    place()
    const o = new ResizeObserver(place)
    o.observe(page.current)
    if (bar.current) o.observe(bar.current)
    return () => o.disconnect()
  }, [picked, mode, list])
  useEffect(() => { if (mode === 'ask') field.current?.focus(); if (mode === 'review') keepRef.current?.focus({ preventScroll: true }) }, [mode])
  useEffect(() => {
    if (!picked.length) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      if (mode === 'review') settle(false)
      else if (mode === 'pick' || mode === 'ask') { setPicked([]); setMode('pick') }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  const paras = [...new Set(list.map((s) => s.para))]
  const before = range.reduce((n, s) => n + (s.job ? s.job.old.length : s.words.length), 0)
  const after = range.reduce((n, s) => n + (s.job ? s.job.next.split(/\s+/).filter(Boolean).length : s.words.length), 0)
  const copy = async () => {
    const text = paras.map((p) => list.filter((s) => s.para === p).map((s) => say(s.words)).join(' ')).join('\n\n')
    await navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(true)
    announce('Copied the reply')
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <Kit>
      <section aria-label="Draft reply" className="w-full max-w-[640px] rounded-2xl bg-surface p-5 shadow-1 max-sm:p-4">
        <p className="mb-5 ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-press px-3.5 py-2 text-[14px] leading-[21px]">{request}</p>
        <div
          ref={page}
          className="relative"
          onPointerUp={(e) => {
            if (e.button !== 0 || (e.target as HTMLElement).closest('[data-bar],[data-note]')) return
            if (fromSelection()) return
            const s = (e.target as HTMLElement).closest<HTMLElement>('[data-s]')
            if (s) { const i = +s.dataset.s!; choose(picked[0] === i && picked[1] === i && mode === 'pick' ? [] : [i]) }
            else if (mode === 'pick' || mode === 'ask') setPicked([])
            else if (mode === 'review') keep()
          }}
        >
          {/* The draft is a sheet of letter paper on a small stack, so it reads as the thing being written, not a chat bubble. */}
          <div aria-hidden className="absolute inset-x-3 top-2 -bottom-1.5 rounded-xl bg-raised shadow-1" />
          <div className="relative rounded-xl bg-raised px-7 pt-5 pb-6 text-[15px] leading-[26px] shadow-2 max-sm:px-4.5 max-sm:pt-4 max-sm:pb-5">
            {(to || subject) && (
              <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-b border-line pb-3.5 text-[13px] leading-[20px]">
                {to && <><dt className="text-ink-3">To</dt><dd className="truncate">{to}</dd></>}
                {subject && <><dt className="text-ink-3">Subject</dt><dd className="truncate">{subject}</dd></>}
              </dl>
            )}
            {paras.map((p) => (
              <Fragment key={p}>
                <p className="mb-3.5 last:mb-0">
                  {list.filter((s) => s.para === p).map((s, i) => {
                    const on = !!picked.length && s.id >= picked[0] && s.id <= picked[1] && !s.fixed
                    const noted = notes.some((n) => n.s === s.id)
                    return (
                      <Fragment key={s.id}>
                        {i > 0 && ' '}
                        <span
                          ref={(el) => { if (el) spans.current.set(s.id, el) }}
                          data-s={s.fixed ? undefined : s.id}
                          role={s.fixed ? undefined : 'button'}
                          tabIndex={s.fixed ? undefined : 0}
                          aria-pressed={s.fixed ? undefined : on}
                          onKeyDown={(e) => { if (!s.fixed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(on && mode === 'pick' ? [] : [s.id]) } }}
                          className={cn(
                            'rounded-[5px] box-decoration-clone py-[3px] outline-offset-1 transition-[background-color,box-shadow] duration-200',
                            !s.fixed && 'cursor-text',
                            on && !s.job ? 'bg-live-soft shadow-[0_0_0_2px_var(--live-soft)]' : noted ? 'bg-info-soft/70 shadow-[0_0_0_2px_color-mix(in_oklab,var(--info-soft)_70%,transparent)]' : !s.fixed && !s.job && 'hover:bg-hover hover:shadow-[0_0_0_2px_var(--hover)]',
                          )}
                        >
                          <Words s={s} still={still} leave={leave} />
                        </span>
                      </Fragment>
                    )
                  })}
                </p>
                <AnimatePresence initial={false}>
                  {(mode === 'work' || mode === 'review') && range[0]?.para === p && (
                    <Fold key="review" bleed>
                      <Review ref={keepRef} working={mode === 'work'} before={before} after={after} onPutBack={() => settle(false)} onKeep={keep} />
                    </Fold>
                  )}
                </AnimatePresence>
                <AnimatePresence initial={false}>
                  {notes.filter((n) => list.find((s) => s.id === n.s)?.para === p).map((n) => (
                    <Fold key={n.id} bleed>
                      <NoteCard note={n} sentence={say(list[n.s].words)} onClose={() => setNotes((all) => all.filter((x) => x.id !== n.id))} />
                    </Fold>
                  ))}
                </AnimatePresence>
              </Fragment>
            ))}
          </div>

          <AnimatePresence>
            {spot && (
              <motion.div
                key="bar"
                ref={bar}
                data-bar
                role="toolbar"
                aria-label="Change this part"
                initial={{ opacity: 0, y: spot.below ? -4 : 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                style={{ left: spot.x, top: spot.y }}
                className={cn('absolute z-10 max-w-full', spot.below ? 'origin-top-left' : 'origin-bottom-left -translate-y-full')}
                onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault() }}
              >
                <motion.div layout transition={move} style={{ borderRadius: 12 }} className="overflow-hidden bg-ink text-surface shadow-3">
                  {/* Swap stacks the old and new in one cell; a display class here would undo that and set them one above the other. */}
                  <Swap id={mode}>
                    {mode === 'pick' && (
                      <div className="flex items-center p-1">
                        <Tool onClick={() => setMode('ask')} label={`Ask about ${range.length > 1 ? 'these' : 'this'}`}><MessageCircleQuestion className="size-3.5" />Ask</Tool>
                        <span aria-hidden className="mx-1 h-4 w-px bg-surface/20" />
                        {styles.map((x) => <Tool key={x.id} onClick={() => void restyle(x.id)}>{x.label}</Tool>)}
                      </div>
                    )}
                    {mode === 'ask' && (
                      <form className="flex w-[min(380px,calc(100vw-64px))] items-center p-1 pl-3" onSubmit={(e) => { e.preventDefault(); void query() }}>
                        <input ref={field} value={question} onChange={(e) => setQuestion(e.target.value)} aria-label={`Ask about: ${say(range[0]?.words ?? [])}`} placeholder={`Ask about ${range.length > 1 ? 'these sentences' : 'this sentence'}`} className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] text-surface outline-none placeholder:text-surface/55 [caret-color:var(--surface)]" />
                        <button type="submit" aria-label="Ask" disabled={!question.trim()} className="press grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-ink disabled:opacity-35"><ArrowUp className="size-4" /></button>
                      </form>
                    )}
                  </Swap>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-[13px] text-ink-3"><span className="max-sm:hidden">Pick any sentence to change just that one.</span><span className="sm:hidden">Pick a sentence to change it.</span></p>
          <Button size="sm" variant="ghost" onClick={() => void copy()} className="shrink-0">
            <Swap id={copied ? 'y' : 'n'} align="end"><span className="flex items-center gap-1.5">{copied ? <><Check className="size-3.5 text-ok" strokeWidth={2.5} />Copied</> : <><Copy className="size-3.5" />Copy reply</>}</span></Swap>
          </Button>
        </div>
        {region}
      </section>
    </Kit>
  )
}

function Tool({ children, onClick, label, strong }: { children: React.ReactNode; onClick: () => void; label?: string; strong?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={cn('press flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap focus-visible:outline-surface', strong ? 'bg-surface text-ink hover:bg-surface/90' : 'text-surface/85 hover:bg-surface/12 hover:text-surface')}>
      {children}
    </button>
  )
}

/** What a sentence shows: its words, or, while it's being rewritten, the old and new together. */
function shown(s: Sentence): Shown[] {
  if (!s.job) return s.words.map((w) => ({ ...w, is: 'same' }))
  const { old, next, done } = s.job
  const fresh = next.split(/\s+/).filter(Boolean)
  /* A word still arriving isn't compared until it's whole. */
  const whole = done || /\s$/.test(next) ? fresh : fresh.slice(0, -1)
  const pairs = common(old, whole, (a, b) => a.text === b)
  const out: Shown[] = []
  let i = 0, j = 0
  const lastOld = pairs.at(-1)?.[0] ?? -1
  for (const [pi, pj] of pairs) {
    for (; i < pi; i++) out.push({ ...old[i], is: 'old' })
    for (; j < pj; j++) out.push({ key: `${s.id}n${j}`, text: whole[j], is: 'new' })
    out.push({ ...old[i], is: 'same' })
    i++; j++
  }
  for (; j < whole.length; j++) out.push({ key: `${s.id}n${j}`, text: whole[j], is: 'new' })
  /* Old words past the last match haven't been reached yet. Once it's finished, they're gone. */
  for (; i < old.length; i++) out.push({ ...old[i], is: done || i < lastOld ? 'old' : 'wait' })
  return out
}

/* Struck words fall away like petals, each with its own small turn, while they still hold their place. */
const tilt = (key: string) => ((key.charCodeAt(key.length - 1) * 37) % 17) - 8
const gone = { gone: (how: 'fall' | 'fade') => ({ opacity: 0, transition: how === 'fall' ? { duration: 0 } : exit }) }

function Words({ s, still, leave }: { s: Sentence; still: boolean; leave: 'fall' | 'fade' }) {
  const els = useRef(new Map<string, HTMLElement>())
  const prev = useRef(new Map<string, DOMRect>())
  /*
   * When the text reflows, a word that stays on its line slides to its new place,
   * and a word that moves to another line fades in there instead of crossing over
   * the words in between.
   */
  useLayoutEffect(() => {
    const next = new Map<string, DOMRect>()
    els.current.forEach((el, k) => { if (el.isConnected) next.set(k, el.getBoundingClientRect()); else els.current.delete(k) })
    if (!still) next.forEach((r, k) => {
      const was = prev.current.get(k)
      if (!was) return
      const dx = was.left - r.left, dy = was.top - r.top
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return
      const el = els.current.get(k)!
      if (Math.abs(dy) > 6) el.animate([{ opacity: 0, translate: `0 ${Math.sign(dy) * 3}px` }, { opacity: 1, translate: '0 0' }], { duration: 300, delay: 40, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'backwards' })
      else el.animate([{ translate: `${dx}px 0` }, { translate: '0 0' }], { duration: 360, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
    })
    prev.current = next
  })
  if (s.fixed) return <span className="whitespace-pre-line">{say(s.words).replace(/,\s(?=\S+$)/, ',\n')}</span>
  const view = shown(s)
  let fallen = 0
  /* Spaces are their own plain spans, so the text still wraps and copies like text while the words move. */
  return (
    <AnimatePresence initial={false} mode="popLayout" custom={still ? 'fade' : leave}>
      {view.flatMap((w, i) => {
        const on = w.is === 'new'
        const joinL = on && view[i - 1]?.is === 'new', joinR = on && view[i + 1]?.is === 'new'
        const word = (
          <motion.span
            key={w.key}
            ref={(el: HTMLSpanElement | null) => { if (el) els.current.set(w.key, el) }}
            initial={{ opacity: 0, filter: 'blur(2px)' }}
            animate={w.is === 'old' && s.job?.drop
              ? { opacity: 0, y: 16, rotate: tilt(w.key), filter: 'blur(1.5px)', transition: { duration: 0.5, ease: [0.5, 0, 0.9, 0.6], delay: (fallen++ % 10) * 0.03 } }
              : { opacity: 1, filter: 'blur(0px)', rotate: 0, y: 0, transition: enter }}
            variants={gone}
            exit="gone"
            className={cn(
              '-mx-[2.5px] inline-block rounded-[4px] px-[2.5px] leading-[20px] transition-[background-color,color,opacity] duration-300',
              on && 'bg-info-soft text-info',
              joinL && 'rounded-l-none',
              joinR && 'rounded-r-none',
              w.is === 'old' && 'text-ink-3 line-through decoration-[1.5px]',
              w.is === 'wait' && 'text-ink-3 opacity-70',
            )}
            style={w.wet ? { transitionDelay: `${Math.min(w.wet, 24) * 45}ms`, transitionDuration: '700ms' } : undefined}
          >
            {w.text}
          </motion.span>
        )
        return i ? [<motion.span key={`${w.key}_`} exit={{ opacity: 0, transition: exit }}> </motion.span>, word] : [word]
      })}
    </AnimatePresence>
  )
}

/** Sits in the text, under the paragraph being changed, so it never covers a word. */
function Review({ ref, working, before, after, onPutBack, onKeep }: { ref: React.Ref<HTMLButtonElement>; working: boolean; before: number; after: number; onPutBack: () => void; onKeep: () => void }) {
  const d = after - before
  return (
    <div data-bar className="pt-1 pb-4">
      <div className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-surface py-2 pr-2 pl-3.5 shadow-1">
        {/* Old and new length side by side, as two bars of ink. */}
        <div aria-hidden className="flex w-16 shrink-0 flex-col gap-[3px] max-sm:hidden">
          <span className="h-1 rounded-full bg-line-2" />
          <span className="h-1 rounded-full bg-info transition-[width] duration-300 ease-out" style={{ width: `${Math.min(100, (after / Math.max(1, before)) * 100)}%` }} />
        </div>
        <p className="min-w-0 flex-1 text-[13px] leading-[18px] whitespace-nowrap">
          {working ? <span className="thinking">Rewriting</span> : (
            <>
              <span className="font-medium text-ink nums">{d === 0 ? 'Same length' : `${Math.abs(d)} ${Math.abs(d) === 1 ? 'word' : 'words'} ${d < 0 ? 'shorter' : 'longer'}`}</span>
              <span className="text-ink-3 nums max-sm:hidden"> · {before} to {after}</span>
            </>
          )}
        </p>
        <div className={cn('flex shrink-0 items-center gap-1 transition-opacity duration-200', working && 'pointer-events-none opacity-0')}>
          <Button size="sm" variant="ghost" onClick={onPutBack} tabIndex={working ? -1 : undefined}><Undo2 className="size-3.5" />Put back</Button>
          <button ref={ref} type="button" onClick={onKeep} tabIndex={working ? -1 : undefined} className="press flex h-8 items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-medium text-surface hover:bg-ink/88"><Check className="size-3.5" strokeWidth={2.5} />Keep</button>
        </div>
      </div>
    </div>
  )
}

function NoteCard({ note, sentence, onClose }: { note: Note; sentence: string; onClose: () => void }) {
  const text = useReveal(note.a, !note.done)
  return (
    <div data-note className="pt-0.5 pb-4">
      <div className="rounded-xl bg-surface p-3.5 pr-2.5 shadow-1">
        <div className="flex items-start gap-2">
          <CornerDownRight className="mt-[3px] size-3.5 shrink-0 text-ink-3" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] leading-[20px] text-ink-3">“{sentence}”</p>
            <p className="text-[13px] leading-[20px] font-medium">{note.q}</p>
          </div>
          <button type="button" aria-label="Close note" onClick={onClose} className="hit grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><X className="size-3.5" /></button>
        </div>
        <div className="mt-1.5 pr-1.5 pl-5.5 text-[14px]">
          {text ? <Md text={text} live={!note.done} className="leading-[22px]" /> : <span className="thinking text-[13.5px]">Thinking</span>}
        </div>
      </div>
    </div>
  )
}
