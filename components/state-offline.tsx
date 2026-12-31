'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, CloudOff, Plus, RotateCw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Line = { id: string; text: string; /** A line with a box to tick. */ check?: boolean; done?: boolean }
type Props = {
  title: string
  /** Who, where, when. One short line under the title. */
  about?: string
  lines: Line[]
  /** Leave out to follow the device’s own connection. */
  online?: boolean
  /** Lines written on this device earlier that haven’t reached the server yet. */
  pending?: string[]
  /** Sends the whole note. Reject and it waits a moment and tries again; nothing is lost either way. */
  send: (lines: Line[]) => Promise<void>
  /** Keeps unsent lines in this browser under this key, so closing the tab can’t lose them. */
  storageKey?: string
}
type Phase = 'idle' | 'sending' | 'failed' | 'done'

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const watch = (tell: () => void) => { addEventListener('online', tell); addEventListener('offline', tell); return () => { removeEventListener('online', tell); removeEventListener('offline', tell) } }
const RETRY = 4
let made = 0
const fresh = () => `line-${Date.now().toString(36)}-${made++}`

/**
 * A note that never loses a word to a bad connection, and shows you which
 * words are safe. Anything that hasn’t reached the server yet is in wet ink,
 * with a drop in the margin. Offline, it stays wet and is kept on the device.
 * When the connection comes back, the lines dry one by one as they land.
 */
export function StateOffline({ title, about, lines: initial, online: told, pending = [], send, storageKey }: Props) {
  const device = useSyncExternalStore(watch, () => navigator.onLine, () => true)
  const online = told ?? device
  const kept = useRef(storageKey ? read(storageKey) : null)
  const [lines, setLines] = useState<Line[]>(() => kept.current?.lines ?? initial)
  const [wet, setWet] = useState<string[]>(() => kept.current?.wet ?? pending)
  const [phase, setPhase] = useState<Phase>('idle')
  const [count, setCount] = useState(0)
  const [retryIn, setRetryIn] = useState(0)
  const [typing, setTyping] = useState(0)
  const [attempt, setAttempt] = useState(0)
  /* Lines that dried a moment ago, for the ring their drop leaves as it soaks in. */
  const [soaked, setSoaked] = useState<string[]>([])
  const fields = useRef(new Map<string, HTMLTextAreaElement>())
  const focusAfter = useRef<{ id: string; at: 'start' | 'end' } | null>(null)
  const latest = useRef({ lines, wet })
  latest.current = { lines, wet }
  const still = useStill()
  const [say, region] = useAnnouncer()
  const id = useId()
  /* The banner only talks about sending when there was something to recover from. */
  const [recovering, setRecovering] = useState(!online)
  const recoveringRef = useRef(recovering)
  recoveringRef.current = recovering
  useEffect(() => { if (!online) setRecovering(true) }, [online])


  /* Unsent lines live in this browser until the server has them. */
  useEffect(() => {
    if (!storageKey) return
    try {
      if (wet.length) localStorage.setItem(storageKey, JSON.stringify({ lines, wet }))
      else localStorage.removeItem(storageKey)
    } catch { /* Private mode or full: the ink still shows what hasn’t been sent. */ }
  }, [lines, wet, storageKey])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    say(online ? 'Back online' : 'You’re offline. What you write is kept on this device and sends itself when you’re back')
  }, [online, say])

  /* Online, ink dries a moment after you stop typing. Offline, it waits. */
  const running = useRef(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    if (!online || !wet.length || running.current || phase === 'failed') return
    const t = setTimeout(() => void sync(), 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, wet.length, typing, attempt, phase])
  const sync = async () => {
    if (running.current) return
    running.current = true
    const batch = latest.current.wet
    setCount(batch.length)
    setPhase('sending')
    try {
      await send(latest.current.lines)
    } catch {
      running.current = false
      if (!alive.current) return
      setPhase('failed')
      setRecovering(true)
      setRetryIn(RETRY)
      return
    }
    /* Dry in reading order, the way your eye would check them. */
    const order = latest.current.lines.map((l) => l.id).filter((x) => batch.includes(x))
    for (const x of order) {
      if (!alive.current) return
      setWet((w) => w.filter((y) => y !== x))
      if (!still) { setSoaked((k) => [...k, x]); setTimeout(() => alive.current && setSoaked((k) => k.filter((y) => y !== x)), 900) }
      await wait(still ? 0 : 240)
    }
    running.current = false
    if (!alive.current) return
    setPhase('done')
    if (recoveringRef.current) say(`${batch.length === 1 ? 'Your edit is' : `All ${batch.length} edits are`} saved`)
  }

  /* A failed send counts down, then tries again by itself. */
  useEffect(() => {
    if (phase !== 'failed' || !online) return
    if (retryIn <= 0) { setPhase('idle'); setAttempt((a) => a + 1); return }
    const t = setTimeout(() => setRetryIn((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, retryIn, online])
  useEffect(() => {
    if (phase !== 'done') return
    const t = setTimeout(() => { setPhase('idle'); setRecovering(false) }, 2400)
    return () => clearTimeout(t)
  }, [phase])
  useLayoutEffect(() => {
    const f = focusAfter.current
    if (!f) return
    focusAfter.current = null
    const el = fields.current.get(f.id)
    if (!el) return
    el.focus()
    const at = f.at === 'end' ? el.value.length : 0
    el.setSelectionRange(at, at)
  })

  const touch = (lineId: string) => {
    setWet((w) => (w.includes(lineId) ? w : [...w, lineId]))
    setTyping((n) => n + 1)
    if (phase === 'done') setPhase('idle')
  }
  const edit = (lineId: string, change: Partial<Line>) => {
    setLines((all) => all.map((l) => (l.id === lineId ? { ...l, ...change } : l)))
    touch(lineId)
  }
  const add = (after: number, line: Partial<Line> = {}) => {
    const fresh_ = { id: fresh(), text: '', ...line }
    setLines((all) => [...all.slice(0, after + 1), fresh_, ...all.slice(after + 1)])
    focusAfter.current = { id: fresh_.id, at: 'start' }
    touch(fresh_.id)
  }
  const remove = (index: number) => {
    const prev = lines[index - 1]
    if (!prev) return
    const gone = lines[index].id
    setLines((all) => all.filter((l) => l.id !== gone))
    setWet((w) => (w.includes(prev.id) ? w.filter((x) => x !== gone) : [...w.filter((x) => x !== gone), prev.id]))
    focusAfter.current = { id: prev.id, at: 'end' }
    setTyping((n) => n + 1)
  }

  const n = wet.length
  /* Back online, the banner changes its words where it is instead of closing and opening again. */
  const banner = !online ? 'offline' : phase === 'failed' ? 'failed' : !recovering ? null : phase === 'done' ? 'done' : phase === 'sending' || n > 0 ? 'sending' : null
  const status = !online
    ? n ? `${n} ${n === 1 ? 'edit' : 'edits'} on this device` : 'Offline'
    : phase === 'failed' ? 'Not sent yet' : phase === 'sending' ? 'Saving' : n ? 'Saving' : 'Saved'

  return (
    <Kit>
      <section
        aria-labelledby={`${id}-title`}
        className={cn(
          'relative w-full max-w-[560px] overflow-hidden rounded-[20px] bg-surface shadow-1',
          '[--wet:oklch(0.44_0.14_265)] [[data-theme=dark]_&]:[--wet:oklch(0.79_0.11_252)]',
        )}
      >
        <div aria-live="polite">
          <AnimatePresence initial={false}>
            {banner && (
              <Fold key="banner">
                <Banner kind={banner} count={phase === 'sending' || phase === 'done' ? count : n} retryIn={retryIn} onRetry={() => { setRetryIn(0) }} />
              </Fold>
            )}
          </AnimatePresence>
        </div>

        <div className="px-5 pt-5 pb-4 sm:px-7 sm:pt-6">
          <header className="flex items-start gap-x-3 gap-y-2.5 max-sm:flex-col">
            <div className="min-w-0 flex-1">
              <h3 id={`${id}-title`} className="text-[21px] leading-7 font-semibold tracking-[-0.015em] text-balance">{title}</h3>
              {about && <p className="mt-0.5 text-[13px] text-ink-3">{about}</p>}
            </div>
            <Status text={status} wet={n > 0 && phase !== 'sending'} busy={online && (phase === 'sending' || (n > 0 && phase !== 'failed'))} count={n} offline={!online} />
          </header>

          <ul className="mt-4 -ml-1" aria-label="Notes">
            {lines.map((l, i) => {
              const isWet = wet.includes(l.id)
              return (
                <li key={l.id} className="relative flex items-start gap-2.5 py-[5px] pl-4">
                  {/* The drop in the margin: here until the server has this line. */}
                  <AnimatePresence>
                    {isWet && (
                      <motion.span
                        key="drop"
                        aria-hidden
                        className="absolute top-[14px] left-0 size-[7px] rounded-full bg-(--wet) [background-image:radial-gradient(circle_at_35%_30%,oklch(1_0_0/0.55),transparent_45%)]"
                        initial={still ? false : { scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1, transition: { duration: 0.3, ease } }}
                        exit={{ scale: 0.2, opacity: 0, transition: { duration: still ? 0 : 0.6, ease } }}
                      />
                    )}
                  </AnimatePresence>
                  {soaked.includes(l.id) && (
                    <motion.span
                      aria-hidden
                      className="pointer-events-none absolute top-[14px] left-0 size-[7px] rounded-full shadow-[0_0_0_1px_var(--wet)]"
                      initial={{ scale: 1, opacity: 0.7 }}
                      animate={{ scale: 3.2, opacity: 0 }}
                      transition={{ duration: 0.8, ease }}
                    />
                  )}
                  {l.check && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={!!l.done}
                      aria-label={l.text || 'Empty item'}
                      onClick={() => edit(l.id, { done: !l.done })}
                      className={cn(
                        'press hit mt-[3px] grid size-[18px] shrink-0 place-items-center rounded-full transition-[background-color,box-shadow,color] duration-[900ms]',
                        l.done ? (isWet ? 'bg-(--wet) text-surface' : 'bg-ink text-surface') : isWet ? 'shadow-[inset_0_0_0_1.5px_var(--wet)]' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)] hover:shadow-[inset_0_0_0_1.5px_var(--ink-3)]',
                      )}
                    >
                      <Check className={cn('size-3 transition-[opacity,scale] duration-150', l.done ? 'opacity-100' : 'scale-50 opacity-0')} strokeWidth={3} />
                    </button>
                  )}
                  <Field
                    value={l.text}
                    label={l.check ? `Item ${i + 1}` : `Note ${i + 1}`}
                    register={(el) => { if (el) fields.current.set(l.id, el); else fields.current.delete(l.id) }}
                    onChange={(text) => edit(l.id, { text })}
                    onEnter={(before, after) => { setLines((all) => all.map((x) => (x.id === l.id ? { ...x, text: before } : x))); add(i, { text: after, check: l.check }) }}
                    onEmptyBackspace={() => remove(i)}
                    className={cn(
                      'transition-colors duration-[1100ms]',
                      isWet ? 'text-(--wet)' : l.done ? 'text-ink-3' : 'text-ink',
                      l.done && 'line-through decoration-current/40',
                    )}
                  />
                </li>
              )
            })}
          </ul>
          <button type="button" onClick={() => add(lines.length - 1)} className="press mt-1.5 ml-3 flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-ink-3 hover:bg-hover hover:text-ink">
            <Plus className="size-3.5" />Add a line
          </button>
        </div>
        {region}
      </section>
    </Kit>
  )
}

function Banner({ kind, count, retryIn, onRetry }: { kind: 'offline' | 'failed' | 'sending' | 'done'; count: number; retryIn: number; onRetry: () => void }) {
  const calm = kind === 'offline' || kind === 'failed'
  return (
    <div className={cn('flex items-start gap-3 px-5 py-3.5 transition-colors duration-500 sm:px-7', calm ? 'bg-[color-mix(in_oklab,var(--surface),var(--wet)_7%)]' : 'bg-ok-soft')}>
      <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center transition-colors duration-500', calm ? 'text-(--wet)' : 'text-ok')}>
        <Swap id={calm ? 'off' : kind} align="center">
          {kind === 'offline' || kind === 'failed' ? <CloudOff className="size-[18px]" /> : kind === 'sending' ? <span className="block size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : <Check className="size-[18px]" strokeWidth={2.5} />}
        </Swap>
      </span>
      <div className="min-w-0 flex-1 text-[13.5px] leading-5">
        <Swap id={kind}>
          {kind === 'offline' ? (
            <p><b className="font-semibold">You’re offline.</b> <span className="text-ink-2">What you write is kept on this device, even if you close the tab, and sends itself when you’re back.</span></p>
          ) : kind === 'failed' ? (
            <p><b className="font-semibold">Can’t reach the server yet.</b> <span className="text-ink-2">Your edits are safe here. <span className="nums">Trying again in {retryIn}s.</span></span></p>
          ) : kind === 'sending' ? (
            <p><b className="font-semibold">Back online.</b> <span className="text-ink-2">Sending {count} {count === 1 ? 'edit' : 'edits'}.</span></p>
          ) : (
            <p><b className="font-semibold">{count === 1 ? 'Your edit is saved.' : `All ${count} edits saved.`}</b> <span className="text-ink-2">Nothing was lost.</span></p>
          )}
        </Swap>
      </div>
      {kind === 'failed' && (
        <button type="button" onClick={onRetry} className="press -my-1 flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-ink hover:bg-hover">
          <RotateCw className="size-3.5" />Try now
        </button>
      )}
    </div>
  )
}

function Status({ text, wet, busy, count, offline }: { text: string; wet: boolean; busy: boolean; count: number; offline: boolean }) {
  return (
    <span className="flex h-7 shrink-0 items-center gap-2 rounded-full sm:mt-1 bg-sunken pr-3 pl-2.5 text-[12.5px] font-medium text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">
      <span className="relative grid size-2 place-items-center">
        <span className={cn('size-2 rounded-full transition-colors duration-500', wet ? 'bg-(--wet)' : busy ? 'bg-ink-3' : 'bg-ok')} />
        {busy && <span className="absolute inset-0 animate-ping rounded-full bg-ink-3/60 motion-reduce:hidden" />}
      </span>
      {offline && count > 0 ? (
        <span className="nums flex items-baseline">
          <RollingNumber value={String(count)} />&nbsp;{count === 1 ? 'edit' : 'edits'} on this device
        </span>
      ) : (
        <Swap id={text} align="end">{text}</Swap>
      )}
    </span>
  )
}

/** A text area that is exactly as tall as its words. Enter starts a new line; Backspace on an empty one joins it to the line above. */
function Field({ value, label, className, register, onChange, onEnter, onEmptyBackspace }: {
  value: string; label: string; className?: string
  register: (el: HTMLTextAreaElement | null) => void
  onChange: (text: string) => void; onEnter: (before: string, after: string) => void; onEmptyBackspace: () => void
}) {
  const el = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const t = el.current!
    const fit = () => { t.style.height = '0px'; t.style.height = `${t.scrollHeight}px` }
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(t.parentElement!)
    return () => seen.disconnect()
  }, [value])
  return (
    <textarea
      ref={(t) => { el.current = t; register(t) }}
      value={value}
      rows={1}
      aria-label={label}
      spellCheck
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        const t = e.currentTarget
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault()
          onEnter(t.value.slice(0, t.selectionStart), t.value.slice(t.selectionEnd))
        } else if (e.key === 'Backspace' && t.value === '') {
          e.preventDefault()
          onEmptyBackspace()
        }
      }}
      className={cn('block min-w-0 flex-1 resize-none overflow-hidden bg-transparent text-[15px] leading-6 outline-none max-sm:text-[16px]', className)}
    />
  )
}

function read(key: string): { lines: Line[]; wet: string[] } | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v && Array.isArray(v.lines) && Array.isArray(v.wet) ? v : null
  } catch { return null }
}
