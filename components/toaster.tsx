'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, CircleAlert, X } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { move } from './lib/motion'

type Action = { label: string; run: () => void }
export type Toast = { id: number; text: string; detail?: string; kind: 'info' | 'done' | 'busy' | 'problem'; action?: Action; count: number; /** Bumped to start the clock again. */ round: number }
type New = { text: string; detail?: string; kind?: Toast['kind']; action?: Action }

export type Toasts = {
  toasts: Toast[]
  /** Shows one and gives back its id. */
  push: (toast: New) => number
  dismiss: (id: number) => void
  /** One toast that follows a piece of work from start to finish, and offers another try if it fails. */
  track: (work: () => Promise<unknown>, text: { doing: string; done: string; failed: string }) => void
}

export function useToaster(): Toasts {
  const [toasts, setToasts] = useState<Toast[]>([])
  const next = useRef(1)
  const api = useMemo(() => {
    const dismiss = (id: number) => setToasts((all) => all.filter((t) => t.id !== id))
    const push = (t: New) => {
      const id = next.current++
      setToasts((all) => {
        /* The same news twice is one toast with a count, not two toasts. */
        const same = all.find((x) => x.text === t.text && x.detail === t.detail && x.kind === (t.kind ?? 'info') && !t.action)
        if (same) return [...all.filter((x) => x !== same), { ...same, count: same.count + 1, round: same.round + 1 }]
        return [...all, { id, count: 1, round: 0, ...t, kind: t.kind ?? 'info' }]
      })
      return id
    }
    const change = (id: number, t: New) => setToasts((all) => (all.some((x) => x.id === id) ? all.map((x) => (x.id === id ? { ...x, detail: undefined, action: undefined, ...t, round: x.round + 1 } as Toast : x)) : [...all, { id, count: 1, round: 0, ...t, kind: t.kind ?? 'info' }]))
    /** One toast that follows a piece of work from start to finish. */
    const track = (work: () => Promise<unknown>, text: { doing: string; done: string; failed: string }) => {
      const id = push({ text: text.doing, kind: 'busy' })
      const go = () => {
        change(id, { text: text.doing, kind: 'busy' })
        work().then(() => change(id, { text: text.done, kind: 'done' }), (e: Error) => change(id, { text: text.failed, detail: e.message, kind: 'problem', action: { label: 'Try again', run: go } }))
      }
      go()
    }
    return { push, dismiss, track }
  }, [])
  return { toasts, ...api }
}

const LIFE = 6000
const GAP = 8

/**
 * Newest in front, the rest tucked behind it. Point at the stack and it fans
 * out and every clock stops. Problems have no clock: they wait for you.
 */
export function Toaster({ toasts, dismiss, className }: { toasts: Toast[]; dismiss: (id: number) => void; className?: string }) {
  const [open, setOpen] = useState(false)
  const [away, setAway] = useState(false)
  const [heights, setHeights] = useState<Record<number, number>>({})
  const [say, region] = useAnnouncer()
  const latest = toasts.at(-1)

  useEffect(() => { if (latest) say([latest.text, latest.detail, latest.count > 1 && `${latest.count} times`].filter(Boolean).join('. ')) }, [latest, say])
  useEffect(() => {
    const look = () => setAway(document.hidden)
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])

  const list = useRef<HTMLOListElement>(null)
  const remove = (id: number) => {
    const el = list.current
    const had = el?.contains(document.activeElement)
    if (toasts.length === 1) setOpen(false)
    dismiss(id)
    /* Pass the keyboard on to the next one instead of dropping it. */
    if (had) requestAnimationFrame(() => el?.querySelector<HTMLElement>('li:not([style*="pointer-events: none"]) button:last-of-type')?.focus())
  }
  const order = [...toasts].reverse()
  const front = heights[order[0]?.id] ?? 0
  const total = order.reduce((n, t) => n + (heights[t.id] ?? 0) + GAP, 0)
  return (
    <Kit>
      <ol
        ref={list}
        aria-label="Notifications"
        onPointerEnter={(e) => e.pointerType !== 'touch' && setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
        className={cn('fixed right-4 bottom-4 z-50 w-[min(360px,calc(100%-32px))]', className)}
        style={{ height: open ? total : front, pointerEvents: toasts.length ? 'auto' : 'none' }}
      >
        <AnimatePresence>
          {order.map((t, i) => (
            <Item
              key={t.id}
              toast={t}
              depth={i}
              open={open}
              paused={open || away}
              front={front}
              own={heights[t.id]}
              offset={order.slice(0, i).reduce((n, x) => n + (heights[x.id] ?? 0) + GAP, 0)}
              onHeight={(h) => setHeights((all) => (all[t.id] === h ? all : { ...all, [t.id]: h }))}
              onDismiss={() => remove(t.id)}
            />
          ))}
        </AnimatePresence>
      </ol>
      {region}
    </Kit>
  )
}

function Item({ toast: t, depth, open, paused, front, own, offset, onHeight, onDismiss }: { toast: Toast; depth: number; open: boolean; paused: boolean; front: number; own?: number; offset: number; onHeight: (h: number) => void; onDismiss: () => void }) {
  const body = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const fade = useTransform(x, [0, 160], [1, 0.3])
  const report = useRef(onHeight)
  useLayoutEffect(() => { report.current = onHeight })
  useLayoutEffect(() => {
    const el = body.current!
    const seen = new ResizeObserver(() => report.current(el.offsetHeight))
    report.current(el.offsetHeight)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  const hidden = !open && depth > 2
  const lasts = t.kind === 'busy' || t.kind === 'problem'

  return (
    <motion.li
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0.06, right: 1 }}
      dragMomentum={false}
      onDragEnd={(_, info: PanInfo) => (info.offset.x > 110 || info.velocity.x > 500) && onDismiss()}
      initial={{ y: 24, opacity: 0, scale: 1 }}
      animate={{ y: open ? -offset : -depth * 9, scale: open ? 1 : 1 - depth * 0.045, opacity: hidden ? 0 : 1 }}
      exit={{ opacity: 0, x: x.get() > 60 ? 380 : 0, scale: x.get() > 60 ? 1 : 0.97, transition: { duration: 0.16 }, pointerEvents: 'none' }}
      transition={move}
      style={{ x, zIndex: 100 - depth, transformOrigin: '50% 100%' }}
      className={cn('absolute inset-x-0 bottom-0 touch-pan-y cursor-grab active:cursor-grabbing', hidden && 'pointer-events-none')}
    >
      <motion.div style={{ opacity: fade }}>
        {/* Tucked behind, every toast is as tall as the front one, so the edges line up.
            Always a real number, because a height can't glide from "auto". */}
        <div className="overflow-hidden rounded-xl bg-raised shadow-3 transition-[height] duration-200 ease-out" style={{ height: !open && depth > 0 ? front || own : own }}>
          <div ref={body} className={cn('flex items-start gap-3 py-3 pr-2.5 pl-3.5 transition-opacity duration-150', !open && depth > 0 && 'opacity-0')}>
            <span className="relative mt-0.5 grid size-4 shrink-0 place-items-center">
              <Swap id={t.kind} align="center"><Mark kind={t.kind} /></Swap>
              {!lasts && (
                <svg key={t.round} aria-hidden viewBox="0 0 24 24" className="absolute -inset-1 -rotate-90">
                  <circle cx="12" cy="12" r="11" pathLength="1" fill="none" stroke="var(--line-2)" strokeWidth="1.5" strokeDasharray="1" className="toast-clock" style={{ animationDuration: `${LIFE}ms`, animationPlayState: paused ? 'paused' : 'running' }} onAnimationEnd={onDismiss} />
                </svg>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-pretty">
                {t.text}
                {t.count > 1 && <motion.span key={t.count} initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={move} className="nums ml-1.5 inline-block rounded-full bg-press px-1.5 text-[12px] leading-[18px]">×{t.count}</motion.span>}
              </p>
              {t.detail && <p className="text-[13px] text-pretty text-ink-2">{t.detail}</p>}
            </div>
            {t.action && (
              <button type="button" onClick={() => { t.action!.run(); if (t.kind !== 'problem') onDismiss() }} className={cn('press hit -my-1 h-7 shrink-0 rounded-md px-2 text-[13px] font-medium', t.kind === 'problem' ? 'bg-live text-live-ink' : 'bg-hover hover:bg-press')}>
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label={`Dismiss: ${t.text}`} onClick={onDismiss} className="press hit -my-1 grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><X className="size-3.5" /></button>
          </div>
        </div>
      </motion.div>
    </motion.li>
  )
}

function Mark({ kind }: { kind: Toast['kind'] }) {
  if (kind === 'busy') return <span className="block size-4 animate-spin rounded-full border-2 border-line-2 border-t-ink motion-reduce:animate-none" />
  if (kind === 'problem') return <CircleAlert className="size-4 text-bad" />
  if (kind === 'done') return <span className="grid size-4 place-items-center rounded-full bg-ok text-surface"><Check className="size-2.5" strokeWidth={3.5} /></span>
  return <span className="mx-1 my-1 block size-2 rounded-full bg-ink" />
}
