'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Bell, BellRing, Check, FileText, FilePlus2, Search, SpellCheck2, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Marked } from './ui/marked'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease, enter, exit, move } from './lib/motion'
import { match } from './lib/search'
import { useStill } from './lib/still'

export type Place = { id: string; label: string; icon: LucideIcon; /** How to say you'd find it there: “In Archive”, “Shared with you”. */ where?: string }
export type FileItem = { id: string; title: string; place: string; meta: string; words?: string; tags: string[] }
export type Filter = { id: string; label: string; test: (f: FileItem) => boolean }
type Props = {
  files: FileItem[]
  /** Where you search by default comes first. */
  places: Place[]
  filters: Filter[]
  synonyms?: Record<string, string>
  initialQuery: string
  initialFilters: string[]
  onCreate?: (title: string) => void
}
type Way = { id: string; ring: 1 | 2 | 3; icon: LucideIcon; title: string; detail: string; n?: number; /** What it did, said afterwards. */ done?: string; run: () => void }
type Came = { done: string; query: string; on: string[]; scope: string[] }

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)

/**
 * A search with no results that doesn't stop there. The search drops in like a stone and
 * a ripple spreads out; everything it touches is something you can do next, and how far
 * out it sits is how far it strays from what you asked. Close by: the same search in
 * another place. Further: one filter fewer, the word your team uses. Furthest: make it.
 */
export function FindEmpty({ files, places, filters, synonyms = {}, initialQuery, initialFilters, onCreate }: Props) {
  const [query, setQuery] = useState(initialQuery)
  const [on, setOn] = useState<string[]>(initialFilters)
  const [scope, setScope] = useState<string[]>([places[0].id])
  const [drop, setDrop] = useState(0)
  const [watching, setWatching] = useState(false)
  const [made, setMade] = useState<string | null>(null)
  /* How you got out of an empty search, so you can go back. Cleared by any change of your own. */
  const [came, setCame] = useState<Came | null>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const run = (q: string, fs: string[], sc: string[]) => {
    const ws = words(q)
    return files.filter((f) => sc.includes(f.place) && fs.every((id) => filters.find((x) => x.id === id)!.test(f)) && ws.every((w) => match(w, `${f.title} ${f.words ?? ''}`)))
  }
  const results = useMemo(() => run(query, on, scope), [query, on, scope]) // eslint-disable-line react-hooks/exhaustive-deps

  const ways = useMemo<Way[]>(() => {
    if (results.length || !query.trim()) return []
    const out: Way[] = []
    for (const p of places.filter((x) => !scope.includes(x.id))) {
      const n = run(query, on, [p.id]).length
      if (n) out.push({ id: `p${p.id}`, ring: 1, icon: p.icon, title: p.where ?? `In ${p.label}`, detail: `${n} ${n === 1 ? 'file' : 'files'}`, n, done: `Also looked in ${p.label}`, run: () => setScope([...scope, p.id]) })
    }
    /* Only the filter that's hiding the most: one way out, not one per chip. */
    const loosest = on.map((id) => ({ id, n: run(query, on.filter((x) => x !== id), scope).length })).sort((a, b) => b.n - a.n)[0]
    if (loosest?.n) {
      const f = filters.find((x) => x.id === loosest.id)!
      out.push({ id: `f${f.id}`, ring: 2, icon: X, title: `Drop ${f.label}`, detail: `${loosest.n} ${loosest.n === 1 ? 'file' : 'files'}`, n: loosest.n, done: `Dropped ${f.label}`, run: () => setOn(on.filter((x) => x !== f.id)) })
    }
    const ws = words(query)
    for (const w of ws) {
      const s = synonyms[w]
      if (!s) continue
      const q = ws.map((x) => (x === w ? s : x)).join(' ')
      const n = run(q, on, scope).length
      if (n) out.push({ id: `s${w}`, ring: 2, icon: SpellCheck2, title: `Try “${s}”`, detail: `${n} ${n === 1 ? 'file' : 'files'}, your team’s word`, n, done: `Searched “${s}” instead`, run: () => setQuery(q) })
    }
    if (ws.length > 1)
      for (const w of ws) {
        const q = ws.filter((x) => x !== w).join(' ')
        const n = run(q, on, scope).length
        if (n) { out.push({ id: `d${w}`, ring: 2, icon: Search, title: `Just “${q}”`, detail: `${n} ${n === 1 ? 'file' : 'files'}`, n, done: `Searched just “${q}”`, run: () => setQuery(q) }); break }
      }
    const nice = query.trim().replace(/\b\p{L}/gu, (c) => c.toUpperCase())
    out.push({ id: 'make', ring: 3, icon: made === nice ? Check : FilePlus2, title: made === nice ? 'Started it' : 'Start a new one', detail: made === nice ? `“${nice}” is in Drive` : `Called “${nice}”`, run: () => { setMade(nice); onCreate?.(nice) } })
    out.push({ id: 'watch', ring: 3, icon: watching ? BellRing : Bell, title: watching ? 'We’ll tell you' : 'Tell me later', detail: watching ? 'When a match is added' : 'When a match is added', run: () => setWatching((v) => !v) })
    const near = out.filter((w) => w.ring < 3).sort((a, b) => a.ring - b.ring).slice(0, 4)
    return [...near, ...out.filter((w) => w.ring === 3)]
  }, [results.length, query, on, scope, watching, made]) // eslint-disable-line react-hooks/exhaustive-deps

  /* A new empty search drops a new stone. Changing what's around it (watching) doesn't. */
  const empty = !results.length && !!query.trim()
  const key = `${query}|${on.join()}|${scope.join()}`
  const last = useRef('')
  useEffect(() => {
    if (!empty || last.current === key) return
    last.current = key
    setDrop((d) => d + 1)
    const near = ways.filter((w) => w.n)
    say(`Nothing for ${query}. ${near.length ? `Nearby: ${near.map((w) => `${w.title}, ${w.detail}`).join('; ')}` : ''}`)
  }, [empty, key]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!empty) last.current = ''
    if (!empty && query.trim()) say(`${results.length} ${results.length === 1 ? 'file' : 'files'}`)
  }, [empty]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Kit>
      <section aria-label="Search files" className="w-full max-w-[680px] overflow-hidden rounded-[20px] bg-surface shadow-2">
        <div className="border-b border-line px-5 pt-4 pb-3.5 max-sm:px-4">
          <label className="flex h-11 items-center gap-3 rounded-xl bg-sunken px-3.5 shadow-[inset_0_0_0_1px_var(--line)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink-3)]">
            <Search aria-hidden className="size-[18px] shrink-0 text-ink-3" />
            <input value={query} onChange={(e) => { setQuery(e.target.value); setCame(null) }} aria-label="Search files" placeholder="Search files" spellCheck={false} autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px]">
            <span className="mr-1 text-ink-3">In</span>
            {places.map((p) => {
              const inside = scope.includes(p.id)
              return (
                <button key={p.id} type="button" aria-pressed={inside} onClick={() => { setCame(null); setScope(inside ? (scope.length > 1 ? scope.filter((x) => x !== p.id) : scope) : [...scope, p.id]) }} className={cn('press flex h-7 items-center gap-1.5 rounded-full px-2.5 transition-colors', inside ? 'bg-ink text-surface' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--line-2)] hover:bg-hover hover:text-ink')}>
                  <p.icon aria-hidden className="size-3.5" />{p.label}
                </button>
              )
            })}
            <span aria-hidden className="mx-1.5 h-4 w-px bg-line-2 max-sm:hidden" />
            {filters.map((f) => {
              const active = on.includes(f.id)
              return (
                <button key={f.id} type="button" aria-pressed={active} onClick={() => { setCame(null); setOn(active ? on.filter((x) => x !== f.id) : [...on, f.id]) }} className={cn('press flex h-7 items-center gap-1 rounded-full px-2.5 transition-colors', active ? 'bg-sunken text-ink shadow-[inset_0_0_0_1px_var(--line-2)]' : 'text-ink-3 hover:bg-hover hover:text-ink')}>
                  {f.label}{active && <X aria-hidden className="size-3 text-ink-3" />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="relative h-[440px] max-sm:h-auto max-sm:min-h-[440px]">
          <AnimatePresence initial={false} mode="popLayout">
            {empty ? (
              <motion.div key="pond" className="absolute inset-0 max-sm:relative" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                <Pond drop={drop} still={still} />
                <div className="pointer-events-none absolute top-1/2 left-1/2 flex max-w-[200px] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-full bg-surface/85 px-3.5 py-1.5 shadow-1 backdrop-blur-sm max-sm:top-[95px]">
                  <Search aria-hidden className="size-3.5 shrink-0 text-ink-3" />
                  <span className="truncate text-[14px] font-medium">{query.trim()}</span>
                </div>
                <ul aria-label="Close by" className="max-sm:relative max-sm:flex max-sm:flex-col max-sm:gap-2 max-sm:px-4 max-sm:pt-[200px] max-sm:pb-4">
                  {ways.map((w, i) => {
                    const near = ways.filter((x) => x.ring < 3)
                    const at = w.ring < 3 ? spot(0.62, [-145, -35, 145, 35][near.indexOf(w)]) : spot(0.95, [180, 0][ways.filter((x) => x.ring === 3).indexOf(w)])
                    return (
                      <motion.li
                        key={`${drop}${w.id}`}
                        className="absolute w-max max-w-[232px] -translate-x-1/2 -translate-y-1/2 max-sm:static max-sm:w-auto max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0"
                        style={{ left: `${at.x}%`, top: `${at.y}%` }}
                        initial={still ? false : { opacity: 0, scale: 0.7, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: { ...move, visualDuration: 0.45, bounce: 0.25, delay: 0.25 + (w.ring - 1) * 0.42 + i * 0.05 } }}
                      >
                        <button
                          type="button"
                          onClick={() => { if (w.done) setCame({ done: w.done, query, on, scope }); w.run(); say(w.title) }}
                          className={cn(
                            'press group flex w-full items-center gap-3 rounded-2xl p-2.5 pr-3.5 text-left transition-[background-color,box-shadow] duration-150',
                            w.ring === 3 ? 'bg-surface/70 shadow-[inset_0_0_0_1px_var(--line-2)] backdrop-blur-sm hover:bg-surface' : 'bg-surface shadow-2 hover:shadow-3',
                            ((w.id === 'watch' && watching) || (w.id === 'make' && made)) && 'bg-ok-soft shadow-[inset_0_0_0_1px_var(--ok)] hover:bg-ok-soft',
                          )}
                        >
                          <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', w.ring === 3 ? 'bg-sunken text-ink-2' : 'bg-[oklch(0.94_0.04_190)] text-[oklch(0.42_0.08_205)] dark:bg-[oklch(0.34_0.05_205)] dark:text-[oklch(0.88_0.07_190)]', ((w.id === 'watch' && watching) || (w.id === 'make' && made)) && 'bg-transparent text-ok')}>
                            <w.icon aria-hidden className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-[13.5px] font-medium">{w.title}</span>
                            <span className="block truncate text-[12px] text-ink-3">{w.detail}</span>
                          </span>
                        </button>
                      </motion.li>
                    )
                  })}
                </ul>
              </motion.div>
            ) : (
              <motion.ul key="list" aria-label="Files" className="absolute inset-0 overflow-y-auto overscroll-contain p-2 max-sm:relative" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                {made && (
                  <motion.li initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease } }} className="mx-1 mb-1 flex items-center gap-3 rounded-xl bg-ok-soft px-3 py-2.5 text-[13px]">
                    <FilePlus2 aria-hidden className="size-4 text-ok" /> Started “{made}”. It’s in your Drive.
                  </motion.li>
                )}
                {results.map((f) => {
                  const p = places.find((x) => x.id === f.place)!
                  return (
                    <li key={f.id} className="flex h-14 items-center gap-3 rounded-xl px-3 hover:bg-hover">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]"><FileText aria-hidden className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px]"><Marked text={f.title} marks={match(query, f.title)?.marks} /></span>
                        <span className="block truncate text-[12.5px] text-ink-3">{f.meta}</span>
                      </span>
                      {f.place !== places[0].id && <span className="flex shrink-0 items-center gap-1 text-[12px] text-ink-3"><p.icon aria-hidden className="size-3.5" />{p.label}</span>}
                    </li>
                  )
                })}
                {came && !empty && (
                  <motion.li data-note initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease, delay: 0.25 } }} className="mx-1 mt-2 flex items-center gap-3 rounded-xl bg-sunken/70 py-1.5 pr-1.5 pl-3 text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]">
                    <span className="min-w-0 flex-1 truncate"><span className="max-sm:hidden">Nothing matched at first. </span><span className="text-ink-2">{came.done}.</span></span>
                    <button type="button" onClick={() => { setQuery(came.query); setOn(came.on); setScope(came.scope); setCame(null) }} className="press h-7 shrink-0 rounded-lg px-2.5 font-medium text-ink-2 transition-colors hover:bg-hover hover:text-ink">Undo</button>
                  </motion.li>
                )}
                {!query.trim() && !made && <li className="grid h-[420px] place-content-center text-ink-3">Type to search your files</li>}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        <div className="flex min-h-11 items-center border-t border-line bg-sunken/70 px-5 py-2.5 text-[13px] max-sm:px-4">
          <Swap id={empty ? `e${key}` : `r${results.length}`}>
            {empty ? (
              <p className="text-ink-3"><span className="text-ink-2">Nothing matches in {places.filter((p) => scope.includes(p.id)).map((p) => p.label).join(' or ')}.</span> {ways.some((w) => w.n) ? 'Closer to the middle is closer to what you asked.' : 'Nothing close by either.'}</p>
            ) : (
              <p className="text-ink-3">{query.trim() ? <><span className="text-ink-2">{results.length} {results.length === 1 ? 'file' : 'files'}</span> in {places.filter((p) => scope.includes(p.id)).map((p) => p.label).join(' and ')}</> : 'Search by name or a word inside'}</p>
            )}
          </Swap>
        </div>
        {region}
      </section>
    </Kit>
  )
}

/* Where something sits: on an oval ring, at an angle measured clockwise from the right. */
function spot(f: number, deg: number) {
  const a = (deg * Math.PI) / 180
  return { x: Math.min(82, Math.max(18, 50 + Math.cos(a) * 50 * f)), y: Math.min(91, Math.max(9, 50 + Math.sin(a) * 50 * f)) }
}

/**
 * The pond: soft light water with two resting rings, and a ripple that runs out from the middle
 * whenever a new search comes up empty. Nothing moves once it has settled.
 */
function Pond({ drop, still }: { drop: number; still: boolean }) {
  return (
    <svg aria-hidden className="absolute inset-0 size-full max-sm:h-[190px]" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs>
        <radialGradient id="find-pond" cx="50%" cy="50%" r="50%">
          <stop offset="0" className="[stop-color:oklch(0.95_0.035_190)] dark:[stop-color:oklch(0.3_0.04_200)]" />
          <stop offset="0.7" className="[stop-color:oklch(0.975_0.018_195)] dark:[stop-color:oklch(0.235_0.02_205)]" />
          <stop offset="1" className="[stop-color:var(--surface)]" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" fill="url(#find-pond)" />
      {[0.62, 0.95].map((f) => (
        <ellipse key={f} cx="50" cy="50" rx={50 * f} ry={50 * f} fill="none" strokeWidth="10" vectorEffect="non-scaling-stroke" className="stroke-[oklch(0.9_0.04_195/0.35)] dark:stroke-[oklch(0.45_0.05_200/0.18)]" />
      ))}
      {!still && [0, 0.22, 0.44].map((d) => (
        <motion.ellipse
          key={`${drop}-${d}`}
          cx="50"
          cy="50"
          fill="none"
          vectorEffect="non-scaling-stroke"
          className="stroke-[oklch(0.72_0.09_195)] dark:stroke-[oklch(0.75_0.09_190)]"
          initial={{ rx: 1, ry: 1, opacity: 0, strokeWidth: 3 }}
          animate={{ rx: 58, ry: 58, opacity: [0, 0.7, 0], strokeWidth: [3, 1.5, 0.5] }}
          transition={{ duration: 1.9, delay: 0.1 + d, ease: [0.2, 0.6, 0.3, 1], opacity: { duration: 1.9, delay: 0.1 + d, times: [0, 0.15, 1] } }}
        />
      ))}
      {!still && (
        <motion.circle key={`s${drop}`} cx="50" cy="50" className="fill-[oklch(0.75_0.09_195)] dark:fill-[oklch(0.75_0.09_190)]" initial={{ r: 0, opacity: 0.8 }} animate={{ r: [0, 3, 0], opacity: [0.8, 0.5, 0] }} transition={{ duration: 0.6, ease: 'easeOut' }} />
      )}
    </svg>
  )
}

