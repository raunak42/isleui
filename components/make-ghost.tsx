'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

type Props = {
  title: string
  /** Small, above the title: where this is going. */
  meta?: string
  initial: string
  /**
   * What might come next, given everything before the caret. Start it with the space or line break it needs.
   * Return null for nothing. Slow answers are fine; one that arrives after the text has moved on is dropped.
   */
  suggest: (before: string) => string | null | Promise<string | null>
  onChange?: (text: string) => void
}

/** A stretch of text that was just taken, still drying. `n` is its place in the run, so a long take inks in left to right. */
type Fresh = { from: number; to: number; id: number; n: number }

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
/* Each take is one word with whatever space or line breaks come before it, so "\n\nSee" is one word. */
const nextWord = (s: string) => s.match(/^\s*\S+/)?.[0] ?? s
const words = (s: string) => s.match(/\s*\S+/g) ?? []
const count = (s: string) => s.split(/\s+/).filter(Boolean).length
let uid = 0

/**
 * A writing page where the next few words wait after the caret as soft ghost text. Tab takes one word, → takes
 * the rest, and pointing at any ghost word shows how much a click would take. The usual version is all or
 * nothing; here you keep the half you like and write the rest yourself. Typing the same letters it was going to
 * suggest keeps the suggestion going rather than throwing it away.
 */
export function MakeGhost({ title, meta, initial, suggest, onChange }: Props) {
  const [text, setText] = useState(initial)
  const [ghost, setGhost] = useState('')
  const [leaving, setLeaving] = useState<{ id: number; text: string } | null>(null)
  const [ghostId, setGhostId] = useState(0)
  const [fresh, setFresh] = useState<Fresh[]>([])
  const [atEnd, setAtEnd] = useState(true)
  const [hover, setHover] = useState<number | null>(null)
  const [taken, setTaken] = useState(0)
  const [focused, setFocused] = useState(false)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const id = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  const mirror = useRef<HTMLDivElement>(null)
  const ask = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const takingNow = useRef(false)
  const composing = useRef(false)
  const muted = useRef(false)
  const animated = useRef(new Set<string>())
  const textRef = useRef(text)
  textRef.current = text

  const request = useCallback((before: string, wait: number) => {
    clearTimeout(timer.current)
    const n = ++ask.current
    timer.current = setTimeout(async () => {
      const out = await suggest(before)
      if (n !== ask.current || !out || textRef.current !== before) return
      setGhost(out)
      setGhostId(++uid)
      say(`Suggestion: ${out.trim()}. Tab takes a word, right arrow takes the rest.`)
    }, wait)
  }, [suggest, say])

  useEffect(() => {
    request(initial, 700)
    return () => clearTimeout(timer.current)
  }, [initial, request])

  /* Old ghost words fade where they stood instead of vanishing under your typing. */
  const dropGhost = (from: string) => {
    if (!from) return
    setLeaving({ id: ++uid, text: from })
    setGhost('')
    ask.current++
  }
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => setLeaving(null), 160)
    return () => clearTimeout(t)
  }, [leaving])

  /* Freshly taken words dry in about a second. After that they're just text. */
  useEffect(() => {
    if (!fresh.length) return
    const t = setTimeout(() => setFresh([]), 1400 + fresh.length * 40)
    return () => clearTimeout(t)
  }, [fresh])

  const change = (next: string) => {
    const prev = textRef.current
    setText(next)
    onChange?.(next)
    setHover(null)
    const added = next.startsWith(prev) ? next.slice(prev.length) : null
    if (added !== null && added && ghost && ghost.startsWith(added)) {
      const rest = ghost.slice(added.length)
      setGhost(rest)
      if (takingNow.current) {
        let at = prev.length
        const run = words(added).map((w, n) => ({ from: at, to: (at += w.length), id: ++uid, n }))
        setFresh(run)
        setTaken((t) => t + run.length)
      }
      if (!rest.trim()) {
        setGhost('')
        request(next, 900)
      }
    } else {
      dropGhost(ghost)
      setFresh([])
      if (!composing.current) request(next, 550)
    }
    takingNow.current = false
  }

  /* Goes through the browser's own typing, so Cmd Z gives the words back one take at a time. */
  const take = (piece: string) => {
    const el = area.current
    if (!piece || !el) return
    takingNow.current = true
    const end = el.value.length
    let typed = false
    if (document.activeElement === el) {
      el.setSelectionRange(end, end)
      typed = document.execCommand('insertText', false, piece)
    }
    if (!typed) change(textRef.current + piece)
    say(`Took: ${piece.trim()}`)
  }
  const takeUpTo = (i: number) => take(words(ghost).slice(0, i + 1).join(''))

  const syncCaret = () => {
    const el = area.current
    if (!el) return
    setAtEnd(el.selectionStart === el.value.length && el.selectionEnd === el.value.length)
  }

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget
    const end = el.selectionStart === el.value.length && el.selectionEnd === el.value.length
    if (!ghost || !end || composing.current || e.metaKey || e.ctrlKey || e.altKey) return
    /* Tab only takes when there's something to take. Otherwise it moves focus on, as it always does. */
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      take(nextWord(ghost))
    } else if (e.key === 'ArrowRight' && !e.shiftKey) {
      e.preventDefault()
      take(ghost)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      muted.current = true
      dropGhost(ghost)
      say('Suggestion dismissed')
    }
  }

  /* The textarea sits on top of the words it types, so a ghost word under the pointer is found by looking through it. */
  const ghostAt = (x: number, y: number) => {
    for (const el of document.elementsFromPoint(x, y)) {
      const g = (el as HTMLElement).dataset?.g
      if (g !== undefined && mirror.current?.contains(el)) return +g
    }
    return null
  }

  const shown = ghost && atEnd ? ghost : ''
  const ghostWords = words(shown)
  const total = count(text)

  /* Ink each new word in, and fade each new ghost word up, as soon as it's on the page. */
  useLayoutEffect(() => {
    const root = mirror.current
    if (!root) return
    root.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
      const key = el.dataset.anim!
      if (animated.current.has(key)) return
      animated.current.add(key)
      const n = +(el.dataset.n ?? 0)
      if (el.dataset.kind === 'fresh') {
        if (still) return
        el.animate(
          [
            { color: 'var(--g-ink)', textShadow: '0 0 10px var(--g-glow)', filter: 'blur(1.2px)' },
            { color: 'var(--g-ink)', textShadow: '0 0 6px var(--g-glow)', filter: 'blur(0)', offset: 0.3 },
            { color: 'var(--ink)', textShadow: '0 0 0 transparent', filter: 'blur(0)' },
          ],
          { duration: 1100, delay: n * 45, easing: EASE, fill: 'backwards' },
        )
      } else if (el.dataset.kind === 'ghost') {
        el.animate([{ opacity: 0, filter: still ? 'none' : 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: still ? 160 : 420, delay: still ? 0 : n * 55, easing: EASE, fill: 'backwards' })
      } else if (el.dataset.kind === 'leaving') {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: EASE, fill: 'forwards' })
      }
    })
    if (animated.current.size > 400) animated.current.clear()
  })

  /* Pointing at a ghost word lays one wash from the caret to it: what a click would take, as a single stroke. */
  const ghostSpan = (w: string, i: number) => (
    <span key={`${ghostId}-${i}`} data-g={i} data-anim={`g${ghostId}-${i}`} data-kind="ghost" data-n={i}>
      {w}
    </span>
  )
  const lead = ghostWords[0]?.match(/^\s*/)?.[0] ?? ''
  const ghostView =
    hover === null || !ghostWords.length ? (
      <span className="text-[var(--g-soft)]">{ghostWords.map(ghostSpan)}</span>
    ) : (
      <>
        <span className="text-[var(--g-soft)]">{lead}</span>
        <span className="rounded-[5px] bg-[linear-gradient(90deg,var(--g-wash),var(--g-wash)_calc(100%-14px),transparent)] text-[var(--g-ink)] [box-decoration-break:clone]">
          {ghostWords.slice(0, hover + 1).map((w, i) => ghostSpan(i === 0 ? w.slice(lead.length) : w, i))}
        </span>
        <span className="text-[var(--g-soft)]">{ghostWords.slice(hover + 1).map((w, i) => ghostSpan(w, i + hover + 1))}</span>
      </>
    )

  const segments: React.ReactNode[] = []
  let at = 0
  for (const f of fresh) {
    if (f.from < at || f.to > text.length) continue
    if (f.from > at) segments.push(text.slice(at, f.from))
    segments.push(
      <span key={f.id} data-anim={`f${f.id}`} data-kind="fresh" data-n={f.n}>
        {text.slice(f.from, f.to)}
      </span>,
    )
    at = f.to
  }
  segments.push(text.slice(at))

  return (
    <Kit>
      <section
        aria-labelledby={`${id}-title`}
        className="w-full max-w-[720px] rounded-[28px] bg-[linear-gradient(180deg,var(--g-desk),var(--g-desk-2))] p-2 shadow-1 sm:p-2.5 [--g-desk:oklch(0.968_0.02_186)] [--g-desk-2:oklch(0.94_0.034_188)] [[data-theme=dark]_&]:[--g-desk-2:oklch(0.235_0.03_192)] [[data-theme=dark]_&]:[--g-desk:oklch(0.215_0.018_190)]"
        /* The family's aqua, worked out from the theme's own colors so dark mode takes care of itself. */
        style={
          {
            '--g-ink': 'color-mix(in oklch, var(--info) 55%, var(--ok))',
            '--g-soft': 'color-mix(in oklab, var(--g-ink) 38%, color-mix(in oklab, var(--ink-3) 62%, var(--surface)))',
            '--g-wash': 'color-mix(in oklab, var(--g-ink) 15%, transparent)',
            '--g-glow': 'color-mix(in oklab, var(--g-ink) 55%, transparent)',
          } as CSSProperties
        }
      >
        {/* A sheet of paper on a pale aqua desk. The keys live on the desk, out of the writing. */}
        <div className="rounded-[20px] bg-surface shadow-2">
          <div className="px-5 pt-6 pb-2 sm:px-10 sm:pt-10">
            {meta && <p className="text-[13px] text-ink-3">{meta}</p>}
            <h2 id={`${id}-title`} className="mt-1.5 text-[clamp(26px,4vw,32px)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">{title}</h2>
          </div>

          <div
            className="relative mx-5 mt-5 pb-8 text-[17px] leading-[30px] tracking-[-0.006em] sm:mx-10 sm:text-[19px] sm:leading-[33px]"
            onPointerMove={(e) => {
              if (e.pointerType === 'touch') return
              const g = ghostAt(e.clientX, e.clientY)
              if (g !== hover) setHover(g)
            }}
            onPointerLeave={() => setHover(null)}
            onPointerDown={(e) => {
              const g = ghostAt(e.clientX, e.clientY)
              if (g === null) return
              e.preventDefault()
              if (e.pointerType !== 'touch') area.current?.focus()
              takeUpTo(g)
              setHover(null)
            }}
          >
            <div ref={mirror} aria-hidden className="break-words whitespace-pre-wrap">
              {segments}
              {!focused && atEnd && <Caret still={still} />}
              {leaving && !shown && (
                <span key={leaving.id} data-anim={`l${leaving.id}`} data-kind="leaving" className="text-[var(--g-soft)]">
                  {leaving.text}
                </span>
              )}
              {ghostView}
              {/* Keeps a trailing line break as tall as the textarea draws it. */}
              {'\u200b'}
            </div>
            <textarea
              ref={area}
              value={text}
              spellCheck={false}
              aria-label={title}
              aria-describedby={`${id}-keys`}
              onChange={(e) => change(e.target.value)}
              onKeyDown={onKey}
              onSelect={syncCaret}
              onKeyUp={syncCaret}
              onFocus={() => {
                setFocused(true)
                syncCaret()
              }}
              onBlur={() => setFocused(false)}
              onCompositionStart={() => (composing.current = true)}
              onCompositionEnd={(e) => {
                composing.current = false
                request(e.currentTarget.value, 550)
              }}
              onInput={() => (muted.current = false)}
              className={cn(
                'absolute inset-0 size-full resize-none overflow-hidden bg-transparent break-words whitespace-pre-wrap text-transparent outline-none',
                'selection:bg-[color-mix(in_oklab,var(--live)_42%,transparent)] selection:text-transparent',
                hover !== null && 'cursor-pointer',
              )}
            />
          </div>

        </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-1 pt-2 pb-0.5 sm:px-3">
            <div id={`${id}-keys`} className="flex items-center gap-1">
              <Key k="Tab" label="Take a word" short="Word" disabled={!shown} onPress={() => take(nextWord(ghost))} />
              <Key k="→" label="Take the rest" short="All" disabled={!shown} onPress={() => take(ghost)} />
              <Key k="Esc" label="Not now" short="Skip" disabled={!shown} onPress={() => { muted.current = true; dropGhost(ghost) }} />
            </div>
            <p className="ml-auto flex items-baseline gap-1 pr-2 text-[13px] text-ink-3 max-[400px]:hidden">
              <RollingNumber value={String(total)} className="text-ink-2" />
              <span>words</span>
              {taken > 0 && (
                <>
                  <span aria-hidden>·</span>
                  <RollingNumber value={String(taken)} className="text-[var(--g-ink)]" />
                  <span>suggested</span>
                </>
              )}
            </p>
          </div>
        {region}
      </section>
    </Kit>
  )
}

function Key({ k, label, short, disabled, onPress }: { k: string; label: string; short: string; disabled: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      aria-disabled={disabled || undefined}
      aria-label={`${label} (${k === '→' ? 'Right arrow' : k})`}
      /* Keeps the caret where it is, so the take lands in the text and Cmd Z can undo it. */
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => !disabled && onPress()}
      className={cn(
        'press flex h-9 items-center gap-2 rounded-[10px] px-2 text-[13px] transition-[opacity,background-color,color] duration-200',
        disabled ? 'cursor-default text-ink-3 opacity-55' : 'text-ink-2 hover:bg-hover hover:text-ink',
      )}
    >
      <kbd className="grid h-6 min-w-6 place-items-center rounded-md bg-sunken px-1.5 font-sans text-[12px] font-medium text-ink-2 shadow-[inset_0_0_0_1px_var(--line-2),0_1px_0_var(--line-2)]">{k}</kbd>
      <span className="max-sm:hidden">{label}</span>
      <span className="sm:hidden">{short}</span>
    </button>
  )
}

/* Where you'd carry on writing, drawn while the page isn't focused, so the still frame reads as a page mid-sentence. */
function Caret({ still }: { still: boolean }) {
  return (
    <span
      className={cn('relative -mr-[2px] inline-block h-[1.15em] w-[2px] translate-y-[0.2em] rounded-full bg-[var(--g-ink)]', !still && 'animate-[ghost-caret_1.1s_steps(1)_infinite]')}
    >
      <style>{'@keyframes ghost-caret{50%{opacity:0}}'}</style>
    </span>
  )
}
