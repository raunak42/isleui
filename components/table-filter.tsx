'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { Check, ChevronDown, Plus, RotateCcw, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Popover } from './ui/popover'
import { RollingNumber } from './ui/rolling-number'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { money, plural } from './lib/format'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type OrderState = 'late' | 'out' | 'scheduled' | 'delivered' | 'canceled'
export type Order = {
  id: string
  number: number
  customer: string
  city: string
  stems: number
  /** Cents. */
  total: number
  state: OrderState
  /** Delivery day, counted from today. -1 is yesterday. */
  day: number
}
export type Filter = {
  state: OrderState | 'any'
  cities: string[]
  worth: 'any' | 'under200' | 'over500' | 'over1000'
  when: 'any' | 'today' | 'week' | 'past7' | 'next7'
  sort: 'soonest' | 'newest' | 'biggest' | 'customer'
}
export type SavedView = { id: string; name: string; filter: Filter }

type Props = {
  orders: Order[]
  cities: string[]
  views: SavedView[]
  /** Day 0, as people say it: "Thu 12 Mar". */
  dayName: (day: number) => string
  onSaveView?: (view: SavedView) => void
}

export const anyFilter: Filter = { state: 'any', cities: [], worth: 'any', when: 'any', sort: 'soonest' }

const STATE: Record<Filter['state'], string> = { any: 'in any state', late: 'running late', out: 'out for delivery', scheduled: 'scheduled', delivered: 'delivered', canceled: 'canceled' }
const WORTH: Record<Filter['worth'], string> = { any: 'any amount', under200: 'under $200', over500: 'over $500', over1000: 'over $1,000' }
const WHEN: Record<Filter['when'], string> = { any: 'on any day', today: 'today', week: 'this week', past7: 'in the last 7 days', next7: 'in the next 7 days' }
const SORT: Record<Filter['sort'], string> = { soonest: 'soonest first', newest: 'newest first', biggest: 'biggest first', customer: 'by customer' }
const BADGE: Record<OrderState, { label: string; tone: string; dot: string }> = {
  late: { label: 'Late', tone: 'bg-bad-soft text-bad', dot: 'bg-bad' },
  out: { label: 'Out today', tone: 'bg-info-soft text-info', dot: 'bg-info' },
  scheduled: { label: 'Scheduled', tone: 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]', dot: 'bg-ink-3' },
  delivered: { label: 'Delivered', tone: 'bg-ok-soft text-ok', dot: 'bg-ok' },
  canceled: { label: 'Canceled', tone: 'text-ink-3 shadow-[inset_0_0_0_1px_var(--line-2)]', dot: 'bg-line-2' },
}

type Key = 'state' | 'cities' | 'worth' | 'when' | 'sort'
const same = (a: Filter, b: Filter) => a.state === b.state && a.worth === b.worth && a.when === b.when && a.sort === b.sort && a.cities.join() === b.cities.join()
const isSet = (f: Filter, k: Key) => (k === 'cities' ? f.cities.length > 0 : f[k] !== anyFilter[k])
const cityWords = (c: string[]) => (c.length === 0 ? 'anywhere' : c.length <= 2 ? c.join(' or ') : `${c.length} cities`)

function keep(o: Order, f: Filter, skip?: Key) {
  if (skip !== 'state' && f.state !== 'any' && o.state !== f.state) return false
  if (skip !== 'cities' && f.cities.length && !f.cities.includes(o.city)) return false
  if (skip !== 'worth' && f.worth !== 'any') {
    if (f.worth === 'under200' && o.total >= 20000) return false
    if (f.worth === 'over500' && o.total <= 50000) return false
    if (f.worth === 'over1000' && o.total <= 100000) return false
  }
  if (skip !== 'when' && f.when !== 'any') {
    if (f.when === 'today' && o.day !== 0) return false
    if (f.when === 'week' && (o.day < -3 || o.day > 3)) return false
    if (f.when === 'past7' && (o.day < -7 || o.day > 0)) return false
    if (f.when === 'next7' && (o.day < 0 || o.day > 7)) return false
  }
  return true
}
function order(list: Order[], sort: Filter['sort']) {
  const by = {
    /* Late ones first, then what's due next, then what's already gone out. */
    soonest: (a: Order, b: Order) => rank(a) - rank(b) || (a.day >= 0 ? a.day - b.day : b.day - a.day) || a.number - b.number,
    newest: (a: Order, b: Order) => b.number - a.number,
    biggest: (a: Order, b: Order) => b.total - a.total,
    customer: (a: Order, b: Order) => a.customer.localeCompare(b.customer) || a.day - b.day,
  }[sort]
  return [...list].sort(by)
}
const rank = (o: Order) => (o.state === 'late' ? 0 : o.state === 'out' ? 1 : o.state === 'scheduled' ? 2 : o.state === 'delivered' ? 3 : 4)

/** A name that reads like the sentence it came from. */
export function nameFor(f: Filter) {
  const bits = [
    f.state !== 'any' && { late: 'Late', out: 'Out today', scheduled: 'Scheduled', delivered: 'Delivered', canceled: 'Canceled' }[f.state],
    f.cities.length && cityWords(f.cities),
    f.worth !== 'any' && WORTH[f.worth],
    f.when !== 'any' && WHEN[f.when].replace(/^on |^in /, ''),
  ].filter(Boolean) as string[]
  if (!bits.length) return f.sort === 'soonest' ? 'All orders' : `All, ${SORT[f.sort]}`
  const s = bits.join(', ')
  return s[0].toUpperCase() + s.slice(1)
}

const ROW = 56
const WINDOW = 8

/** Orders filtered by a sentence you can read out loud. Every part of it opens a picker that says how many orders each choice would leave. */
export function TableFilter({ orders, cities, views: given, dayName, onSaveView }: Props) {
  const [views, setViews] = useState(given)
  const [active, setActive] = useState(given[0]?.id ?? '')
  const [filter, setFilter] = useState<Filter>(given[0]?.filter ?? anyFilter)
  const [open, setOpen] = useState<Key | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const anchors = useRef(new Map<Key, HTMLElement>())
  const tabs = useRef(new Map<string, HTMLElement>())
  const root = useRef<HTMLElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const view = views.find((v) => v.id === active)
  const edited = !view || !same(view.filter, filter)
  const shown = useMemo(() => order(orders.filter((o) => keep(o, filter)), filter.sort), [orders, filter])
  const total = shown.reduce((n, o) => n + o.total, 0)
  const late = shown.filter((o) => o.state === 'late').length

  const change = (next: Filter) => {
    setFilter(next)
    setNaming(null)
    const n = orders.filter((o) => keep(o, next)).length
    say(`${plural(n, 'order')}. ${sentence(next)}`)
  }
  const pick = (id: string) => {
    const v = views.find((x) => x.id === id)
    if (!v) return
    setActive(id)
    setNaming(null)
    setOpen(null)
    setFilter(v.filter)
    say(`${v.name}. ${plural(orders.filter((o) => keep(o, v.filter)).length, 'order')}`)
  }

  /* The parts of the sentence you set gather into the new tab, so you see where the view went. */
  const fly = (id: string) => {
    const box = root.current
    const to = tabs.current.get(id)?.getBoundingClientRect()
    if (!box || !to || still) return
    const sets = (['state', 'cities', 'worth', 'when', 'sort'] as Key[]).filter((k) => isSet(filter, k)).map((k) => anchors.current.get(k)).filter(Boolean) as HTMLElement[]
    sets.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const ghost = el.cloneNode(true) as HTMLElement
      ghost.removeAttribute('id')
      ghost.setAttribute('aria-hidden', 'true')
      Object.assign(ghost.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: '0', pointerEvents: 'none', zIndex: '5', transformOrigin: '0 0' })
      box.appendChild(ghost)
      const s = 13 / 21
      const dx = to.left + 12 + i * 4 - r.left
      const dy = to.top + (to.height - r.height * s) / 2 - r.top
      ghost
        .animate(
          [
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 22}px) scale(${(1 + s) / 2})`, opacity: 1, offset: 0.4 },
            { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.9, offset: 0.85 },
            { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0 },
          ],
          { duration: 700, delay: i * 60, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' },
        )
        .finished.finally(() => ghost.remove())
    })
  }

  const save = (name: string) => {
    const v: SavedView = { id: `v${Date.now()}`, name: name.trim() || nameFor(filter), filter }
    setViews((all) => [...all, v])
    setActive(v.id)
    setNaming(null)
    setFresh(v.id)
    onSaveView?.(v)
    say(`Saved as ${v.name}`)
    requestAnimationFrame(() => requestAnimationFrame(() => fly(v.id)))
  }
  const drop = (id: string) => {
    const v = views.find((x) => x.id === id)
    setViews((all) => all.filter((x) => x.id !== id))
    if (active === id) setActive('')
    if (v) say(`Removed ${v.name}. The orders are still shown`)
  }

  const token = (k: Key, text: ReactNode) => (
    <Token key={k} k={k} set={isSet(filter, k)} open={open === k} text={text} anchors={anchors} onOpen={() => setOpen(open === k ? null : k)} />
  )

  return (
    <Kit>
      <section ref={root} aria-label="Orders" className="w-full max-w-[960px] overflow-hidden rounded-2xl bg-surface shadow-1">
        <Tabs views={views} active={active} edited={edited} fresh={fresh} tabs={tabs} counts={views.map((v) => orders.filter((o) => keep(o, v.filter)).length)} onPick={pick} onDrop={drop} />

        <div className="flex gap-x-10 gap-y-4 px-6 pt-5 pb-4 max-md:flex-col max-sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="text-[21px] leading-[36px] font-medium tracking-[-0.01em] text-ink-3 text-pretty max-sm:text-[18px] max-sm:leading-[32px]">
              Orders {token('state', STATE[filter.state])} <span className="whitespace-nowrap">going to {token('cities', cityWords(filter.cities))}</span>{' '}
              <span className="whitespace-nowrap">worth {token('worth', WORTH[filter.worth])}</span>{' '}
              <span className="whitespace-nowrap">{token('when', WHEN[filter.when])}<span className="-ml-1.5">,</span></span> {token('sort', SORT[filter.sort])}
              <span className="sr-only">.</span>
            </p>
            <Actions
              edited={edited}
              hasView={!!view}
              naming={naming}
              suggest={nameFor(filter)}
              onStart={() => setNaming(nameFor(filter))}
              onName={setNaming}
              onSave={save}
              onCancel={() => setNaming(null)}
              onReset={() => (view ? change(view.filter) : change(anyFilter))}
            />
          </div>
          <div className="flex shrink-0 items-start gap-8 md:w-[220px] md:flex-col md:items-end md:gap-1 md:text-right" aria-live="off">
            <div>
              <div className="flex items-baseline gap-2 md:justify-end">
                <RollingNumber value={String(shown.length)} className="text-[40px] leading-[44px] font-semibold tracking-[-0.03em] text-ink" />
                <span className="text-[14px] text-ink-2">{shown.length === 1 ? 'order' : 'orders'}</span>
              </div>
              <p className="mt-1 text-[13px] text-ink-3">
                <RollingNumber value={money(total, { cents: false })} className="text-ink-2" /> in flowers
                {late > 0 && filter.state !== 'late' && (
                  <>
                    <span className="px-1.5">·</span>
                    <span className="text-bad">{late} late</span>
                  </>
                )}
              </p>
            </div>
            <Days orders={orders} shown={shown} dayName={dayName} />
          </div>
        </div>

        <Rows rows={shown} filter={filter} dayName={dayName} orders={orders} onLoosen={(k) => change({ ...filter, [k]: anyFilter[k] })} />

        {open && (
          <Picker
            k={open}
            anchor={{ current: anchors.current.get(open) ?? null }}
            filter={filter}
            orders={orders}
            cities={cities}
            onClose={() => {
              const el = anchors.current.get(open)
              setOpen(null)
              el?.focus()
            }}
            onChange={change}
          />
        )}
        {region}
      </section>
    </Kit>
  )
}

/** Every delivery day as a bar. What the sentence keeps is solid; the rest stays as a faint outline, so you see where in time your answer sits. */
function Days({ orders, shown, dayName }: { orders: Order[]; shown: Order[]; dayName: (d: number) => string }) {
  const lo = Math.min(...orders.map((o) => o.day))
  const hi = Math.max(...orders.map((o) => o.day))
  const n = hi - lo + 1
  const all = new Array(n).fill(0)
  const kept = new Array(n).fill(0)
  const late = new Array(n).fill(0)
  for (const o of orders) all[o.day - lo]++
  for (const o of shown) {
    kept[o.day - lo]++
    if (o.state === 'late') late[o.day - lo]++
  }
  const most = Math.max(...all)
  const W = 220
  const H = 38
  const step = W / n
  const bar = Math.max(1.5, step - 1.25)
  const today = -lo * step + step / 2
  return (
    <div aria-hidden className="w-[220px] pt-3 max-md:hidden">
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block overflow-visible">
        {all.map((c, i) => (
          <g key={i} transform={`translate(${i * step + (step - bar) / 2} 0)`}>
            <rect y={H - Math.max(2, (c / most) * H)} width={bar} height={Math.max(2, (c / most) * H)} rx={bar / 2} className="fill-[var(--line)]" />
            <rect y={0} width={bar} height={H} rx={bar / 2} className="origin-bottom fill-[color-mix(in_oklab,var(--ink)_62%,transparent)] transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] [transform-box:fill-box]" style={{ transform: `scaleY(${kept[i] ? Math.max(2, (kept[i] / most) * H) / H : 0})` }} />
            <rect y={0} width={bar} height={H} rx={bar / 2} className="origin-bottom fill-bad transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] [transform-box:fill-box]" style={{ transform: `scaleY(${late[i] ? Math.max(2, (late[i] / most) * H) / H : 0})` }} />
          </g>
        ))}
      </svg>
      <div className="relative mt-1.5 h-4 text-[11px] leading-4 text-ink-3">
        <span className="absolute left-0">{dayName(lo)}</span>
        <span className="absolute -translate-x-1/2 text-ink-2" style={{ left: today }}>Today</span>
      </div>
    </div>
  )
}

const sentence = (f: Filter) => `Orders ${STATE[f.state]} going to ${cityWords(f.cities)} worth ${WORTH[f.worth]} ${WHEN[f.when]}, ${SORT[f.sort]}.`

function Token({ k, set, open, text, anchors, onOpen }: { k: Key; set: boolean; open: boolean; text: ReactNode; anchors: RefObject<Map<Key, HTMLElement>>; onOpen: () => void }) {
  return (
    <span
      ref={(el) => {
        if (el) anchors.current.set(k, el)
      }}
      role="button"
      tabIndex={0}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
          e.preventDefault()
          onOpen()
        }
      }}
      className={cn(
        'press -my-1 inline-flex cursor-pointer items-baseline gap-0.5 rounded-[9px] px-[7px] py-[1px] whitespace-nowrap [--press-to:0.97] [box-decoration-break:clone]',
        'transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:outline-offset-1',
        /* Parts you set lift off the line like slips of paper. The rest are just words you can press. */
        set ? 'bg-raised text-ink shadow-2 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]' : 'text-ink underline decoration-line-2 decoration-[1.5px] underline-offset-[7px] hover:bg-hover hover:decoration-transparent',
        open && !set && 'bg-hover decoration-transparent',
        open && set && 'shadow-3',
      )}
    >
      <Swap2 id={String(text)}>{text}</Swap2>
      <ChevronDown aria-hidden className={cn('size-3.5 translate-y-[1px] self-center opacity-45 transition-transform duration-200', open && 'rotate-180')} strokeWidth={2.5} />
    </span>
  )
}

/** Like Swap, but the width follows the words, so the sentence reflows instead of overlapping. */
function Swap2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span key={id} initial={{ opacity: 0, filter: 'blur(2px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transition: { ...enter, delay: 0.05 } }} exit={{ opacity: 0, transition: exit }}>
        {children}
      </motion.span>
    </AnimatePresence>
  )
}

function Actions(p: { edited: boolean; hasView: boolean; naming: string | null; suggest: string; onStart: () => void; onName: (s: string) => void; onSave: (name: string) => void; onCancel: () => void; onReset: () => void }) {
  return (
    <div className="mt-2.5 h-8">
      <AnimatePresence mode="wait" initial={false}>
        {p.naming !== null ? (
          <motion.form
            key="name"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0, transition: enter }}
            exit={{ opacity: 0, transition: exit }}
            onSubmit={(e) => {
              e.preventDefault()
              p.onSave(p.naming ?? '')
            }}
            className="flex items-center gap-1.5"
          >
            <input
              autoFocus
              onFocus={(e) => e.currentTarget.select()}
              value={p.naming}
              aria-label="Name for this view"
              maxLength={40}
              placeholder={p.suggest}
              onChange={(e) => p.onName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), p.onCancel())}
              className="h-8 w-[min(300px,100%)] min-w-0 rounded-lg bg-sunken px-2.5 text-[13px] shadow-[inset_0_0_0_1px_var(--line-2)] outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink-3)]"
            />
            <button type="submit" className="press h-8 shrink-0 rounded-lg bg-ink px-3 text-[13px] font-medium text-surface hover:bg-ink/88">
              Save
            </button>
            <button type="button" onClick={p.onCancel} className="press h-8 shrink-0 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 hover:bg-hover hover:text-ink">
              Cancel
            </button>
          </motion.form>
        ) : p.edited ? (
          <motion.div key="edited" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0, transition: enter }} exit={{ opacity: 0, transition: exit }} className="flex items-center gap-1">
            <button type="button" onClick={p.onStart} className="press -ml-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink hover:bg-hover">
              <Plus className="size-3.5" strokeWidth={2.5} /> Save as a view
            </button>
            <button type="button" onClick={p.onReset} className="press inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-3 hover:bg-hover hover:text-ink">
              <RotateCcw className="size-3.5" strokeWidth={2.25} /> {p.hasView ? 'Undo changes' : 'Clear'}
            </button>
          </motion.div>
        ) : (
          <motion.p key="hint" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} className="flex h-8 items-center text-[13px] text-ink-3">
            Press any underlined part to change it.
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

function Tabs({ views, active, edited, fresh, tabs, counts, onPick, onDrop }: { views: SavedView[]; active: string; edited: boolean; fresh: string | null; tabs: RefObject<Map<string, HTMLElement>>; counts: number[]; onPick: (id: string) => void; onDrop: (id: string) => void }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    /* Only the strip scrolls, never the page around it. */
    const el = active ? tabs.current.get(active) : undefined
    const strip = list.current
    if (!el || !strip) return
    const a = el.getBoundingClientRect()
    const b = strip.getBoundingClientRect()
    const x = a.left - b.left + strip.scrollLeft
    const l = x - 12
    const r = x + a.width + 28 - strip.clientWidth
    if (strip.scrollLeft > l) strip.scrollTo({ left: l, behavior: 'smooth' })
    else if (strip.scrollLeft < r) strip.scrollTo({ left: r, behavior: 'smooth' })
  }, [active, views.length, tabs])
  const keys = (e: KeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role=tab]') ?? [])]
    const i = all.indexOf(document.activeElement as HTMLElement)
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!by || i < 0) return
    e.preventDefault()
    all[(i + by + all.length) % all.length].focus()
  }
  const pill = useId()
  return (
    <div className="border-b border-line bg-sunken/60">
      <div ref={list} role="tablist" aria-label="Saved views" onKeyDown={keys} className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none] max-sm:px-2 max-sm:[mask-image:linear-gradient(to_right,transparent,black_14px,black_calc(100%-32px),transparent)]">
        {views.map((v, i) => {
          const on = v.id === active
          return (
            <motion.div
              key={v.id}
              layout="position"
              initial={v.id === fresh ? { opacity: 0, scale: 0.9 } : false}
              animate={{ opacity: 1, scale: 1, transition: { ...enter, delay: v.id === fresh ? 0.5 : 0 } }}
              transition={move}
              className="group/tab relative shrink-0"
            >
              {on && <motion.span layoutId={pill} transition={move} className="absolute inset-0 rounded-lg bg-raised shadow-1" />}
              <button
                ref={(el) => {
                  if (el) tabs.current.set(v.id, el)
                }}
                type="button"
                role="tab"
                aria-selected={on}
                tabIndex={on || (!active && i === 0) ? 0 : -1}
                onClick={() => onPick(v.id)}
                className={cn(
                  'relative flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-offset-0',
                  on ? 'text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
                )}
              >
                {v.name}
                {on && edited && <span className="sr-only">, edited</span>}
                <span className={cn('nums text-[12px] font-normal text-ink-3 transition-opacity duration-150', i > 0 && 'group-hover/tab:opacity-0 group-has-[:focus-visible]/tab:opacity-0 [@media(hover:none)]:group-hover/tab:opacity-100')}>
                  {on && edited ? <span aria-hidden className="mr-1 inline-block size-1.5 -translate-y-px rounded-full bg-ink-3 align-middle" /> : null}
                  {counts[i]}
                </span>
              </button>
              {i > 0 && (
                <button
                  type="button"
                  aria-label={`Remove view ${v.name}`}
                  onClick={() => onDrop(v.id)}
                  className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 place-items-center rounded-md text-ink-3 opacity-0 transition-opacity duration-150 group-hover/tab:opacity-100 hover:bg-press hover:text-ink focus-visible:opacity-100 focus-visible:outline-offset-0 [@media(hover:none)]:hidden"
                >
                  <X className="size-3" strokeWidth={2.5} />
                </button>
              )}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

function Picker({ k, anchor, filter, orders, cities, onClose, onChange }: { k: Key; anchor: RefObject<HTMLElement | null>; filter: Filter; orders: Order[]; cities: string[]; onClose: () => void; onChange: (f: Filter) => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const others = orders.filter((o) => keep(o, filter, k))
  const options: { id: string; label: string; n?: number; on: boolean; next: Filter }[] =
    k === 'state'
      ? (Object.keys(STATE) as Filter['state'][]).map((s) => ({ id: s, label: s === 'any' ? 'Any state' : BADGE[s].label, n: s === 'any' ? others.length : others.filter((o) => o.state === s).length, on: filter.state === s, next: { ...filter, state: s } }))
      : k === 'cities'
        ? [
            { id: 'any', label: 'Anywhere', n: others.length, on: !filter.cities.length, next: { ...filter, cities: [] } },
            ...cities.map((c) => ({ id: c, label: c, n: others.filter((o) => o.city === c).length, on: filter.cities.includes(c), next: { ...filter, cities: filter.cities.includes(c) ? filter.cities.filter((x) => x !== c) : cities.filter((x) => x === c || filter.cities.includes(x)) } })),
          ]
        : k === 'worth'
          ? (Object.keys(WORTH) as Filter['worth'][]).map((w) => ({ id: w, label: w === 'any' ? 'Any amount' : WORTH[w][0].toUpperCase() + WORTH[w].slice(1), n: others.filter((o) => keep(o, { ...anyFilter, worth: w })).length, on: filter.worth === w, next: { ...filter, worth: w } }))
          : k === 'when'
            ? (Object.keys(WHEN) as Filter['when'][]).map((w) => ({ id: w, label: w === 'any' ? 'Any day' : WHEN[w][0].toUpperCase() + WHEN[w].slice(1), n: others.filter((o) => keep(o, { ...anyFilter, when: w })).length, on: filter.when === w, next: { ...filter, when: w } }))
            : (Object.keys(SORT) as Filter['sort'][]).map((s) => ({ id: s, label: SORT[s][0].toUpperCase() + SORT[s].slice(1), on: filter.sort === s, next: { ...filter, sort: s } }))
  const many = k === 'cities'
  const most = Math.max(1, ...options.filter((o) => o.id !== 'any').map((o) => o.n ?? 0))

  useLayoutEffect(() => {
    const first = panel.current?.querySelector<HTMLElement>('[aria-checked=true]') ?? panel.current?.querySelector<HTMLElement>('[role^=menuitem]')
    first?.focus({ preventScroll: true })
  }, [])
  const keys = (e: KeyboardEvent) => {
    const all = [...(panel.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])]
    const i = all.indexOf(document.activeElement as HTMLElement)
    const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : null
    if (to === null) {
      if (e.key === 'Tab') onClose()
      return
    }
    e.preventDefault()
    all[(to + all.length) % all.length]?.focus()
  }

  return (
    <Popover open anchor={anchor} panel={panel} onClose={onClose} className="w-[248px] p-1.5">
      <div role="menu" aria-label={{ state: 'State', cities: 'Cities', worth: 'Amount', when: 'Delivery day', sort: 'Order' }[k]} onKeyDown={keys}>
        {options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            role={many ? 'menuitemcheckbox' : 'menuitemradio'}
            aria-checked={o.on}
            onClick={() => {
              onChange(o.next)
              if (!many || o.id === 'any') onClose()
            }}
            className={cn(
              'relative flex h-9 w-full items-center gap-2.5 overflow-hidden rounded-lg px-2.5 text-left text-[13.5px] outline-none hover:bg-hover focus-visible:bg-hover',
              many && i === 1 && 'mt-1',
            )}
          >
            <span className={cn('relative grid size-4 shrink-0 place-items-center', many ? 'rounded-[5px]' : 'rounded-full', o.on ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]')}>
              {o.on && (many ? <Check className="size-3" strokeWidth={3.5} /> : <span className="size-1.5 rounded-full bg-surface" />)}
            </span>
            <span className={cn('relative flex-1 truncate', o.on ? 'font-medium text-ink' : 'text-ink-2', o.n === 0 && !o.on && 'text-ink-3')}>{o.label}</span>
            {o.n !== undefined && o.id !== 'any' && (
              /* How much of what's left each choice would keep. */
              <span aria-hidden className="relative h-1 w-9 overflow-hidden rounded-full bg-line">
                <span className="absolute inset-y-0 left-0 rounded-full bg-ink-3/70 transition-[width] duration-300 ease-out" style={{ width: `${(o.n / most) * 100}%` }} />
              </span>
            )}
            {o.n !== undefined && <span className={cn('nums relative w-7 text-right text-[12.5px]', o.n === 0 ? 'text-ink-3/70' : 'text-ink-3')}>{o.n}</span>}
          </button>
        ))}
        {many && filter.cities.length > 0 && <p className="px-2.5 pt-1.5 pb-1 text-[12px] text-ink-3">Pick as many as you like.</p>}
      </div>
    </Popover>
  )
}

function Rows({ rows, filter, dayName, orders, onLoosen }: { rows: Order[]; filter: Filter; dayName: (d: number) => string; orders: Order[]; onLoosen: (k: Key) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(0)
  const [h, setH] = useState(WINDOW * ROW)
  const sig = `${filter.state}|${filter.cities.join()}|${filter.worth}|${filter.when}|${filter.sort}`
  /* A new question starts at the top of its answer. */
  useLayoutEffect(() => {
    if (box.current) box.current.scrollTop = 0
    setTop(0)
  }, [sig])
  useLayoutEffect(() => {
    const el = box.current!
    const o = new ResizeObserver(() => setH(el.clientHeight))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  const from = Math.max(0, Math.floor(top / ROW) - 3)
  const to = Math.min(rows.length, Math.ceil((top + h) / ROW) + 3)

  /* Nothing left: say which part of the sentence is in the way, and how many it would bring back. */
  const blocker = useMemo(() => {
    if (rows.length) return null
    const keys: Key[] = ['state', 'cities', 'worth', 'when']
    return keys
      .filter((k) => isSet(filter, k))
      .map((k) => ({ k, n: orders.filter((o) => keep(o, filter, k)).length }))
      .sort((a, b) => b.n - a.n)[0]
  }, [rows.length, filter, orders])

  return (
    <div className="border-t border-line">
      <div aria-hidden className="flex h-9 items-center px-6 text-[12px] font-medium text-ink-3 max-sm:hidden">
        <span className="w-[72px]">Order</span>
        <span className="flex-1">Customer</span>
        <span className="w-[72px] text-right max-md:hidden">Stems</span>
        <span className="w-[124px] pl-8 max-md:hidden">Delivery</span>
        <span className="w-[108px]">State</span>
        <span className="w-[84px] text-right">Total</span>
      </div>
      <div
        ref={box}
        role="table"
        aria-label="Orders"
        aria-rowcount={rows.length}
        tabIndex={rows.length ? 0 : -1}
        onScroll={(e) => setTop(e.currentTarget.scrollTop)}
        style={{ height: `min(${Math.max(rows.length * ROW, 216)}px, var(--most))` }}
        className="relative overflow-y-auto transition-[height] duration-300 ease-[cubic-bezier(0.35,0.15,0.15,1)] [--most:476px] max-sm:[--most:420px] motion-reduce:transition-none overscroll-contain [scrollbar-width:thin] focus-visible:outline-offset-[-2px]"
      >
        <div style={{ height: rows.length * ROW }} className="relative">
          <AnimatePresence initial={false}>
            {rows.slice(from, to).map((o, i) => (
              <Row key={o.id} o={o} y={(from + i) * ROW} index={from + i + 1} view={top} h={h} dayName={dayName} />
            ))}
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {blocker && (
            <motion.div key="none" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.1 } }} exit={{ opacity: 0, transition: exit }} className="absolute inset-0 grid place-items-center px-6 text-center">
              <div>
                <p className="text-[15px] font-medium">No orders like that</p>
                <p className="mt-1 text-[13px] text-pretty text-ink-3">
                  Without “{blocker.k === 'cities' ? cityWords(filter.cities) : blocker.k === 'state' ? STATE[filter.state] : blocker.k === 'worth' ? WORTH[filter.worth] : WHEN[filter.when]}” there would be {plural(blocker.n, 'order')}.
                </p>
                <button type="button" onClick={() => onLoosen(blocker.k)} className="press mt-3 inline-flex h-8 items-center rounded-lg bg-raised px-3 text-[13px] font-medium shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]">
                  Show those {blocker.n}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Row({ o, y: at, index, view, h, dayName }: { o: Order; y: number; index: number; view: number; h: number; dayName: (d: number) => string }) {
  const y = useMotionValue(at)
  const first = useRef(true)
  const still = useStill()
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false
      y.set(at)
      return
    }
    if (still) return void y.set(at)
    /* Rows glide to their new place, but never from further than just outside the window. */
    y.set(Math.min(view + h + 8, Math.max(view - ROW - 8, y.get())))
    const a = animate(y, at, move)
    return () => a.stop()
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const b = BADGE[o.state]
  const gone = o.state === 'canceled'
  return (
    <motion.div
      role="row"
      aria-rowindex={index}
      style={{ y, height: ROW }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      className="absolute inset-x-0 top-0 flex items-center px-6 text-[13.5px] max-sm:px-4"
    >
      <span aria-hidden className="absolute inset-x-6 bottom-0 h-px bg-line max-sm:inset-x-4" />
      <span role="cell" className="nums w-[72px] text-ink-3 max-sm:hidden">#{o.number}</span>
      <span role="cell" className="min-w-0 flex-1 leading-[18px]">
        <span className={cn('block truncate font-medium', gone && 'text-ink-3')}>{o.customer}</span>
        <span className="block truncate text-[12.5px] text-ink-3">
          <span className={cn('sm:hidden', o.state === 'late' ? 'text-bad' : o.state === 'out' ? 'text-info' : '')}>{b.label} · </span>
          {o.city}
          <span className="md:hidden">
            {' '}· <span className={cn(o.state === 'late' && 'max-sm:text-ink-3 text-bad')}>{dayName(o.day)}</span>
            <span className="nums sm:hidden"> · #{o.number}</span>
          </span>
        </span>
      </span>
      <span role="cell" className="nums w-[72px] text-right text-ink-2 max-md:hidden">{o.stems}</span>
      <span role="cell" className={cn('nums w-[124px] pl-8 max-md:hidden', o.state === 'late' ? 'text-bad' : 'text-ink-2')}>{dayName(o.day)}</span>
      <span role="cell" className="w-[108px] max-sm:hidden">
        <span className={cn('inline-flex h-[22px] items-center gap-1.5 rounded-full px-2 text-[12px] font-medium', b.tone)}>
          <span aria-hidden className={cn('size-1.5 rounded-full', b.dot)} />
          {b.label}
        </span>
      </span>
      <span role="cell" className={cn('nums w-[84px] text-right font-medium max-sm:w-auto max-sm:pl-3', gone && 'text-ink-3 line-through decoration-ink-3/50')}>{money(o.total, { cents: false })}</span>
    </motion.div>
  )
}
