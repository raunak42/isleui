'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Popover } from './ui/popover'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { money, plural } from './lib/format'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type StockStatus = 'live' | 'draft' | 'sold'
export type StockRow = { id: string; name: string; sku: string; stock: number; reorder: number; /** Cents. */ price: number; status: StockStatus }
type Col = 'name' | 'stock' | 'reorder' | 'price' | 'status'
type Value = string | number

type Props = {
  title: string
  rows: StockRow[]
  /** Saves one cell. Reject with a short reason and the cell keeps your value, says why, and offers to try again. */
  save: (id: string, col: Col, value: Value) => Promise<void>
}

const COLS: { key: Col | 'sku'; label: string; w: string; right?: boolean }[] = [
  { key: 'name', label: 'Item', w: 'flex-1 min-w-[196px] max-sm:min-w-[172px] max-sm:flex-none max-sm:w-[172px]' },
  { key: 'sku', label: 'SKU', w: 'w-[132px]' },
  { key: 'stock', label: 'In stock', w: 'w-[96px]', right: true },
  { key: 'reorder', label: 'Reorder at', w: 'w-[104px]', right: true },
  { key: 'price', label: 'Price', w: 'w-[104px]', right: true },
  { key: 'status', label: 'Status', w: 'w-[132px]' },
]
const EDIT: Col[] = ['name', 'stock', 'reorder', 'price', 'status']
const STATUS: Record<StockStatus, { label: string; dot: string }> = {
  live: { label: 'On sale', dot: 'bg-ok' },
  draft: { label: 'Draft', dot: 'bg-ink-3' },
  sold: { label: 'Sold out', dot: 'bg-warn' },
}
const ROW = 44
const NAMES: Record<Col, string> = { name: 'name', stock: 'stock', reorder: 'reorder point', price: 'price', status: 'status' }

const show = (col: Col, v: Value) => (col === 'price' ? money(v as number) : col === 'status' ? STATUS[v as StockStatus].label : String(v))
const raw = (col: Col, v: Value) => (col === 'price' ? ((v as number) / 100).toFixed(2) : String(v))
/** What people type into a number cell: "1,200", "$28", "28.5". Says what's wrong instead of guessing. */
function parse(col: Col, text: string): { ok: true; v: Value } | { ok: false; why: string } {
  const t = text.trim()
  if (col === 'name') return t ? { ok: true, v: t } : { ok: false, why: 'Needs a name' }
  const n = Number(t.replace(/[$,\s]/g, ''))
  if (!t || Number.isNaN(n)) return { ok: false, why: 'Numbers only' }
  if (n < 0) return { ok: false, why: 'Can’t be below zero' }
  if (col === 'price') return n > 10000 ? { ok: false, why: 'Over $10,000?' } : { ok: true, v: Math.round(n * 100) }
  if (!Number.isInteger(n)) return { ok: false, why: 'Whole numbers only' }
  return n > 99999 ? { ok: false, why: 'That’s a lot. Check it' } : { ok: true, v: n }
}

type Mark = { s: 'saving' | 'saved'; at: number; x: number } | { s: 'failed'; why: string; at: number; x: number }
type Change = { id: string; col: Col; from: Value; to: Value }

/** A stock sheet where every cell saves on its own, shows it saved, and can be taken back. */
export function TableEdit({ title, rows: given, save }: Props) {
  const [rows, setRows] = useState(given)
  const [at, setAt] = useState<{ r: number; c: number }>({ r: 0, c: 0 })
  const [edit, setEdit] = useState<{ draft: string; why?: string } | null>(null)
  const [picking, setPicking] = useState(false)
  const [marks, setMarks] = useState<Map<string, Mark>>(new Map())
  const [history, setHistory] = useState<Change[]>([])
  const grid = useRef<HTMLDivElement>(null)
  const retries = useRef(new Map<string, { to: Value; from: Value; undo: boolean }>())
  const scroller = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const index = useMemo(() => new Map(rows.map((r, i) => [r.id, i])), [rows])
  const value = rows.reduce((n, r) => n + (r.status === 'draft' ? 0 : r.stock * r.price), 0)
  const low = rows.filter((r) => r.status !== 'draft' && r.stock <= r.reorder).length
  const saving = [...marks.values()].filter((m) => m.s === 'saving').length
  const failed = [...marks.values()].filter((m) => m.s === 'failed').length
  const col = EDIT[at.c]
  const row = rows[at.r]
  const key = (id: string, c: Col) => `${id}:${c}`

  const mark = (k: string, m: Mark | null) =>
    setMarks((all) => {
      const next = new Map(all)
      if (m) next.set(k, m)
      else next.delete(k)
      return next
    })

  /* The value changes at once; the save follows. If it fails, your value stays put so nothing you typed is lost. */
  const write = async (id: string, c: Col, to: Value, from: Value, opts: { undo?: boolean; x?: number } = {}) => {
    const k = key(id, c)
    setRows((all) => all.map((r) => (r.id === id ? { ...r, [c]: to } : r)))
    mark(k, { s: 'saving', at: performance.now(), x: opts.x ?? 0.5 })
    try {
      await save(id, c, to)
      mark(k, { s: 'saved', at: performance.now(), x: opts.x ?? 0.5 })
      if (!opts.undo) setHistory((h) => [...h.slice(-29), { id, col: c, from, to }])
      const name = rows[index.get(id)!]?.name
      say(opts.undo ? `Undone. ${name} ${NAMES[c]} is ${show(c, to)} again` : `Saved. ${name} ${NAMES[c]} ${show(c, to)}`)
      setTimeout(() => setMarks((all) => (all.get(k)?.s === 'saved' && performance.now() - all.get(k)!.at > 1900 ? (all.delete(k), new Map(all)) : all)), 2000)
    } catch (e) {
      const why = e instanceof Error ? e.message : 'Didn’t save'
      mark(k, { s: 'failed', why, at: performance.now(), x: 0.5 })
      say(`${rows[index.get(id)!]?.name} ${NAMES[c]} didn’t save: ${why}. Press Enter on it to try again`)
      retries.current.set(k, { to, from, undo: !!opts.undo })
    }
  }
  const retry = (id: string, c: Col) => {
    const r = retries.current.get(key(id, c))
    if (!r) return
    retries.current.delete(key(id, c))
    void write(id, c, r.to, r.from, { undo: r.undo })
  }

  const begin = (draft?: string) => {
    if (!row) return
    if (marks.get(key(row.id, col))?.s === 'failed') return retry(row.id, col)
    if (col === 'status') return setPicking(true)
    setEdit({ draft: draft ?? raw(col, row[col]) })
  }
  const finish = (move: 'down' | 'right' | 'left' | 'none', x?: number) => {
    if (!edit || !row) return
    const p = parse(col, edit.draft)
    if (!p.ok) {
      setEdit({ ...edit, why: p.why })
      say(p.why)
      return
    }
    setEdit(null)
    if (p.v !== row[col]) void write(row.id, col, p.v, row[col], { x })
    go(move)
    grid.current?.focus({ preventScroll: true })
  }
  const cancel = () => {
    setEdit(null)
    grid.current?.focus({ preventScroll: true })
  }
  const go = (move: 'down' | 'up' | 'right' | 'left' | 'none') => {
    setAt(({ r, c }) => ({
      r: Math.max(0, Math.min(rows.length - 1, r + (move === 'down' ? 1 : move === 'up' ? -1 : 0))),
      c: Math.max(0, Math.min(EDIT.length - 1, c + (move === 'right' ? 1 : move === 'left' ? -1 : 0))),
    }))
  }
  const undo = () => {
    const last = history.at(-1)
    if (!last) return
    setHistory((h) => h.slice(0, -1))
    const i = index.get(last.id)
    if (i === undefined) return
    setAt({ r: i, c: EDIT.indexOf(last.col) })
    void write(last.id, last.col, last.from, last.to, { undo: true })
  }

  useEffect(() => {
    const z = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.shiftKey || edit) return
      if (!grid.current?.contains(document.activeElement) && document.activeElement !== grid.current) return
      e.preventDefault()
      undo()
    }
    addEventListener('keydown', z)
    return () => removeEventListener('keydown', z)
  })

  const keys = (e: KeyboardEvent) => {
    if (edit || picking) return
    const moves: Record<string, 'down' | 'up' | 'right' | 'left'> = { ArrowDown: 'down', ArrowUp: 'up', ArrowRight: 'right', ArrowLeft: 'left' }
    if (moves[e.key]) {
      e.preventDefault()
      go(moves[e.key])
    } else if (e.key === 'Tab' && !e.shiftKey && at.c < EDIT.length - 1) {
      e.preventDefault()
      go('right')
    } else if (e.key === 'Tab' && e.shiftKey && at.c > 0) {
      e.preventDefault()
      go('left')
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      begin()
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault()
      setAt(({ r, c }) => ({ r: Math.max(0, Math.min(rows.length - 1, r + (e.key === 'PageDown' ? 10 : -10))), c }))
    } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && col !== 'status') {
      e.preventDefault()
      begin(e.key)
    }
  }

  /* The cell with focus always stays in view, clear of the sticky header and the first column. */
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const y = at.r * ROW
    if (y < el.scrollTop) el.scrollTop = y
    else if (y + ROW > el.scrollTop + el.clientHeight - 36) el.scrollTop = y + ROW - el.clientHeight + 36
    const cell = el.querySelector<HTMLElement>(`#${CSS.escape(cellId(rows[at.r]?.id ?? '', EDIT[at.c]))}`)
    if (cell && at.c > 0) {
      const sticky = el.querySelector<HTMLElement>('[data-sticky]')?.offsetWidth ?? 0
      const l = cell.offsetLeft - sticky
      const r = cell.offsetLeft + cell.offsetWidth - el.clientWidth
      if (el.scrollLeft > l) el.scrollLeft = l
      else if (el.scrollLeft < r) el.scrollLeft = r
    } else if (at.c === 0) el.scrollLeft = 0
  }, [at, rows])

  const last = history.at(-1)
  const lastRow = last && rows[index.get(last.id) ?? -1]

  return (
    <Kit>
      <section aria-label={title} className="w-full max-w-[960px] overflow-hidden rounded-2xl bg-surface shadow-1">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 px-6 pt-5 pb-5 max-sm:px-4">
          <div className="min-w-0">
            <h3 className="text-[13px] font-medium text-ink-3">{title}</h3>
            <div className="mt-1 flex items-baseline gap-2.5">
              <RollingNumber value={money(value, { cents: false })} className="text-[34px] leading-[40px] font-semibold tracking-[-0.025em]" />
              <span className="text-[13.5px] text-ink-2">on the shelves</span>
            </div>
            <p className="nums mt-1 flex items-center text-[13px] text-ink-3">
              {rows.length} items<span className="px-1.5">·</span>
              <span className={cn(low && 'text-warn')}>
                <RollingNumber value={String(low)} /> to reorder
              </span>
              {low > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const lows = rows.map((r, i) => (r.status !== 'draft' && r.stock <= r.reorder ? i : -1)).filter((i) => i >= 0)
                    const next = lows.find((i) => i > at.r) ?? lows[0]
                    setAt({ r: next, c: EDIT.indexOf('stock') })
                    grid.current?.focus({ preventScroll: true })
                    say(`${rows[next].name}: ${rows[next].stock} in stock, reorder at ${rows[next].reorder}`)
                  }}
                  className="press ml-1.5 inline-flex h-6 items-center rounded-md px-1.5 font-medium text-ink-2 hover:bg-hover hover:text-ink"
                >
                  Show next
                </button>
              )}
            </p>
          </div>
          <SaveState saving={saving} failed={failed} count={history.length} />
        </header>

        <div
          ref={grid}
          role="grid"
          tabIndex={0}
          aria-label={`${title}. Arrows move, Enter or typing edits, Escape cancels, Command Z undoes.`}
          aria-rowcount={rows.length + 1}
          aria-colcount={COLS.length}
          aria-activedescendant={row ? cellId(row.id, col) : undefined}
          onKeyDown={keys}
          className="group/grid relative border-t border-line outline-none"
        >
          <Body
            scroller={scroller}
            rows={rows}
            at={at}
            edit={edit}
            marks={marks}
            still={still}
            onPick={(r, c, x) => {
              const same = r === at.r && c === at.c
              /* A press inside the cell being edited belongs to the text box. */
              if (same && edit) return
              if (x === 'dbl') return void (same && !picking && begin())
              setAt({ r, c })
              /* Moving focus off an open editor commits it, before the new cell takes over. */
              grid.current?.focus({ preventScroll: true })
              if (same) begin()
            }}
            onDraft={(draft) => setEdit({ draft })}
            onFinish={finish}
            onCancel={cancel}
            onRetry={retry}
          />
          {picking && row && (
            <StatusPicker
              anchorId={cellId(row.id, 'status')}
              value={row.status}
              onPick={(s) => {
                setPicking(false)
                grid.current?.focus({ preventScroll: true })
                if (s !== row.status) void write(row.id, 'status', s, row.status)
              }}
              onClose={() => {
                setPicking(false)
                grid.current?.focus({ preventScroll: true })
              }}
            />
          )}
        </div>

        <footer className="flex min-h-12 items-center gap-3 border-t border-line px-6 py-2 text-[13px] text-pretty max-sm:px-4">
          <Swap id={last ? `${last.id}${last.col}${history.length}` : 'none'} className="min-w-0 flex-1">
            {last && lastRow ? (
              <span className="flex min-w-0 items-center gap-1.5 text-ink-3">
                <span className="truncate">
                  <span className="text-ink-2">{lastRow.name}</span> {NAMES[last.col]} <span className="nums">{show(last.col, last.from)}</span> → <span className="nums text-ink-2">{show(last.col, last.to)}</span>
                </span>
              </span>
            ) : (
              <span className="text-ink-3">
                <span className="[@media(hover:none)]:hidden">Double-click a cell or start typing. Each cell saves on its own.</span>
                <span className="hidden [@media(hover:none)]:inline">Tap a cell twice to change it. Each cell saves on its own.</span>
              </span>
            )}
          </Swap>
          <button
            type="button"
            onClick={undo}
            disabled={!last}
            className="press -mr-2 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 font-medium text-ink-2 hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-0"
          >
            <Undo2 className="size-3.5" strokeWidth={2.25} /> Undo
            <kbd className="ml-0.5 font-sans text-[12px] text-ink-3 [@media(hover:none)]:hidden">⌘Z</kbd>
          </button>
        </footer>
        {region}
      </section>
    </Kit>
  )
}

const cellId = (id: string, c: Col | 'sku') => `te-${id}-${c}`

function SaveState({ saving, failed, count }: { saving: number; failed: number; count: number }) {
  const id = failed ? 'failed' : saving ? 'saving' : count ? 'saved' : 'idle'
  return (
    <div className="flex h-8 items-center text-[13px]" aria-hidden>
      <Swap id={id} align="end">
        {failed ? (
          <span className="inline-flex items-center gap-2 text-bad">
            <span className="size-1.5 rounded-full bg-bad" /> {plural(failed, 'change')} didn’t save
          </span>
        ) : saving ? (
          <span className="inline-flex items-center gap-2 text-ink-2">
            <span className="size-1.5 animate-pulse rounded-full bg-ink-3" /> Saving
          </span>
        ) : count ? (
          <span className="inline-flex items-center gap-2 text-ink-2">
            <Tick className="size-3.5 text-ok" draw={false} /> Every change saved
          </span>
        ) : (
          <span className="text-ink-3">Saves as you go</span>
        )}
      </Swap>
    </div>
  )
}

function Body({ scroller, rows, at, edit, marks, still, onPick, onDraft, onFinish, onCancel, onRetry }: {
  scroller: React.RefObject<HTMLDivElement | null>
  rows: StockRow[]
  at: { r: number; c: number }
  edit: { draft: string; why?: string } | null
  marks: Map<string, Mark>
  still: boolean
  onPick: (r: number, c: number, x?: 'dbl') => void
  onDraft: (d: string) => void
  onFinish: (move: 'down' | 'right' | 'left' | 'none', x?: number) => void
  onCancel: () => void
  onRetry: (id: string, c: Col) => void
}) {
  const [top, setTop] = useState(0)
  const [h, setH] = useState(440)
  useLayoutEffect(() => {
    const el = scroller.current!
    const o = new ResizeObserver(() => setH(el.clientHeight))
    o.observe(el)
    return () => o.disconnect()
  }, [scroller])
  const from = Math.max(0, Math.floor(top / ROW) - 4)
  const to = Math.min(rows.length, Math.ceil((top + h) / ROW) + 4)

  return (
    <div ref={scroller} onScroll={(e) => setTop(e.currentTarget.scrollTop)} className="relative h-[440px] overflow-auto overscroll-contain [scrollbar-width:thin] max-sm:h-[420px]">
      <div className="w-max min-w-full">
        <div role="row" aria-rowindex={1} className="sticky top-0 z-[3] flex h-9 items-center border-b border-line bg-surface text-[12px] font-medium text-ink-3">
          {COLS.map((c, i) => (
            <span
              key={c.key}
              role="columnheader"
              data-sticky={i === 0 || undefined}
              className={cn('flex h-full shrink-0 items-center px-3', c.w, c.right && 'justify-end', i === 0 && 'sticky left-0 z-[1] bg-surface pl-6 max-sm:pl-4')}
            >
              {c.label}
            </span>
          ))}
        </div>
        <div className="relative" style={{ height: rows.length * ROW }}>
          {rows.slice(from, to).map((r, k) => {
            const i = from + k
            const lowStock = r.status !== 'draft' && r.stock <= r.reorder
            return (
              <div key={r.id} role="row" aria-rowindex={i + 2} className="group/row absolute inset-x-0 flex" style={{ top: i * ROW, height: ROW }}>
                {COLS.map((c, ci) => {
                  const e = c.key === 'sku' ? -1 : EDIT.indexOf(c.key)
                  const active = e >= 0 && at.r === i && at.c === e
                  const m = c.key === 'sku' ? undefined : marks.get(`${r.id}:${c.key}`)
                  return (
                    <div
                      key={c.key}
                      id={cellId(r.id, c.key)}
                      role="gridcell"
                      aria-readonly={c.key === 'sku' || undefined}
                      aria-selected={active}
                      onPointerDown={(ev) => {
                        if (e < 0 || ev.button !== 0) return
                        if ((ev.target as HTMLElement).closest('input,button')) return
                        ev.preventDefault()
                        onPick(i, e)
                      }}
                      onDoubleClick={(ev) => e >= 0 && !(ev.target as HTMLElement).closest('input') && onPick(i, e, 'dbl')}
                      className={cn(
                        'relative flex h-full shrink-0 items-center px-3 text-[13.5px]',
                        c.w,
                        c.right && 'justify-end',
                        e >= 0 && 'cursor-cell',
                        ci === 0 && 'sticky left-0 z-[1] bg-surface pl-6 font-medium max-sm:pl-4',
                      )}
                    >
                      <span aria-hidden className={cn('absolute bottom-0 h-px bg-line', ci === 0 ? 'right-0 left-6 max-sm:left-4' : ci === COLS.length - 1 ? 'right-6 left-0 max-sm:right-4' : 'inset-x-0')} />
                      {m && <Wash m={m} still={still} />}
                      {active && edit ? (
                        <Editor col={c.key as Col} edit={edit} onDraft={onDraft} onFinish={onFinish} onCancel={onCancel} right={c.right} />
                      ) : (
                        <Shown r={r} col={c.key} m={m} lowStock={lowStock} onRetry={() => onRetry(r.id, c.key as Col)} />
                      )}
                      {active && !edit && (
                        <span aria-hidden className="pointer-events-none absolute inset-[3px] rounded-[7px] opacity-0 shadow-[inset_0_0_0_1.5px_var(--ink-2)] transition-opacity duration-100 group-focus-within/grid:opacity-100" />
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Shown({ r, col, m, lowStock, onRetry }: { r: StockRow; col: Col | 'sku'; m?: Mark; lowStock: boolean; onRetry: () => void }) {
  if (col === 'sku') return <span className="nums truncate text-[12.5px] tracking-[0.01em] text-ink-3">{r.sku}</span>
  if (m?.s === 'failed')
    return (
      <span className="relative flex min-w-0 items-center gap-1.5 text-bad">
        <span className="nums truncate">{show(col, r[col])}</span>
        <button type="button" tabIndex={-1} onClick={onRetry} aria-label={`Didn’t save: ${m.why}. Try again`} title={m.why} className="hit grid size-5 shrink-0 place-items-center rounded-md hover:bg-bad-soft">
          <RotateCcw className="size-3" strokeWidth={2.5} />
        </button>
      </span>
    )
  const tick = m?.s === 'saved'
  const body =
    col === 'status' ? (
      <span className="inline-flex items-center gap-2 text-ink-2">
        <span aria-hidden className={cn('size-1.5 rounded-full', STATUS[r.status].dot)} />
        {STATUS[r.status].label}
        <ChevronDown aria-hidden className="size-3.5 text-ink-3 opacity-0 transition-opacity group-hover/row:opacity-100" />
      </span>
    ) : col === 'stock' ? (
      <span className={cn('nums inline-flex items-center gap-1.5', lowStock ? 'text-warn' : 'text-ink')}>
        {lowStock && <span aria-hidden className="size-1.5 rounded-full bg-warn" />}
        {r.stock}
        {lowStock && <span className="sr-only">, below reorder point</span>}
      </span>
    ) : col === 'name' ? (
      <span className="truncate">{r.name}</span>
    ) : (
      <span className={cn('nums', col === 'reorder' ? 'text-ink-2' : 'text-ink')}>{show(col, r[col])}</span>
    )
  return (
    <span className={cn('relative flex min-w-0 items-center gap-1.5', col !== 'name' && col !== 'status' && 'justify-end')}>
      {/* The tick sits just outside the number, so the column of figures never moves. */}
      <AnimatePresence>{tick && <motion.span key="t" className={cn('absolute top-1/2 -translate-y-1/2', col === 'name' || col === 'status' ? '-right-5' : '-left-5')} exit={{ opacity: 0, transition: { duration: 0.4 } }}><Tick className="size-3.5 text-ok" /></motion.span>}</AnimatePresence>
      {body}
    </span>
  )
}

/**
 * Wet ink: a soft wash spreads from where you were while it saves, then dries
 * away once the server says yes. Nothing flashes; it only fades.
 */
function Wash({ m, still }: { m: Mark; still: boolean }) {
  const tone = m.s === 'failed' ? 'var(--bad-soft)' : m.s === 'saved' ? 'var(--ok-soft)' : 'color-mix(in oklab, var(--info-soft) 70%, var(--surface))'
  return (
    <motion.span
      aria-hidden
      className="pointer-events-none absolute inset-[3px] overflow-hidden rounded-[7px]"
      initial={false}
      animate={{ opacity: m.s === 'saved' ? 0 : 1 }}
      transition={{ duration: m.s === 'saved' ? 1.4 : 0.2, delay: m.s === 'saved' ? 0.35 : 0, ease: 'easeOut' }}
    >
      <motion.span
        className="absolute inset-0"
        style={{ background: tone, transformOrigin: `${m.x * 100}% 50%` }}
        initial={still ? false : { scaleX: 0.15, opacity: 0.6 }}
        animate={{ scaleX: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
      />
      {m.s === 'saving' && !still && (
        <motion.span
          className="absolute inset-y-0 w-1/2 bg-[linear-gradient(90deg,transparent,color-mix(in_oklab,var(--surface)_60%,transparent),transparent)]"
          initial={{ x: '-100%' }}
          animate={{ x: '220%' }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
        />
      )}
    </motion.span>
  )
}

function Tick({ className, draw = true }: { className?: string; draw?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <motion.path
        d="M3.5 8.4 6.6 11.4 12.5 4.8"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1], delay: 0.05 }}
      />
    </svg>
  )
}

function Editor({ col, edit, onDraft, onFinish, onCancel, right }: { col: Col; edit: { draft: string; why?: string }; onDraft: (d: string) => void; onFinish: (m: 'down' | 'right' | 'left' | 'none', x?: number) => void; onCancel: () => void; right?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useLayoutEffect(() => {
    const el = input.current!
    el.focus({ preventScroll: true })
    /* Typing to start replaces the value; Enter or a double-click keeps it and puts the caret at the end. */
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])
  return (
    <motion.span
      initial={{ scale: 0.98, opacity: 0.6 }}
      animate={{ scale: 1, opacity: 1, transition: enter }}
      className="absolute -inset-x-1 inset-y-[2px] z-[2] flex items-center rounded-lg bg-raised shadow-2"
    >
      <input
        ref={input}
        value={edit.draft}
        inputMode={col === 'name' ? 'text' : col === 'price' ? 'decimal' : 'numeric'}
        aria-label={`Edit ${NAMES[col]}`}
        aria-invalid={!!edit.why || undefined}
        aria-describedby={edit.why ? 'te-why' : undefined}
        onChange={(e) => onDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            done.current = true
            onFinish('down', right ? 0.9 : 0.1)
          } else if (e.key === 'Tab') {
            e.preventDefault()
            done.current = true
            onFinish(e.shiftKey ? 'left' : 'right', right ? 0.9 : 0.1)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            done.current = true
            onCancel()
          }
          e.stopPropagation()
        }}
        onBlur={() => {
          if (!done.current) onFinish('none', right ? 0.9 : 0.1)
        }}
        className={cn('nums h-full w-full min-w-0 rounded-lg bg-transparent px-3 text-[13.5px] outline-none', right && 'text-right', col === 'name' && 'font-medium', edit.why && 'text-bad shadow-[inset_0_0_0_1.5px_var(--bad)]')}
      />
      <AnimatePresence>
        {edit.why && (
          <motion.span
            id="te-why"
            key={edit.why}
            initial={{ opacity: 0, y: -2 }}
            animate={{ opacity: 1, y: 0, transition: enter }}
            exit={{ opacity: 0, transition: exit }}
            className={cn('absolute top-full z-[4] mt-1 rounded-md bg-ink px-2 py-1 text-[12px] font-medium whitespace-nowrap text-surface shadow-2', right ? 'right-1' : 'left-1')}
          >
            {edit.why}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  )
}

function StatusPicker({ anchorId, value, onPick, onClose }: { anchorId: string; value: StockStatus; onPick: (s: StockStatus) => void; onClose: () => void }) {
  const anchor = useRef<HTMLElement | null>(document.getElementById(anchorId))
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus({ preventScroll: true })
  }, [])
  const keys = (e: KeyboardEvent) => {
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role=menuitemradio]') ?? [])]
    const i = all.indexOf(document.activeElement as HTMLElement)
    const by = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    e.stopPropagation()
    if (e.key === 'Tab') return onClose()
    if (!by) return
    e.preventDefault()
    all[(i + by + all.length) % all.length]?.focus()
  }
  return (
    <Popover open anchor={anchor} onClose={onClose} className="w-[180px] p-1.5">
      <div ref={list} role="menu" aria-label="Status" onKeyDown={keys}>
        {(Object.keys(STATUS) as StockStatus[]).map((s) => (
          <button
            key={s}
            type="button"
            role="menuitemradio"
            aria-checked={s === value}
            onClick={() => onPick(s)}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] outline-none hover:bg-hover focus-visible:bg-hover"
          >
            <span aria-hidden className={cn('size-1.5 rounded-full', STATUS[s].dot)} />
            <span className={cn('flex-1', s === value ? 'font-medium text-ink' : 'text-ink-2')}>{STATUS[s].label}</span>
            {s === value && <Tick className="size-3.5 text-ink-2" draw={false} />}
          </button>
        ))}
      </div>
    </Popover>
  )
}
