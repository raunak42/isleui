'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AlertCircle, Check, ChevronDown, Copy, FileSpreadsheet, RotateCcw } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Row = Record<string, string>
export type Column = { key: string; label: string; /** Hidden on small screens. */ wide?: boolean }
export type Problem = {
  column: string
  /** What’s wrong, in a few plain words. Becomes the heading. */
  title: string
  /** Why, and what has and hasn’t happened. */
  why: string
  /** Likely fixes, best first. */
  suggest: string[]
  /** Whether a typed fix is good enough to carry on with. Return why not, or nothing. */
  test: (value: string) => string | undefined
  /** A short code for whoever looks after the import. */
  code: string
  /** Turns another row’s bad value into a fixed one the same way you fixed this one, or leaves it alone. */
  same?: (row: Row, fixed: string, was: string) => string | undefined
}

type Props = {
  file: string
  rows: Row[]
  columns: Column[]
  /** The column that names a row, for the plain sentences. */
  name: string
  /** Says what’s wrong with a row, or nothing. */
  check: (row: Row) => Problem | undefined
  /** What a single row is called. */
  noun?: [string, string]
}
type Stop = { at: number; problem: Problem; value: string; others: number[] }

const H = 40
const fmt = (n: number) => n.toLocaleString('en-US')

/**
 * An import that stops at the one bad row instead of failing the whole file.
 * It says what’s wrong in plain words, shows you the row with the bad cell,
 * lets you fix it right there, and carries on from where it stopped. It
 * offers to fix the other rows with the same problem the same way.
 */
export function StateError({ file, rows, columns, name, check, noun = ['row', 'rows'] }: Props) {
  const total = rows.length
  const pos = useMotionValue(0)
  const [at, setAt] = useState(0)
  const [stop, setStop] = useState<Stop | null>(null)
  const [done, setDone] = useState(false)
  const [fixes, setFixes] = useState<Record<number, Row>>({})
  const [skipped, setSkipped] = useState<number[]>([])
  const [byYou, setByYou] = useState<number[]>([])
  const [same, setSame] = useState<number[]>([])
  const [also, setAlso] = useState(true)
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [running, setRunning] = useState(true)
  const field = useRef<HTMLInputElement>(null)
  const byHand = useRef(false)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  useMotionValueEvent(pos, 'change', (v) => setAt(v))
  const rowAt = (i: number) => fixes[i] ?? rows[i]

  /* Runs from wherever it is to the next problem, or the end. Fast through the easy part, slowing as it arrives. */
  const run = (from: number, fixed: Record<number, Row>, skip: number[]) => {
    let next = -1
    for (let i = from; i < total; i++) {
      if (skip.includes(i)) continue
      if (check(fixed[i] ?? rows[i])) { next = i; break }
    }
    const target = next < 0 ? total : next
    setRunning(true)
    setStop(null)
    const go = animate(pos, target, { duration: still ? 0 : Math.min(2.4, Math.max(0.7, (target - from) / 520)), ease: [0.3, 0.6, 0.25, 1] })
    void go.then(() => {
      setRunning(false)
      if (next < 0) { setDone(true); say(`All ${fmt(total)} ${noun[1]} imported`); return }
      const problem = check(fixed[next] ?? rows[next])!
      const bad = (fixed[next] ?? rows[next])[problem.column]
      const others: number[] = []
      if (problem.same) for (let i = next + 1; i < total; i++) { const r = fixed[i] ?? rows[i]; const p = check(r); if (p?.code === problem.code && problem.same(r, problem.suggest[0] ?? bad, r[problem.column]) !== undefined) others.push(i) }
      setStop({ at: next, problem, value: bad, others })
      setValue(bad)
      setOpen(false)
      say(`Stopped at ${noun[0]} ${next + 1}. ${problem.title}. ${fmt(next)} ${noun[1]} are in`)
      /* Only take the keyboard if they were the one who set it going. */
      if (byHand.current) requestAnimationFrame(() => { field.current?.focus(); field.current?.select() })
    })
    return go
  }
  useEffect(() => { const go = run(0, {}, []); return () => go.stop() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const why = stop && stop.problem.test(value.trim())
  /* Still the value that stopped it: no need to shout about it twice. */
  const untouched = !!stop && value.trim() === stop.value
  const carryOn = () => {
    if (!stop || why) return
    byHand.current = true
    const i = stop.at, fixed = value.trim()
    const next = { ...fixes, [i]: { ...rowAt(i), [stop.problem.column]: fixed } }
    const sameNow: number[] = []
    if (also && stop.problem.same) for (const j of stop.others) {
      const r = rowAt(j), v = stop.problem.same(r, fixed, stop.value)
      if (v !== undefined) { next[j] = { ...r, [stop.problem.column]: v }; sameNow.push(j) }
    }
    setFixes(next)
    setByYou((b) => [...b, i])
    setSame((s) => [...s, ...sameNow])
    run(i, next, skipped)
  }
  const skip = () => {
    if (!stop) return
    byHand.current = true
    const s = [...skipped, stop.at]
    setSkipped(s)
    run(stop.at, fixes, s)
  }
  const again = () => { byHand.current = true; setDone(false); setFixes({}); setSkipped([]); setByYou([]); setSame([]); pos.set(0); setAt(0); run(0, {}, []) }

  const shown = Math.min(total, Math.floor(at))
  const imported = done ? total - skipped.length : shown - skipped.filter((s) => s < shown).length
  const pct = (at / total) * 100
  const visible = columns

  return (
    <Kit>
      <section
        aria-label={`Importing ${file}`}
        className="relative w-full max-w-[600px] overflow-hidden rounded-[20px] bg-surface shadow-1 [--flow:oklch(0.66_0.1_172)] [[data-theme=dark]_&]:[--flow:oklch(0.75_0.1_172)]"
      >
        <div className="px-5 pt-5 sm:px-7 sm:pt-6">
          <div className="flex items-center gap-2 text-[13px] text-ink-3">
            <FileSpreadsheet className="size-4 shrink-0" />
            <span className="min-w-0 truncate font-medium text-ink-2">{file}</span>
            <span className="shrink-0">· {fmt(total)} {noun[1]}</span>
          </div>

          <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
            <span className="text-[38px] leading-[44px] font-semibold tracking-[-0.03em]"><RollingNumber value={fmt(imported)} instant={running} /></span>
            <span className="nums text-[15px] text-ink-3">of {fmt(total)} imported</span>
          </p>

          {/* The bar: what’s in, where it stopped, and what hasn’t been touched. */}
          <div className="relative mt-3 h-2 rounded-full bg-sunken shadow-[inset_0_0_0_1px_var(--line)]" role="progressbar" aria-label="Imported" aria-valuemin={0} aria-valuemax={total} aria-valuenow={imported}>
            <div className="absolute inset-y-0 left-0 rounded-full bg-(--flow)" style={{ width: `${pct}%` }} />
            <AnimatePresence>
              {stop && (
                <motion.span
                  key={stop.at}
                  aria-hidden
                  className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bad shadow-[0_0_0_3px_var(--surface),0_0_0_7px_color-mix(in_oklab,var(--bad),transparent_82%)]"
                  style={{ left: `${pct}%` }}
                  initial={still ? false : { scale: 0 }}
                  animate={{ scale: 1, transition: { type: 'spring', visualDuration: 0.3, bounce: 0.3 } }}
                  exit={{ scale: 0, transition: { duration: 0.15 } }}
                />
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* The rows going past. It slows down and stops on the one that needs you. */}
        <AnimatePresence initial={false}>
        {!done && (
        <Fold key="rows">
        <div className="mt-5 border-y border-line bg-sunken/60">
          <div className="relative overflow-hidden" style={{ height: H * 3 }}>
            <div className="absolute inset-x-0" style={{ top: -(at % 1) * H }}>
              {[-1, 0, 1, 2].map((d) => {
                const i = Math.floor(at) + d
                if (i < 0 || i >= total) return <div key={d} style={{ height: H }} />
                const r = rowAt(i)
                const bad = stop?.at === i
                const later = stop ? i > stop.at : i > Math.floor(at)
                return (
                  <div key={d} className={cn('flex items-center gap-3 px-5 text-[13px] sm:px-7', later && 'opacity-45')} style={{ height: H }}>
                    <span className="nums w-10 shrink-0 text-right text-ink-3">{fmt(i + 1)}</span>
                    <span className="grid size-4 shrink-0 place-items-center">
                      {bad ? <AlertCircle className="size-4 text-bad" /> : !later && <Check className="size-3.5 text-(--flow)" strokeWidth={2.75} />}
                    </span>
                    {visible.map((c) => {
                      const cell = r[c.key]
                      const hot = bad && c.key === stop!.problem.column
                      return (
                        <span key={c.key} className={cn('min-w-0 flex-1 truncate', c.wide && c.key !== stop?.problem.column && 'max-sm:hidden', hot ? 'font-medium text-bad' : bad ? 'text-ink' : 'text-ink-2')}>
                          {hot ? <span className="nums -mx-1.5 rounded-md bg-bad-soft px-1.5 py-0.5 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--bad),transparent_70%)]">{cell}</span> : cell}
                        </span>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        </Fold>
        )}
        </AnimatePresence>

        <div aria-live="polite" className={cn(done && 'mt-5 shadow-[inset_0_1px_0_var(--line)]')}>
          <AnimatePresence initial={false}>
            {stop && !running ? (
              <Fold key={`stop-${stop.at}`}>
                <div className="px-5 pt-5 pb-5 sm:px-7 sm:pb-6">
                  <h3 className="text-[17px] font-semibold tracking-[-0.01em]">{noun[0][0].toUpperCase() + noun[0].slice(1)} {fmt(stop.at + 1)}: {stop.problem.title}</h3>
                  <p className="mt-1 text-pretty text-ink-2">{stop.problem.why} Everything before it is in, and nothing after it has been touched.</p>

                  <div className="mt-4 flex flex-wrap items-start gap-2">
                    <div className="w-full max-w-[300px]">
                      <label htmlFor={`${id}-fix`} className="mb-1.5 block text-[13px] font-medium">{columns.find((c) => c.key === stop.problem.column)?.label} for {rowAt(stop.at)[name]}</label>
                      <input
                        ref={field}
                        id={`${id}-fix`}
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); carryOn() } }}
                        aria-invalid={!!why || undefined}
                        aria-describedby={`${id}-why`}
                        autoComplete="off"
                        spellCheck={false}
                        className={cn('nums h-10 w-full rounded-[10px] bg-transparent px-3 text-[14px] outline-none transition-shadow duration-150 max-sm:text-[16px]', !why ? 'shadow-[inset_0_0_0_1.5px_var(--ok)]' : untouched ? 'shadow-[inset_0_0_0_1px_var(--line-2)] focus:shadow-[inset_0_0_0_1.5px_var(--ink-3)]' : 'shadow-[inset_0_0_0_1.5px_var(--bad)]')}
                      />
                      <p id={`${id}-why`} className={cn('mt-1.5 min-h-[18px] text-[12.5px] leading-[18px]', !why ? 'text-ok' : untouched ? 'text-ink-3' : 'text-bad')}>
                        <Swap id={why ?? 'ok'}>{why ?? 'That works'}</Swap>
                      </p>
                    </div>
                  </div>
                  {stop.problem.suggest.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] text-ink-3">Did you mean</span>
                      {stop.problem.suggest.map((s) => (
                        <button key={s} type="button" onClick={() => { setValue(s); field.current?.focus() }} aria-pressed={value.trim() === s} className={cn('press nums h-7 rounded-full px-2.5 text-[13px] font-medium transition-colors', value.trim() === s ? 'bg-ink text-surface' : 'bg-hover text-ink hover:bg-press')}>
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                  {stop.others.length > 0 && (
                    <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 text-[13.5px]">
                      <input type="checkbox" checked={also} onChange={(e) => setAlso(e.target.checked)} className="peer sr-only" />
                      <span aria-hidden className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded-[5px] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink', also ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]')}>
                        <Check className={cn('size-3 transition-opacity', also ? 'opacity-100' : 'opacity-0')} strokeWidth={3} />
                      </span>
                      <span className="text-ink-2">
                        Fix {stop.others.length === 1 ? `${noun[0]} ${fmt(stop.others[0] + 1)}` : `${stop.others.length} more ${noun[1]}`} the same way. {stop.others.length === 1 ? 'It has' : 'They have'} the same problem.
                      </span>
                    </label>
                  )}

                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <Button variant="solid" className="h-9 rounded-[10px] px-3.5 text-[13.5px]" aria-disabled={!!why || undefined} onClick={carryOn}>Fix and carry on</Button>
                    <Button className="h-9 rounded-[10px] px-3.5 text-[13.5px]" onClick={skip}>Skip {noun[0]} {fmt(stop.at + 1)}</Button>
                    <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="press flex h-9 items-center gap-1 rounded-[10px] px-2 text-[13px] max-sm:-ml-2 sm:ml-auto font-medium text-ink-3 hover:bg-hover hover:text-ink">
                      For your developer <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} />
                    </button>
                  </div>
                  <AnimatePresence initial={false}>
                    {open && (
                      <Fold key="dev" bleed>
                        <div className="pt-3">
                          <div className="flex items-start gap-2 rounded-xl bg-sunken p-3 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
                            <code className="min-w-0 flex-1 font-mono text-[12px] leading-[18px] break-all text-ink-2">{stop.problem.code} at row {stop.at + 1}, column "{stop.problem.column}", value "{stop.value}"</code>
                            <button type="button" aria-label="Copy" onClick={() => { void navigator.clipboard?.writeText(`${stop.problem.code} at row ${stop.at + 1}, column "${stop.problem.column}", value "${stop.value}" (${file})`); setCopied(true); setTimeout(() => setCopied(false), 1400) }} className="press hit -my-1 grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
                              <Swap id={copied ? 'y' : 'n'} align="center">{copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}</Swap>
                            </button>
                          </div>
                        </div>
                      </Fold>
                    )}
                  </AnimatePresence>
                </div>
              </Fold>
            ) : done ? (
              <Fold key="done">
                <div className="px-5 pt-5 pb-5 sm:px-7 sm:pb-6">
                  <h3 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.01em]">
                    <motion.span initial={still ? false : { scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3, ease }} className="grid size-5 place-items-center rounded-full bg-ok text-surface"><Check className="size-3" strokeWidth={3.25} /></motion.span>
                    All in
                  </h3>
                  <p className="mt-1 text-pretty text-ink-2">{summary(byYou, same, skipped, noun)}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button className="h-9 rounded-[10px] px-3.5 text-[13.5px]" onClick={again}><RotateCcw className="size-3.5" />Import it again</Button>
                  </div>
                </div>
              </Fold>
            ) : (
              <Fold key="run">
                <p className="px-5 pt-4 pb-5 text-[13px] text-ink-3 sm:px-7">Checking each row as it goes in. If one needs you, it stops there and keeps the rest.</p>
              </Fold>
            )}
          </AnimatePresence>
        </div>
        {region}
      </section>
    </Kit>
  )
}

function summary(byYou: number[], same: number[], skipped: number[], noun: [string, string]) {
  const list = (xs: number[]) => xs.map((x) => fmt(x + 1)).join(' and ')
  const parts = []
  if (byYou.length) parts.push(`You fixed ${noun[0]} ${list(byYou)}`)
  if (same.length) parts.push(`${noun[0]} ${list(same)} ${same.length === 1 ? 'was' : 'were'} fixed the same way`)
  if (skipped.length) parts.push(`${noun[0]} ${list(skipped)} ${skipped.length === 1 ? 'was' : 'were'} skipped, so you can add ${skipped.length === 1 ? 'it' : 'them'} by hand`)
  if (!parts.length) return 'Every row went in as it was.'
  return parts.map((p) => p[0].toUpperCase() + p.slice(1) + '.').join(' ')
}
