'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Download, Search, X } from 'lucide-react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { parts, show } from './lib/dates'
import { money, plural } from './lib/format'
import { ease, enter } from './lib/motion'
import { useStill } from './lib/still'

export type Status = 'paid' | 'due' | 'failed' | 'refunded'
export type Invoice = {
  id: string; number: string; day: number; what: string; cents: number; status: Status
  /** What it was made of, when there's more than one thing. They should add up to `cents`. */
  lines?: { what: string; cents: number }[]
  /** For one that's due: the day it's due. */
  due?: number
}
type Props = {
  /** Who sent them and who they're for, as printed at the top of each one. */
  from: { name: string; address: string }
  to: string
  /** How they're paid, as in "Visa ending 4242". */
  card: string
  invoices: Invoice[]
  /** Resolves with the file's name and size once it's ready. */
  download: (ids: string[]) => Promise<{ file: string; size: string }>
  onPay: (invoice: Invoice) => Promise<void>
}
type Box = { x: number; y: number }
type Flight = { key: number; id: string; from: Box; to: Box; back: boolean }

const LABEL: Record<Status, string> = { paid: 'Paid', due: 'Due', failed: 'Failed', refunded: 'Refunded' }
const PILL: Record<Status, string> = { paid: 'bg-ok-soft text-ok', due: 'bg-warn-soft text-warn', failed: 'bg-bad-soft text-bad', refunded: 'bg-info-soft text-info' }
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const WORDS: Record<string, Status> = { paid: 'paid', unpaid: 'due', due: 'due', open: 'due', owed: 'due', failed: 'failed', declined: 'failed', refunded: 'refunded', refund: 'refunded' }
const SHEET = { w: 30, h: 38 }
/* Every sheet lands at its own slight angle, the same one each time. */
const tilt = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return ((h % 1000) / 1000) * 11 - 5.5 }

type Query = { status?: Status; month?: number; year?: number; over?: number; under?: number; num?: string; words: string[] }
/** Reads "unpaid march over 200", "#1042" or "2025 refunds" into filters, and says back what it understood. */
function read(text: string): Query {
  const q: Query = { words: [] }
  const t = text.toLowerCase().replace(/[,]/g, ' ').replace(/([<>])\s*/g, '$1 ').split(/\s+/).filter(Boolean)
  for (let i = 0; i < t.length; i++) {
    const w = t[i], n = (s?: string) => (s ? Number(s.replace(/[$]/g, '')) : NaN)
    if (WORDS[w] || WORDS[w.replace(/s$/, '')]) q.status = WORDS[w] ?? WORDS[w.replace(/s$/, '')]
    else if (w.length >= 3 && MONTHS.some((m) => m.startsWith(w))) q.month = MONTHS.findIndex((m) => m.startsWith(w))
    else if (/^20\d\d$/.test(w)) q.year = Number(w)
    else if ((w === 'over' || w === '>' || w === 'above') && !Number.isNaN(n(t[i + 1]))) q.over = n(t[++i]) * 100
    else if ((w === 'under' || w === '<' || w === 'below') && !Number.isNaN(n(t[i + 1]))) q.under = n(t[++i]) * 100
    else if (/^\$\d+\+$/.test(w)) q.over = n(w.slice(0, -1)) * 100
    else if (/^#?\d{3,}$/.test(w)) q.num = w.replace('#', '')
    else q.words.push(w)
  }
  return q
}
const fits = (v: Invoice, q: Query) =>
  (!q.status || v.status === q.status) && (q.month === undefined || parts(v.day).m === q.month) && (!q.year || parts(v.day).y === q.year) &&
  (q.over === undefined || v.cents > q.over) && (q.under === undefined || v.cents < q.under) && (!q.num || v.number.includes(q.num)) &&
  q.words.every((w) => `${v.what} ${v.number}`.toLowerCase().includes(w))
const said = (q: Query) => [
  q.status && LABEL[q.status],
  q.month !== undefined && MONTHS[q.month][0].toUpperCase() + MONTHS[q.month].slice(1),
  q.year && String(q.year),
  q.over !== undefined && `Over ${money(q.over, { cents: false })}`,
  q.under !== undefined && `Under ${money(q.under, { cents: false })}`,
  q.num && `#${q.num}`,
  ...q.words.map((w) => `“${w}”`),
].filter(Boolean) as string[]

/**
 * Every invoice, found by saying what you want: “unpaid”, “march over 200”, “#1042”. Point at one and the paper
 * itself is on the desk beside the list. Pay one that failed and it gets stamped. Tick several and they stack up
 * behind it; download, and the stack is squared and clipped into one file.
 */
export function BillingInvoices({ from, to, card, invoices, download, onPay }: Props) {
  const root = useRef<HTMLElement>(null)
  const desk = useRef<HTMLDivElement>(null)
  const pile = useRef<HTMLDivElement>(null)
  const rows = useRef(new Map<string, HTMLElement>())
  const field = useRef<HTMLInputElement>(null)
  const still = useStill()
  const id = useId()
  const [text, setText] = useState('')
  const [tab, setTab] = useState<Status | 'all'>('all')
  const [picked, setPicked] = useState<string[]>([])
  const [landed, setLanded] = useState<Set<string>>(new Set())
  const [flights, setFlights] = useState<Flight[]>([])
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [file, setFile] = useState<{ file: string; size: string } | null>(null)
  const [single, setSingle] = useState<Record<string, 'busy' | 'done'>>({})
  const [paying, setPaying] = useState<string | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [stamped, setStamped] = useState<string | null>(null)
  const [say, region] = useAnnouncer()
  const ticket = useRef(0)
  /* A sheet still in the air when its invoice is unticked shouldn't land. */
  const now = useRef(picked)
  useLayoutEffect(() => { now.current = picked })

  const q = useMemo(() => read(text), [text])
  const chips = said(q)
  const count = (s: Status | 'all') => invoices.filter((v) => (s === 'all' || v.status === s) && fits(v, { ...q, status: undefined })).length
  const shown = invoices.filter((v) => (tab === 'all' || v.status === tab) && fits(v, q))
  const sum = invoices.filter((v) => picked.includes(v.id)).reduce((n, v) => n + v.cents, 0)
  const year = Math.max(...invoices.map((v) => parts(v.day).y))
  const paid = invoices.filter((v) => v.status === 'paid' && parts(v.day).y === year).reduce((n, v) => n + v.cents, 0)
  const owed = invoices.filter((v) => v.status === 'due' || v.status === 'failed').reduce((n, v) => n + v.cents, 0)
  const all = shown.length > 0 && shown.every((v) => picked.includes(v.id))
  const front = invoices.find((v) => v.id === (look ?? picked.at(-1) ?? shown[0]?.id)) ?? null

  useEffect(() => { if (state !== 'done') return; const t = setTimeout(() => setState('idle'), 4200); return () => clearTimeout(t) }, [state])

  /* Wherever the stack is showing: the desk on a wide screen, the little pile on a narrow one. */
  const target = () => (desk.current?.offsetParent ? desk.current : pile.current)
  const spot = (el: Element | null | undefined): Box | null => {
    const o = root.current?.getBoundingClientRect(), r = el?.getBoundingClientRect()
    return o && r ? { x: r.left - o.left + r.width / 2 - SHEET.w / 2, y: r.top - o.top + r.height / 2 - SHEET.h / 2 } : null
  }
  const fly = (ids: string[], back: boolean) => {
    if (still) return
    const to = spot(target())
    if (!to) return
    const next: Flight[] = []
    ids.slice(0, 10).forEach((v) => {
      const from = spot(rows.current.get(v)?.querySelector('[data-mark]'))
      if (from) next.push({ key: ++ticket.current, id: v, from: back ? to : from, to: back ? from : to, back })
    })
    setFlights((f) => [...f, ...next])
    return new Set(next.map((f) => f.id))
  }
  const toggle = (v: Invoice) => {
    if (state === 'busy') return
    setState('idle')
    if (picked.includes(v.id)) {
      setPicked((p) => p.filter((x) => x !== v.id))
      setLanded((s) => { const n = new Set(s); n.delete(v.id); return n })
      fly([v.id], true)
      say(`${v.number} put back. ${plural(picked.length - 1, 'invoice')} picked`)
    } else {
      setPicked((p) => [...p, v.id])
      const going = fly([v.id], false)
      if (!going?.size) setLanded((s) => new Set(s).add(v.id))
      say(`${v.number} picked. ${plural(picked.length + 1, 'invoice')}, ${money(sum + v.cents)}`)
    }
  }
  const everything = () => {
    if (state === 'busy') return
    setState('idle')
    if (all) {
      const out = shown.map((v) => v.id)
      fly(out.filter((v) => landed.has(v)).slice(-6), true)
      setPicked((p) => p.filter((x) => !out.includes(x)))
      setLanded((s) => new Set([...s].filter((x) => !out.includes(x))))
      say('None picked')
    } else {
      const add = shown.map((v) => v.id).filter((v) => !picked.includes(v))
      setPicked((p) => [...p, ...add])
      const going = fly(add, false) ?? new Set()
      setLanded((s) => new Set([...s, ...add.filter((v) => !going.has(v))]))
      say(`${plural(picked.length + add.length, 'invoice')} picked`)
    }
  }
  const clear = () => { fly(picked.filter((v) => landed.has(v)).slice(-6), true); setPicked([]); setLanded(new Set()); setState('idle'); say('Put them all back') }
  const save = async () => {
    if (!picked.length || state !== 'idle') return
    setState('busy')
    say(`Putting ${plural(picked.length, 'invoice')} into one file`)
    const [f] = await Promise.all([download(picked), new Promise((r) => setTimeout(r, 900))])
    setFile(f)
    setState('done')
    say(`${f.file} downloaded`)
  }
  const one = async (v: Invoice) => {
    if (single[v.id] === 'busy') return
    setSingle((s) => ({ ...s, [v.id]: 'busy' }))
    await Promise.all([download([v.id]), new Promise((r) => setTimeout(r, 500))])
    setSingle((s) => ({ ...s, [v.id]: 'done' }))
    say(`${v.number} downloaded`)
    setTimeout(() => setSingle((s) => { const n = { ...s }; delete n[v.id]; return n }), 2200)
  }
  const pay = async (v: Invoice) => {
    if (paying) return
    setPaying(v.id)
    setLook(v.id)
    try {
      await onPay(v)
      setStamped(v.id)
      say(`${v.number} paid, ${money(v.cents)}`)
    } catch { say(`${v.number} wasn’t paid. The card was declined`) }
    setPaying(null)
  }

  const stack = picked.filter((v) => landed.has(v) && v !== front?.id).slice(-5)
  const tabs: (Status | 'all')[] = ['all', 'paid', 'due', 'failed', 'refunded']
  const squared = state !== 'idle'
  const summary = state === 'done' && file ? (
    <div className="min-w-0 animate-appear">
      <p className="truncate font-medium">{file.file}</p>
      <p className="nums text-[12.5px] text-ink-3">{file.size} · downloaded</p>
    </div>
  ) : picked.length ? (
    <div className="min-w-0">
      <p className="nums font-medium"><RollingNumber value={String(picked.length)} /> {picked.length === 1 ? 'invoice' : 'invoices'}</p>
      <p className="nums text-[12.5px] text-ink-3"><RollingNumber value={money(sum)} /></p>
    </div>
  ) : (
    <p className="min-w-0 text-[13px] leading-[18px] text-pretty text-ink-3">Tick invoices to stack them here, then take them as one file.</p>
  )
  const buttons = (
    <span className="flex shrink-0 items-center gap-1">
      {picked.length > 0 && state !== 'done' && <Button variant="ghost" onClick={clear} aria-disabled={state === 'busy' || undefined}>Clear</Button>}
      <Button variant="solid" onClick={save} aria-disabled={!picked.length || state !== 'idle' || undefined} className={cn('h-9 rounded-[10px] px-3.5', !picked.length && state === 'idle' && 'bg-surface text-ink-3 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-surface')}>
        {state === 'done' ? <Check className="size-3.5" strokeWidth={3} /> : <Download className="size-3.5" />}
        <Swap id={state} align="center"><span>{state === 'busy' ? 'Gathering' : state === 'done' ? 'Done' : 'Download'}</span></Swap>
      </Button>
    </span>
  )

  return (
    <Kit>
      <section ref={root} aria-label="Invoices" className="@container relative w-full max-w-[880px] rounded-2xl bg-surface shadow-1">
        <div className="grid @min-[720px]:grid-cols-[minmax(0,1fr)_300px]">
          <div className="@container/list min-w-0">
            <header className="px-5 pt-5 @max-[560px]:px-4">
              <h3 className="text-[13px] text-ink-3">Invoices</h3>
              <p className="nums mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
                <RollingNumber value={money(paid)} className="text-[26px] leading-8 font-semibold tracking-[-0.02em]" />
                <span className="text-ink-2">paid in {year}</span>
                {owed > 0 && <span className="font-medium text-warn"><RollingNumber value={money(owed)} /> to pay</span>}
              </p>
              <div className="relative mt-4">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                <input
                  ref={field}
                  type="search"
                  aria-label="Search invoices"
                  aria-describedby={`${id}-heard`}
                  placeholder="Try “unpaid” or “march over 200”"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Escape' && text) { e.preventDefault(); setText('') } }}
                  className="h-9 w-full rounded-[10px] bg-sunken pr-9 pl-9 text-[13.5px] shadow-[inset_0_0_0_1px_var(--line)] outline-none transition-shadow duration-150 [&::-webkit-search-cancel-button]:hidden focus:bg-surface focus:shadow-[inset_0_0_0_1.5px_var(--ink)] max-sm:text-[16px]"
                />
                {text && <Button size="icon" variant="ghost" aria-label="Clear search" className="absolute top-1/2 right-1 -translate-y-1/2" onClick={() => { setText(''); field.current?.focus() }}><X className="size-3.5" /></Button>}
              </div>
              <p id={`${id}-heard`} aria-live="polite" className="flex min-h-7 flex-wrap items-center gap-1 pt-1.5 text-[12.5px] text-ink-3">
                {chips.length > 0 ? <><span className="mr-0.5">Showing</span>{chips.map((c) => <span key={c} className="animate-appear rounded-md bg-sunken px-1.5 leading-6 font-medium text-ink shadow-[inset_0_0_0_1px_var(--line)]">{c}</span>)}</> : null}
              </p>
            </header>

            <div role="tablist" aria-label="Status" className="flex gap-0.5 overflow-x-auto px-4 pb-2 @max-[560px]:px-3">
              {tabs.map((s) => (
                <button key={s} type="button" role="tab" aria-selected={tab === s} onClick={() => setTab(s)} className={cn('press flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] transition-colors duration-150', tab === s ? 'bg-press font-medium text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink')}>
                  {s === 'all' ? 'All' : LABEL[s]}<span className="nums text-ink-3">{count(s)}</span>
                </button>
              ))}
            </div>

            <div className="border-t border-line" onPointerLeave={() => setLook(null)}>
              <div className="grid h-9 grid-cols-[44px_minmax(0,1fr)_86px_92px_56px] items-center pr-1 text-[12.5px] text-ink-3 @min-[560px]/list:grid-cols-[44px_minmax(0,0.9fr)_minmax(0,1.3fr)_86px_92px_56px] @max-[420px]/list:grid-cols-[44px_minmax(0,1fr)_auto_56px]">
                <label className="grid h-full cursor-pointer place-items-center">
                  <input type="checkbox" checked={all} aria-label={all ? 'Put them all back' : `Pick all ${shown.length} shown`} onChange={everything} className="peer sr-only" />
                  <Mark on={all} part={!all && shown.some((v) => picked.includes(v.id))} />
                </label>
                <span>Invoice</span><span className="hidden @min-[560px]/list:block">For</span><span className="@max-[420px]/list:hidden">Status</span><span className="text-right">Amount</span><span />
              </div>
              <ul data-rows className="min-h-[440px]">
                <AnimatePresence initial={false} mode="popLayout">
                  {shown.map((v) => {
                    const on = picked.includes(v.id)
                    return (
                      <motion.li
                        key={v.id}
                        ref={(el: HTMLLIElement | null) => { if (el) rows.current.set(v.id, el); else rows.current.delete(v.id) }}
                        layout={still ? false : 'position'}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: enter }}
                        exit={{ opacity: 0, transition: { duration: 0.1 } }}
                        onPointerEnter={(e) => { if (e.pointerType === 'mouse') setLook(v.id) }}
                        onFocus={() => setLook(v.id)}
                        className={cn('group relative grid min-h-11 grid-cols-[44px_minmax(0,1fr)_86px_92px_56px] items-center border-b border-line pr-1 transition-colors duration-150 @min-[560px]/list:grid-cols-[44px_minmax(0,0.9fr)_minmax(0,1.3fr)_86px_92px_56px] @max-[420px]/list:grid-cols-[44px_minmax(0,1fr)_auto_56px] @max-[420px]/list:py-2', on ? 'bg-live-soft/50' : front?.id === v.id && look ? 'bg-hover' : 'hover:bg-hover')}
                      >
                        <label className="grid h-full cursor-pointer place-items-center self-stretch">
                          <input type="checkbox" checked={on} onChange={() => toggle(v)} aria-label={`${v.number}, ${v.what}, ${money(v.cents)}, ${LABEL[v.status]}`} className="peer sr-only" />
                          <span data-mark><Mark on={on} /></span>
                        </label>
                        <span className="min-w-0">
                          <span className="nums block truncate font-medium">{v.number}</span>
                          <span className="nums block truncate text-[12.5px] leading-[18px] text-ink-3">{show(v.day, { year: true })}<span className="hidden @max-[420px]/list:inline"> · {v.what}</span></span>
                        </span>
                        <span className="hidden truncate pr-3 text-ink-2 @min-[560px]/list:block">{v.what}</span>
                        <span className="@max-[420px]/list:hidden"><Pill s={v.status} /></span>
                        <span className="nums text-right font-medium @max-[420px]/list:flex @max-[420px]/list:flex-col @max-[420px]/list:items-end @max-[420px]/list:gap-0.5">
                          <span className={cn(v.status === 'refunded' && 'text-ink-3 line-through decoration-ink-3/60')}>{money(v.cents)}</span>
                          <span className="hidden @max-[420px]/list:block"><Pill s={v.status} /></span>
                        </span>
                        <span className="flex justify-center">
                          {(v.status === 'due' || v.status === 'failed') ? (
                            <Button size="sm" aria-disabled={paying !== null || undefined} onClick={() => pay(v)} aria-label={`Pay ${v.number}, ${money(v.cents)}`} className={cn('px-2.5', v.status === 'failed' && 'bg-live text-live-ink shadow-[inset_0_0_0_1px_var(--live-line)] hover:bg-live')}>
                              <Swap id={paying === v.id ? 'b' : 'p'} align="center">{paying === v.id ? 'Paying' : 'Pay'}</Swap>
                            </Button>
                          ) : (
                            <Button size="icon" variant="ghost" aria-label={single[v.id] === 'done' ? `${v.number} downloaded` : `Download ${v.number}`} onClick={() => one(v)} className={cn(single[v.id] === 'done' && 'text-ok hover:text-ok')}>
                              <Swap id={single[v.id] ?? 'idle'} align="center">
                                {single[v.id] === 'done' ? <Check className="size-4" strokeWidth={2.5} /> : single[v.id] === 'busy' ? <span className="block size-3.5 animate-spin rounded-full border-[1.5px] border-ink-3 border-t-transparent" /> : <Download className="size-4" />}
                              </Swap>
                            </Button>
                          )}
                        </span>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
                {!shown.length && (
                  <li className="grid min-h-[440px] place-items-center px-6 text-center">
                    <div>
                      <p className="font-medium">No invoices match{text && <> “{text}”</>}</p>
                      <p className="mt-1 text-[13px] text-ink-3">Try a month, a status, or an amount like “over 100”.</p>
                      <Button size="sm" className="mt-3" onClick={() => { setText(''); setTab('all') }}>Show all invoices</Button>
                    </div>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* The desk. On a wide screen the paper itself; on a narrow one, a tray along the bottom. Always there, so nothing moves when the first one is ticked. */}
          <aside aria-label="Picked invoices" className="flex flex-col rounded-b-2xl border-t border-line bg-sunken @min-[720px]:rounded-r-2xl @min-[720px]:rounded-bl-none @min-[720px]:border-t-0 @min-[720px]:border-l">
            <div className="@min-[720px]:sticky @min-[720px]:top-0">
            <div className="hidden flex-col p-5 pr-7 pb-2 @min-[720px]:flex">
              <div ref={desk} aria-hidden className="relative aspect-[1/1.32] w-full">
                {stack.map((v, i) => (
                  <motion.div key={v} className="absolute inset-0" initial={still ? false : { opacity: 0 }} animate={{ opacity: 1, x: squared ? 0 : (stack.length - i) * 4, y: squared ? 0 : (stack.length - i) * 4, rotate: squared ? 0 : tilt(v) * 0.35 }} transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.34, bounce: squared ? 0.25 : 0.1 }}>
                    <div className="size-full rounded-[3px] bg-[oklch(0.985_0.005_85)] shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_2px_6px_-2px_oklch(0.3_0.03_60/0.2)] dark:bg-[oklch(0.86_0.008_85)]" />
                  </motion.div>
                ))}
                <AnimatePresence initial={false}>
                  {front && <Doc key={front.id} v={front} from={from} to={to} card={card} thump={stamped === front.id} clip={state === 'done' && picked.includes(front.id)} still={still} />}
                </AnimatePresence>
              </div>
            </div>
            <div className="flex min-h-[80px] items-center gap-3 px-5 py-3 @max-[560px]:px-4 @min-[720px]:min-h-[72px] @min-[720px]:pt-2">
              <div ref={pile} aria-hidden className="relative grid size-[48px] shrink-0 place-items-center @min-[720px]:hidden">
                {!picked.length && <span className="absolute opacity-40 grayscale"><Sheet /></span>}
                {picked.filter((v) => landed.has(v)).slice(-6).map((v, i, a) => (
                  <motion.span key={v} className="absolute" initial={false} animate={{ rotate: squared ? 0 : tilt(v), y: squared ? -i * 0.8 : 0 }} transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.32, bounce: 0.2 }}>
                    <Sheet />
                    {state === 'done' && i === a.length - 1 && <span className="absolute -right-2 -bottom-2 grid size-5 place-items-center rounded-full bg-ok text-surface shadow-[0_0_0_2px_var(--sunken)]"><Check className="size-3" strokeWidth={3.5} /></span>}
                  </motion.span>
                ))}
              </div>
              <div className="min-w-0 flex-1">{summary}</div>
              {buttons}
            </div>
            </div>
          </aside>
        </div>

        {flights.map((f) => <Flyer key={f.key} flight={f} big={!!desk.current?.offsetParent} onLand={() => { setFlights((all) => all.filter((x) => x.key !== f.key)); if (!f.back && now.current.includes(f.id)) setLanded((s) => new Set(s).add(f.id)) }} />)}
        {region}
      </section>
    </Kit>
  )
}

const STAMP: Record<Status, [string, string] | null> = {
  paid: ['Paid', 'text-[oklch(0.52_0.12_158)]'],
  failed: ['Declined', 'text-[oklch(0.55_0.17_25)]'],
  refunded: ['Refunded', 'text-[oklch(0.5_0.11_240)]'],
  due: null,
}

/** The invoice itself, as it would print. A rubber stamp says where it stands. */
function Doc({ v, from, to, card, thump, clip, still }: { v: Invoice; from: Props['from']; to: string; card: string; thump: boolean; clip: boolean; still: boolean }) {
  const lines = v.lines ?? [{ what: v.what, cents: v.cents }]
  const stamp = STAMP[v.status]
  return (
    <motion.div
      className="nums absolute inset-0 flex flex-col rounded-[3px] bg-[oklch(0.995_0.004_85)] px-[18px] pt-[18px] pb-4 text-[10.5px] leading-[15px] text-[oklch(0.27_0.012_60)] shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_2px_4px_-2px_oklch(0_0_0/0.08),0_16px_30px_-14px_oklch(0.3_0.03_60/0.32)] dark:bg-[oklch(0.905_0.01_85)]"
      initial={still ? false : { opacity: 0, y: 6 }}
      animate={thump && !still ? { opacity: 1, y: [0, 1.5, 0] } : { opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      transition={{ duration: 0.2, ease }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold">{from.name}</p>
          <p className="whitespace-pre-line text-[9.5px] leading-[13px] text-[oklch(0.5_0.012_60)]">{from.address}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[12px] text-[oklch(0.5_0.012_60)]">Invoice</p>
          <p className="font-medium">{v.number}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[9.5px] leading-[13px]">
        <div><dt className="text-[oklch(0.5_0.012_60)]">Billed to</dt><dd className="truncate text-[10.5px] font-medium">{to}</dd></div>
        <div><dt className="text-[oklch(0.5_0.012_60)]">Date</dt><dd className="text-[10.5px] font-medium">{show(v.day, { year: true })}</dd></div>
      </dl>
      <ul className="mt-4 border-t border-[oklch(0.27_0.012_60/0.12)]">
        {lines.map((l, i) => <li key={i} className="flex justify-between gap-3 border-b border-[oklch(0.27_0.012_60/0.08)] py-1.5"><span className="min-w-0 text-pretty">{l.what}</span><span className="shrink-0">{money(l.cents)}</span></li>)}
      </ul>
      <div className="mt-2 flex items-baseline justify-between">
        <span className="font-medium">Total</span>
        <span className="text-[14px] font-semibold tracking-[-0.01em]">{money(v.cents)}</span>
      </div>
      <p className="mt-auto text-[9.5px] leading-[13px] text-[oklch(0.5_0.012_60)]">
        {v.status === 'paid' ? `Paid with ${card}.` : v.status === 'refunded' ? `Refunded to ${card}.` : v.status === 'failed' ? `${card} was declined. Nothing was taken.` : `Due ${show(v.due ?? v.day + 14)}. Charged to ${card} on the day.`}
      </p>
      {stamp && (
        <motion.span
          key={`${v.status}${thump}`}
          aria-hidden
          className={cn('absolute right-[18px] bottom-[52px] rounded-[6px] px-2 py-0.5 text-[15px] leading-5 font-semibold tracking-[0.02em] opacity-80 mix-blend-multiply shadow-[inset_0_0_0_2px_currentColor] dark:mix-blend-normal', stamp[1])}
          initial={thump && !still ? { scale: 1.9, opacity: 0, rotate: -4 } : false}
          animate={{ scale: 1, opacity: 0.8, rotate: -11 }}
          style={{ rotate: -11 }}
          transition={{ type: 'spring', visualDuration: 0.28, bounce: 0.38 }}
        >
          {stamp[0]}
        </motion.span>
      )}
      {clip && (
        <motion.svg aria-hidden viewBox="0 0 16 44" className="absolute -top-[26px] left-1/2 h-11 w-4 rotate-[4deg] drop-shadow-[0_1px_1px_oklch(0_0_0/0.25)]" initial={still ? false : { y: -16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.35 }}>
          <defs><linearGradient id="bi-wire" x1="0" x2="1"><stop offset="0" stopColor="oklch(0.78 0.01 250)" /><stop offset="0.5" stopColor="oklch(0.95 0.005 250)" /><stop offset="1" stopColor="oklch(0.62 0.012 250)" /></linearGradient></defs>
          <path d="M11 14 V36 a3.5 3.5 0 0 1 -7 0 V8 a5 5 0 0 1 10 0 V32" fill="none" stroke="url(#bi-wire)" strokeWidth="2.2" strokeLinecap="round" />
        </motion.svg>
      )}
    </motion.div>
  )
}

function Mark({ on, part }: { on: boolean; part?: boolean }) {
  return (
    <span className={cn('grid size-[18px] place-items-center rounded-[5px] transition-[background-color,box-shadow] duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink', on ? 'bg-ink text-surface' : 'bg-surface shadow-[inset_0_0_0_1.5px_var(--line-2)] group-hover:shadow-[inset_0_0_0_1.5px_var(--ink-3)]')}>
      {on ? <Check className="size-3" strokeWidth={3.5} /> : part ? <span className="h-[2px] w-2 rounded-full bg-ink-2" /> : null}
    </span>
  )
}

const Pill = ({ s }: { s: Status }) => <span className={cn('inline-flex h-[22px] items-center rounded-full px-2 text-[12px] font-medium', PILL[s])}>{LABEL[s]}</span>

function Sheet() {
  return (
    <span className="relative block h-[38px] w-[30px] overflow-hidden rounded-[3px] bg-[oklch(0.995_0.004_85)] shadow-[0_0_0_1px_oklch(0_0_0/0.07),0_2px_5px_-1px_oklch(0.3_0.03_60/0.18)] [clip-path:polygon(0_0,calc(100%-8px)_0,100%_8px,100%_100%,0_100%)]">
      <span className="absolute top-0 right-0 size-2 rounded-bl-[2px] bg-[oklch(0.9_0.008_85)] shadow-[-1px_1px_1px_oklch(0_0_0/0.1)]" />
      <span className="absolute top-[7px] left-[5px] h-[2.5px] w-2.5 rounded-full bg-[oklch(0.35_0.01_60)]" />
      <span className="absolute top-[14px] left-[5px] h-[1.5px] w-[18px] rounded-full bg-[oklch(0.8_0.008_60)]" />
      <span className="absolute top-[18px] left-[5px] h-[1.5px] w-[14px] rounded-full bg-[oklch(0.8_0.008_60)]" />
      <span className="absolute top-[22px] left-[5px] h-[1.5px] w-[16px] rounded-full bg-[oklch(0.8_0.008_60)]" />
      <span className="absolute right-[5px] bottom-[6px] h-[2.5px] w-2 rounded-full bg-[oklch(0.62_0.09_186)]" />
    </span>
  )
}

/** A sheet on its way between a row and the pile, along a low arc. */
function Flyer({ flight: { from, to, back }, big, onLand }: { flight: Flight; big: boolean; onLand: () => void }) {
  const el = useRef<HTMLSpanElement>(null)
  const done = useRef(onLand)
  useLayoutEffect(() => { done.current = onLand })
  useLayoutEffect(() => {
    const me = el.current!
    const lift = Math.min(90, Math.abs(to.y - from.y) * 0.25 + 30)
    const draw = (k: number) => {
      const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k - lift * Math.sin(Math.PI * k)
      const grow = big ? 3.2 : 1
      const s = back ? grow - (grow - 0.6) * k : 0.6 + (grow - 0.6) * k
      me.style.transform = `translate(${x}px, ${y}px) rotate(${(back ? -1 : 1) * 14 * Math.sin(Math.PI * k)}deg) scale(${s})`
      /* On the desk it melts into the stack behind the paper rather than landing on top of it. */
      me.style.opacity = String(back ? 1 - Math.max(0, (k - 0.7) / 0.3) : Math.min(1, k * 5) * (big ? 1 - Math.max(0, (k - 0.72) / 0.28) : 1))
    }
    draw(0)
    const run = animate(0, 1, { duration: back ? 0.42 : 0.55, ease: back ? ease : [0.3, 0.1, 0.25, 1], onUpdate: draw, onComplete: () => done.current() })
    return () => run.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <span ref={el} aria-hidden className="pointer-events-none absolute top-0 left-0 z-20 origin-center"><Sheet /></span>
}
