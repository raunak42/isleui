'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Search, SlidersHorizontal, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useMemo, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { match } from './lib/search'
import { useStill } from './lib/still'

export type FacetOption<T> = { id: string; label: string; test: (item: T) => boolean; /** A color dot instead of a box. */ swatch?: string }
export type Facet<T> = {
  id: string
  label: string
  /** "any": pick several, matching any of them. "all": each one narrows further, like Pet-safe. */
  kind: 'any' | 'all'
  options: FacetOption<T>[]
}
type Picked = Record<string, string[]>
type Props<T> = {
  items: T[]
  facets: Facet<T>[]
  itemKey: (item: T) => string
  /** The words search looks through. */
  text: (item: T) => string
  card: (item: T) => ReactNode
  noun: [string, string]
  where?: string
  placeholder?: string
  initial?: Picked
}

/**
 * Faceted search where every option says how many you'd get, counted with everything
 * else you've chosen, not out of the whole catalog. Point at one and the results
 * preview it: what would go sinks back and the total rolls to the new number. An option
 * with nothing in it says which of your choices is in the way, and offers to drop it.
 */
export function FindFilters<T>({ items, facets, itemKey, text, card, noun, where, placeholder = 'Search', initial = {} }: Props<T>) {
  const [picked, setPicked] = useState<Picked>(initial)
  const [query, setQuery] = useState('')
  const [peek, setPeek] = useState<{ facet: string; option: string } | null>(null)
  const [stuck, setStuck] = useState<{ facet: string; option: string } | null>(null)
  const [open, setOpen] = useState(false)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  const searched = useMemo(() => (query.trim() ? items.filter((i) => match(query, text(i))) : items), [items, query, text])
  const passes = (item: T, p: Picked, skip?: string) =>
    facets.every((f) => {
      const on = p[f.id] ?? []
      if (f.id === skip || !on.length) return true
      const tests = f.options.filter((o) => on.includes(o.id)).map((o) => o.test)
      return f.kind === 'any' ? tests.some((t) => t(item)) : tests.every((t) => t(item))
    })
  const toggled = (p: Picked, facet: string, option: string): Picked => {
    const on = p[facet] ?? []
    return { ...p, [facet]: on.includes(option) ? on.filter((x) => x !== option) : [...on, option] }
  }
  const run = (p: Picked) => searched.filter((i) => passes(i, p))

  const results = useMemo(() => run(picked), [searched, picked]) // eslint-disable-line react-hooks/exhaustive-deps
  /*
   * How many match this option alongside everything else you've chosen. Options in an "any" group don't
   * count against each other: picking Pink doesn't make White look empty.
   */
  const count = (f: Facet<T>, o: FacetOption<T>) => searched.filter((i) => passes(i, picked, f.kind === 'any' ? f.id : undefined) && o.test(i)).length

  const preview = useMemo(() => (peek ? run(toggled(picked, peek.facet, peek.option)) : null), [peek, picked, searched]) // eslint-disable-line react-hooks/exhaustive-deps
  const staying = useMemo(() => (preview ? new Set(preview.map(itemKey)) : null), [preview, itemKey])
  const shown = preview ?? results
  const active = facets.flatMap((f) => (picked[f.id] ?? []).map((o) => ({ f, o: f.options.find((x) => x.id === o)! })))
  const label = (n: number) => (n === 1 ? noun[0] : noun[1])

  const choose = (facet: string, option: string) => {
    const next = toggled(picked, facet, option)
    setPicked(next)
    setPeek(null)
    setStuck(null)
    const n = run(next).length
    say(`${n} ${label(n)}`)
  }
  /* Which one of your choices, dropped, would let this option have something in it. */
  const blocker = (f: Facet<T>, o: FacetOption<T>) => {
    for (const a of active) {
      if (a.f.id === f.id && f.kind === 'any') continue
      const without = toggled(picked, a.f.id, a.o.id)
      const n = run(toggled(without, f.id, o.id)).length
      if (n > 0) return { ...a, n }
    }
    return null
  }
  const peekCaption = peek && (() => {
    const f = facets.find((x) => x.id === peek.facet)!
    const o = f.options.find((x) => x.id === peek.option)!
    const on = (picked[f.id] ?? []).includes(o.id)
    return `If you ${on ? 'remove' : 'add'} ${o.label}`
  })()
  const onCount = active.length

  const rail = (
    <div className="flex flex-col gap-5">
      {facets.map((f) => (
        <fieldset key={f.id} className="min-w-0">
          <legend className="mb-1.5 px-2 text-[12.5px] text-ink-3">{f.label}</legend>
          <div className="flex flex-col">
            {f.options.map((o) => {
              const on = (picked[f.id] ?? []).includes(o.id)
              const n = count(f, o)
              const none = !on && n === 0
              const why = none && stuck?.facet === f.id && stuck.option === o.id ? blocker(f, o) : null
              return (
                <div key={o.id} onPointerLeave={() => setStuck((s) => (s?.facet === f.id && s.option === o.id ? null : s))}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    data-none={none || undefined}
                    aria-label={`${o.label}, ${n} ${label(n)}`}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && !none && setPeek({ facet: f.id, option: o.id })}
                    onPointerLeave={() => setPeek(null)}
                    onFocus={() => !none && setPeek({ facet: f.id, option: o.id })}
                    onBlur={() => setPeek(null)}
                    onClick={() => (none ? setStuck({ facet: f.id, option: o.id }) : choose(f.id, o.id))}
                    className={cn(
                      'group flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left text-[13.5px] transition-colors duration-100',
                      none ? 'cursor-default text-ink-3' : 'hover:bg-hover',
                    )}
                  >
                    {o.swatch ? (
                      <span
                        aria-hidden
                        className={cn('grid size-4 shrink-0 place-items-center rounded-full transition-[box-shadow] duration-150', none && 'opacity-40')}
                        style={{ background: o.swatch, boxShadow: on ? '0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink)' : 'inset 0 0 0 1px oklch(0 0 0 / 0.1)' }}
                      />
                    ) : (
                      <span aria-hidden className={cn('grid size-4 shrink-0 place-items-center rounded-[5px] transition-[background-color,box-shadow] duration-150', on ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]', none && 'opacity-50')}>
                        <Check className={cn('size-3 transition-[opacity,scale] duration-150', on ? 'opacity-100' : 'scale-50 opacity-0')} strokeWidth={3} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate">{o.label}</span>
                    <span className={cn('shrink-0 text-[12.5px] nums transition-colors duration-100', on ? 'text-ink' : 'text-ink-3')}>
                      <RollingNumber value={String(n)} />
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {why !== null && none && stuck?.facet === f.id && stuck.option === o.id && (
                      <Fold bleed>
                        <p role="status" className="mx-2 mt-1 mb-2 rounded-lg bg-sunken px-2.5 py-2 text-[12.5px] leading-[18px] text-ink-2">
                          {why ? (
                            <>
                              None that are also {why.o.label.toLowerCase()}.{' '}
                              <button type="button" className="press font-medium text-ink underline decoration-line-2 underline-offset-2 hover:decoration-ink" onClick={() => { const next = toggled(toggled(picked, why.f.id, why.o.id), f.id, o.id); setPicked(next); setStuck(null); const k = run(next).length; say(`Dropped ${why.o.label}. ${k} ${label(k)}`) }}>
                                Drop {why.o.label} for {why.n}
                              </button>
                            </>
                          ) : (
                            <>None match your search with this.</>
                          )}
                        </p>
                      </Fold>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )

  return (
    <Kit>
      <section aria-label={`Find ${noun[1]}`} className="grid w-full max-w-[1000px] overflow-hidden rounded-[20px] bg-surface shadow-2 md:h-[800px] md:grid-cols-[232px_1fr]">
        <aside aria-label="Filters" className="overflow-y-auto overscroll-contain border-line bg-sunken/60 p-3 pt-5 max-md:hidden md:border-r">{rail}</aside>

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="flex flex-col gap-4 border-b border-line px-6 pt-5 pb-4 max-sm:px-4">
            <label className="flex h-10 items-center gap-2.5 rounded-xl bg-sunken px-3.5 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink-3)]">
              <Search aria-hidden className="size-4 shrink-0 text-ink-3" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} spellCheck={false} autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-[14px] outline-none" />
              {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="press hit grid size-6 place-items-center rounded-md text-ink-3 hover:text-ink"><X className="size-3.5" /></button>}
            </label>
            <div className="flex items-end justify-between gap-4">
              <div aria-live="off">
                <p className="flex items-baseline gap-2 leading-none">
                  <RollingNumber value={String(shown.length)} className={cn('text-[34px] font-semibold tracking-[-0.02em] transition-colors duration-150', preview && 'text-ink-2')} />
                  <span className="text-[15px] text-ink-2">{label(shown.length)}</span>
                </p>
                <p className="mt-1.5 h-5 text-[13px] text-ink-3">
                  <Swap id={peekCaption ?? 'rest'}>{peekCaption ? <span>{peekCaption}</span> : <span>{where}</span>}</Swap>
                </p>
              </div>
              <button type="button" aria-expanded={open} aria-controls={`${id}-sheet`} onClick={() => setOpen((v) => !v)} className={cn('press flex h-9 shrink-0 items-center gap-2 rounded-xl px-3 text-[13px] font-medium md:hidden', open ? 'bg-press' : 'bg-raised shadow-1')}>
                <SlidersHorizontal aria-hidden className="size-4" /> Filters{onCount ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1 text-[11.5px] text-surface nums">{onCount}</span> : null}
              </button>
            </div>
            <AnimatePresence initial={false}>
              {open && (
                <Fold bleed>
                  <div id={`${id}-sheet`} className="grid grid-cols-2 gap-x-2 gap-y-4 pt-1 pb-1 md:hidden [&>div]:contents">{rail}</div>
                </Fold>
              )}
            </AnimatePresence>
            {active.length > 0 && (
              <div className="-mb-1 flex flex-wrap gap-1.5">
                <AnimatePresence initial={false} mode="popLayout">
                  {active.map(({ f, o }) => (
                    <motion.button
                      layout={!still}
                      key={`${f.id}:${o.id}`}
                      type="button"
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1, transition: enter }}
                      exit={{ opacity: 0, scale: 0.94, transition: exit }}
                      transition={move}
                      onClick={() => choose(f.id, o.id)}
                      aria-label={`Remove ${o.label}`}
                      className="press flex h-7 items-center gap-1.5 rounded-full bg-sunken pr-2 pl-2.5 text-[12.5px] shadow-[inset_0_0_0_1px_var(--line)] hover:bg-hover"
                    >
                      {o.swatch && <span aria-hidden className="size-2.5 rounded-full" style={{ background: o.swatch }} />}
                      {o.label}
                      <X aria-hidden className="size-3 text-ink-3" />
                    </motion.button>
                  ))}
                </AnimatePresence>
                <button type="button" onClick={() => { setPicked({}); say(`${run({}).length} ${noun[1]}`) }} className="press h-7 rounded-full px-2 text-[12.5px] text-ink-3 hover:text-ink">
                  Clear all
                </button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 max-md:h-[560px] max-md:flex-none max-sm:p-4">
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-3 max-sm:grid-cols-2 max-sm:gap-2.5">
              <AnimatePresence initial={false} mode="popLayout">
                {results.map((item) => {
                  const k = itemKey(item)
                  const going = staying && !staying.has(k)
                  return (
                    <motion.li
                      key={k}
                      layout={!still}
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1, transition: { ...move, opacity: enter } }}
                      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16, ease: [0.32, 0.72, 0, 1] } }}
                      transition={move}
                      className="min-w-0"
                    >
                      <div className={cn('h-full transition-[opacity,filter,scale] duration-200 ease-out', going && 'scale-[0.97] opacity-30 saturate-[0.4] motion-reduce:scale-100')}>{card(item)}</div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
            {!results.length && (
              <div className="grid h-full place-content-center justify-items-center gap-2 text-center">
                <p className="text-ink-2">Nothing matches all of that.</p>
                <button type="button" onClick={() => { setPicked({}); setQuery('') }} className="press h-8 rounded-lg bg-raised px-3 text-[13px] font-medium shadow-1">Start again</button>
              </div>
            )}
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}
