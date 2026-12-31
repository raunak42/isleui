'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Archive, ChevronUp, Trash2, Undo2, X } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { ease, fold, move } from './lib/motion'
import { useStill } from './lib/still'

export type Request = { id: string; title: string; who: string; client: string; when: string }
export type How = 'archived' | 'deleted'
type Box = { x: number; y: number; w: number }
type Slip = { id: string; how: How; from?: Box; /** How wide the row was when it left, so the paper copy is the same row, smaller. */ w?: number }

type Props = {
  title: string
  requests: Request[]
  /** Already in the pocket when it opens, oldest first, so undo can survive a trip to another page. */
  pocketed?: { id: string; how: How }[]
  /** How long the pocket waits after the last change before it lets go, in ms. */
  life?: number
  /** The pocket has let go: these are archived or deleted for real now. */
  onCommit?: (gone: { id: string; how: How }[]) => void
}

const ROW = 60
const SIDE = 12
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * Undo you can see. What you archive doesn’t vanish: it flies into the toast
 * and waits there as a paper copy of itself, peeking out of a pocket. Archive
 * more and they pile up in the same pocket instead of stacking toasts up the
 * screen. Open the pocket to put back any one of them, and it flies home to
 * the exact place it left.
 */
export function StateToasts({ title, requests, pocketed = [], life = 6000, onCommit }: Props) {
  const root = useRef<HTMLElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const undoRef = useRef<HTMLButtonElement>(null)
  const actions = useRef(new Map<string, HTMLButtonElement>())
  const [slips, setSlips] = useState<Slip[]>(() => [...pocketed].reverse())
  const [back, setBack] = useState<Record<string, Box>>({})
  const [rowW, setRowW] = useState(0)
  const [round, setRound] = useState(0)
  const [tick, setTick] = useState(0)
  const focusNext = useRef<{ index: number; how: How } | null>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  /* Never shorter than it opened, so clearing rows doesn’t pull the page up under your pointer. */
  const [start] = useState(() => requests.length - pocketed.length)
  const away = new Set(slips.map((s) => s.id))
  const shown = requests.filter((r) => !away.has(r.id))
  const byId = new Map(requests.map((r) => [r.id, r]))
  const place = useCallback(() => root.current!.getBoundingClientRect(), [])

  useLayoutEffect(() => {
    const el = list.current!
    const seen = new ResizeObserver(() => setRowW(el.clientWidth - 2 * 8))
    setRowW(el.clientWidth - 2 * 8)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  /* After the list has changed, hand the keyboard to the row that slid into the gap, so Enter can keep clearing. */
  useEffect(() => {
    const want = focusNext.current
    if (!want) return
    focusNext.current = null
    const next = shown[Math.min(want.index, shown.length - 1)]
    const el = next && actions.current.get(`${next.id}:${want.how}`)
    ;(el ?? undoRef.current)?.focus({ preventScroll: true })
  })

  const pocket = (r: Request, how: How, el: HTMLElement | null, byKeyboard: boolean) => {
    const o = place(), b = el?.getBoundingClientRect()
    const from = b && { x: b.left - o.left, y: b.top - o.top, w: b.width }
    if (byKeyboard) focusNext.current = { index: shown.indexOf(r), how }
    setSlips((all) => [{ id: r.id, how, from, w: b?.width ?? rowW }, ...all])
    setTick((t) => t + 1)
    say(`${how === 'archived' ? 'Archived' : 'Deleted'} ${r.title}. ${mac ? 'Command' : 'Control'} Z puts it back`)
  }
  const restore = (id: string, el?: HTMLElement | null) => {
    const o = place(), b = el?.getBoundingClientRect()
    if (b) setBack((all) => ({ ...all, [id]: { x: b.left - o.left, y: b.top - o.top, w: b.width } }))
    setSlips((all) => all.filter((s) => s.id !== id))
    setTick((t) => t + 1)
    say(`Put back ${byId.get(id)?.title ?? ''}`)
  }
  const commit = () => {
    if (!slips.length) return
    onCommit?.([...slips].reverse().map(({ id, how }) => ({ id, how })))
    setSlips([])
    setRound((r) => r + 1)
  }

  /* ⌘Z / Ctrl Z, unless you’re typing somewhere that has its own undo. */
  const undoLatest = useRef<() => void>(() => {})
  undoLatest.current = () => {
    const s = slips[0]
    if (s) restore(s.id, root.current?.querySelector<HTMLElement>(`[data-slip="${s.id}"]`))
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || e.shiftKey || e.altKey || !(mac ? e.metaKey : e.ctrlKey)) return
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, [contenteditable="true"]')) return
      if (t !== document.body && !root.current?.contains(t)) return
      if (!root.current?.querySelector('[data-slip]')) return
      e.preventDefault()
      undoLatest.current()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  return (
    <Kit>
      <section
        ref={root}
        aria-label={title}
        className="relative w-full max-w-[620px] rounded-2xl bg-surface shadow-1 [--pocket-ink:oklch(0.98_0_0)] [--pocket:oklch(0.235_0.004_260)] [[data-theme=dark]_&]:[--pocket:oklch(0.33_0.005_260)]"
      >
        <header className="flex items-baseline justify-between gap-3 px-5 pt-5 pb-2">
          <h3 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
          <p className="text-[13px] text-ink-3">
            <RollingNumber value={String(shown.length)} /> waiting
          </p>
        </header>
        <ul ref={list} aria-label={`${title}, ${shown.length} waiting`} className="px-2 pb-(--pad) [--pad:92px] max-sm:[--pad:112px]" style={{ minHeight: `calc(${start * ROW}px + var(--pad))` }}>
          <AnimatePresence initial={false}>
            {shown.map((r, index) => (
              <Row
                key={r.id}
                request={r}
                from={back[r.id]}
                place={place}
                still={still}
                onLanded={() => setBack(({ [r.id]: _, ...rest }) => rest)}
                register={(how, el) => { const k = `${r.id}:${how}`; if (el) actions.current.set(k, el); else actions.current.delete(k) }}
                onPocket={(how, el, byKeyboard) => pocket(r, how, el, byKeyboard)}
                first={index === 0}
              />
            ))}
          </AnimatePresence>
          <AnimatePresence>
            {shown.length === 0 && (
              <motion.li key="clear" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.3, delay: 0.25 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className="px-3 pt-6 pb-2 text-center">
                <p className="font-medium">All clear</p>
                <p className="mt-0.5 text-[13px] text-ink-3">New requests will show up here.</p>
              </motion.li>
            )}
          </AnimatePresence>
        </ul>

        <AnimatePresence>
          {slips.length > 0 && rowW > 0 && (
            <Pocket
              key={round}
              slips={slips}
              byId={byId}
              rowW={rowW}
              life={life}
              tick={tick}
              place={place}
              still={still}
              undoRef={undoRef}
              onUndo={() => undoLatest.current()}
              onRestore={restore}
              onDone={commit}
            />
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

function Face({ request: r, how, inList }: { request: Request; how?: How; inList?: boolean }) {
  return (
    <div className="flex h-[60px] items-center gap-3 px-3">
      <Avatar name={r.who} size={34} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{r.title}</p>
        <p className="truncate text-[13px] text-ink-3">{r.who} · {r.client}</p>
      </div>
      {how === 'deleted' ? <span className="shrink-0 text-[13px] font-medium text-bad">Deleted</span> : <span className={cn('nums shrink-0 text-[13px] text-ink-3', inList && 'transition-opacity duration-150 group-hover:opacity-0 group-has-[:focus-visible]:opacity-0 [@media(hover:none)]:opacity-0')}>{r.when}</span>}
    </div>
  )
}

/** Flies a paper copy from `from` to wherever `el` really is, without disturbing anything around it. */
function useFlight(el: RefObject<HTMLElement | null>, from: Box | undefined, place: () => DOMRect, still: boolean, done?: () => void) {
  const x = useMotionValue(0), y = useMotionValue(0), scale = useMotionValue(1)
  const [flying, setFlying] = useState(!!from && !still)
  useLayoutEffect(() => {
    if (!from || still || !el.current) { done?.(); return }
    const o = place(), r = el.current.getBoundingClientRect()
    x.set(from.x - (r.left - o.left)); y.set(from.y - (r.top - o.top)); scale.set(from.w / r.width)
    /* Across quickly, down a little later: the path bends like something tossed, not slid. */
    const runs = [
      animate(x, 0, { duration: 0.56, ease: [0.22, 0.75, 0.3, 1] }),
      animate(y, 0, { duration: 0.56, ease: [0.5, 0.05, 0.3, 1] }),
      animate(scale, 1, { duration: 0.5, ease }),
    ]
    void Promise.all(runs).then(() => { setFlying(false); done?.() })
    return () => runs.forEach((a) => a.stop())
  }, [])
  return { style: { x, y, scale, originX: 0, originY: 0 }, flying }
}

function Row({ request: r, from, place, still, first, onLanded, register, onPocket }: {
  request: Request; from?: Box; place: () => DOMRect; still: boolean; first: boolean
  onLanded: () => void; register: (how: How, el: HTMLButtonElement | null) => void; onPocket: (how: How, el: HTMLElement | null, byKeyboard: boolean) => void
}) {
  const body = useRef<HTMLDivElement>(null)
  const flight = useFlight(body, from, place, still, from ? onLanded : undefined)
  const act = (how: How) => (e: React.MouseEvent<HTMLButtonElement>) => onPocket(how, body.current, e.detail === 0)
  return (
    <motion.li
      initial={still ? false : { height: 0 }}
      animate={{ height: ROW, transition: fold }}
      /* The row itself has flown off as paper. What stays is the gap, closing. */
      exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: { duration: 0 } } }}
      className={cn('group relative', flight.flying && 'z-30', !first && 'before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-line')}
    >
      <motion.div ref={body} style={flight.style} className="relative rounded-xl">
        {/* Paper while it’s in the air, part of the page again once it lands. */}
        {flight.flying && <motion.span aria-hidden initial={{ opacity: 1 }} animate={{ opacity: 0, transition: { duration: 0.18, delay: 0.4 } }} className="absolute inset-0 rounded-xl bg-raised shadow-2" />}
        <div className={cn('relative rounded-xl transition-colors duration-150', !flight.flying && 'group-hover:bg-hover group-has-[:focus-visible]:bg-hover')}>
          <Face request={r} inList={!flight.flying} />
          <div className={cn('absolute inset-y-0 right-2 flex items-center gap-0.5 opacity-0 transition-opacity duration-150', flight.flying ? 'invisible' : 'group-hover:opacity-100 group-has-[:focus-visible]:opacity-100 [@media(hover:none)]:opacity-100')}>
            <button ref={(el) => register('archived', el)} type="button" aria-label={`Archive ${r.title}`} title="Archive" onClick={act('archived')} className="press hit grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-press hover:text-ink">
              <Archive className="size-4" />
            </button>
            <button ref={(el) => register('deleted', el)} type="button" aria-label={`Delete ${r.title}`} title="Delete" onClick={act('deleted')} className="press hit grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-bad-soft hover:text-bad">
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.li>
  )
}

function Pocket({ slips, byId, rowW, life, tick, place, still, undoRef, onUndo, onRestore, onDone }: {
  slips: Slip[]; byId: Map<string, Request>; rowW: number; life: number; tick: number; place: () => DOMRect; still: boolean
  undoRef: RefObject<HTMLButtonElement | null>; onUndo: () => void; onRestore: (id: string, el?: HTMLElement | null) => void; onDone: () => void
}) {
  const anchor = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  const [hidden, setHidden] = useState(false)
  useLayoutEffect(() => {
    const el = anchor.current!
    const seen = new ResizeObserver(() => setWidth(el.offsetWidth))
    setWidth(el.offsetWidth)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  useEffect(() => {
    const look = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [])
  /* Touch has no hover, so a tap anywhere else closes it. */
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!anchor.current?.contains(e.target as Node)) setOpen(false) }
    addEventListener('pointerdown', out)
    return () => removeEventListener('pointerdown', out)
  }, [open])
  useEffect(() => { if (slips.length < 2) setOpen(false) }, [slips.length])

  const fanned = open || (near && slips.length > 1)
  const slipW = Math.max(0, width - 2 * SIDE), s = slipW / rowW, h = ROW * s
  const counts = { archived: slips.filter((x) => x.how === 'archived').length, deleted: slips.filter((x) => x.how === 'deleted').length }
  const label = [counts.archived && `${counts.archived} archived`, counts.deleted && `${counts.deleted} deleted`].filter(Boolean).join(', ')
  const paused = open || near || hidden

  return (
    <motion.div
      className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3"
      exit={{ y: 20, opacity: 0, transition: { duration: 0.24, ease } }}
    >
      <div
        ref={anchor}
        className="pointer-events-auto relative w-full max-w-[380px]"
        onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(true)}
        onPointerLeave={() => setNear(false)}
        /* Keyboard focus opens it; a tap’s focus doesn’t, or a finger could never close it again. */
        onFocus={(e) => { if (e.target.matches(':focus-visible')) setNear(true) }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setNear(false); setOpen(false) } }}
      >
        {/* Keeps the pointer “inside” while it crosses the gaps between open slips. */}
        {/* Frosts the page behind the open slips, and keeps the pointer “inside” while it crosses the gaps between them. */}
        <div
          aria-hidden
          className={cn('absolute inset-x-0 bottom-[calc(100%-26px)] z-[1] rounded-t-[18px] bg-surface/75 backdrop-blur-[6px] transition-opacity duration-200', fanned ? 'opacity-100' : 'pointer-events-none opacity-0')}
          style={{ height: slips.length * (h + 6) + 40 }}
        />
        <motion.div
          initial={still ? false : { y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1, transition: move }}
          className="relative z-[60] flex h-[52px] items-center gap-1 overflow-hidden rounded-[14px] bg-[var(--pocket)] pr-2 pl-2 text-[var(--pocket-ink)] shadow-3 [box-shadow:var(--shadow-3),inset_0_1px_0_oklch(1_0_0/0.09)]"
        >
          <button
            type="button"
            aria-expanded={slips.length > 1 ? fanned : undefined}
            disabled={slips.length < 2}
            onClick={() => setOpen((o) => !o)}
            className="press group/c flex h-9 min-w-0 items-center gap-1.5 rounded-lg px-2 text-left font-medium hover:bg-white/10 disabled:cursor-default disabled:hover:bg-transparent"
          >
            <span className="nums truncate">{label}</span>
            {slips.length > 1 && <ChevronUp aria-hidden className={cn('size-4 shrink-0 opacity-60 transition-transform duration-200', fanned && 'rotate-180')} />}
          </button>
          <span className="flex-1" />
          <button ref={undoRef} type="button" onClick={onUndo} className="press flex h-9 shrink-0 items-center gap-2 rounded-lg bg-white/12 pr-2 pl-3 font-medium hover:bg-white/18">
            Undo
            <kbd aria-hidden className="rounded-[5px] bg-white/10 px-1 font-sans text-[11.5px] leading-[18px] text-white/70 [@media(hover:none)]:hidden">{mac ? '⌘Z' : 'Ctrl Z'}</kbd>
          </button>
          <button type="button" aria-label="Dismiss" title="Dismiss" onClick={onDone} className="press hit grid size-8 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white">
            <X className="size-4" />
          </button>
          <span
            key={tick}
            aria-hidden
            onAnimationEnd={onDone}
            className="absolute inset-x-3 bottom-0 h-[2px] origin-left rounded-full bg-white/30"
            style={{ animation: `hv-fuse ${life}ms linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
          />
        </motion.div>
        <ul aria-label="Put one back" className="absolute inset-x-0 top-0 h-0">
          {width > 0 && slips.map((slip, i) => {
            const r = byId.get(slip.id)
            if (!r) return null
            const top = fanned ? -(i + 1) * (h + 6) - 8 : -(34 * s + Math.min(i, 2) * 8)
            return (
              <SlipView
                key={slip.id}
                slip={slip}
                request={r}
                depth={i}
                y={top + h}
                rotate={fanned ? 0 : [0, -0.9, 0.7][Math.min(i, 2)]}
                fanned={fanned}
                width={slipW}
                rowW={slip.w ?? rowW}
                place={place}
                still={still}
                onBack={(el) => { const had = anchor.current?.contains(document.activeElement); onRestore(slip.id, el); if (had) undoRef.current?.focus({ preventScroll: true }) }}
              />
            )
          })}
        </ul>
      </div>
    </motion.div>
  )
}

function SlipView({ slip, request, depth, y, rotate, fanned, width, rowW, place, still, onBack }: {
  slip: Slip; request: Request; depth: number; y: number; rotate: number; fanned: boolean; width: number; rowW: number
  place: () => DOMRect; still: boolean; onBack: (el: HTMLElement | null) => void
}) {
  const fly = useRef<HTMLDivElement>(null)
  const flight = useFlight(fly, slip.from, place, still)
  const s = width / rowW
  return (
    <motion.li
      initial={false}
      animate={{ y, rotate }}
      transition={move}
      /* Only the open fan takes the pointer. A slip flying in under a resting mouse mustn’t count as pointing at the pocket. */
      className="pointer-events-none absolute bottom-0"
      style={{ left: SIDE, width, height: ROW * s, zIndex: 50 - depth }}
    >
      <motion.div ref={fly} data-slip={slip.id} style={flight.style} className="relative size-full">
        <button
          type="button"
          tabIndex={fanned ? 0 : -1}
          aria-hidden={!fanned || undefined}
          aria-label={`Put back ${request.title}`}
          onClick={(e) => onBack(e.currentTarget.parentElement)}
          className={cn('group/s absolute inset-0 overflow-hidden rounded-[9px] bg-raised text-left shadow-2 transition-shadow duration-150', fanned && !flight.flying ? 'pointer-events-auto cursor-pointer hover:shadow-3' : 'pointer-events-none')}
        >
          {/* Behind the front slip only the paper’s edge shows, so its words wait until the pocket opens. */}
          <span className={cn('absolute top-0 left-0 block origin-top-left transition-opacity duration-200', depth > 0 && !fanned && 'opacity-0')} style={{ width: rowW, transform: `scale(${s})` }}>
            <Face request={request} how={slip.how} />
          </span>
          <span className={cn('absolute inset-y-0 right-0 flex items-center gap-1 bg-gradient-to-l from-raised from-60% to-transparent pr-2.5 pl-6 text-[12.5px] font-medium text-ink opacity-0 transition-opacity duration-150', fanned && 'group-hover/s:opacity-100 group-focus-visible/s:opacity-100')}>
            <Undo2 className="size-3.5" />Put back
          </span>
        </button>
      </motion.div>
    </motion.li>
  )
}
