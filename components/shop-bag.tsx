'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Minus, Plus } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, useVelocity } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp, money, plural } from './lib/format'
import { useStill } from './lib/still'

export type BagItem = { id: string; name: string; detail: string; /** Cents. */ price: number; qty: number; image: ReactNode; /** Most you can have, if stock is short. */ max?: number }
/** Small things that could be added to reach free shipping. */
export type Extra = Omit<BagItem, 'qty' | 'max'>
type Props = {
  items: BagItem[]
  extras?: Extra[]
  /** Cents. Shipping is free from here. */
  freeOver: number
  shipping: { label: string; price: number }
  zip: string
  /** Where a ZIP is and the sales tax there, or nothing if you don't ship to it. */
  taxFor: (zip: string) => { place: string; rate: number } | null
  onCheckout?: (total: number) => void
}
type Row = BagItem & { gone?: boolean }

const pct = (rate: number) => `${+(rate * 100).toFixed(3)}%`

/**
 * A bag that shows the real total, shipping and tax for your ZIP included, before checkout rather than at the last
 * step. Free shipping is a strip of parcel tape sealing the box: the loose end lifts as it's pulled along and presses
 * flat when it reaches the far side. If one small thing would get you there, it says so, and says honestly whether
 * that costs more or less than the shipping would.
 */
export function ShopBag({ items: start, extras = [], freeOver, shipping, zip: firstZip, taxFor, onCheckout }: Props) {
  const [rows, setRows] = useState<Row[]>(start)
  const [zip, setZip] = useState(firstZip)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(firstZip)
  const [zipWhy, setZipWhy] = useState('')
  const zipField = useRef<HTMLInputElement>(null)
  const zipButton = useRef<HTMLButtonElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()

  const live = rows.filter((r) => !r.gone)
  const count = live.reduce((n, r) => n + r.qty, 0)
  const subtotal = live.reduce((n, r) => n + r.price * r.qty, 0)
  const free = subtotal >= freeOver
  const ship = !live.length || free ? 0 : shipping.price
  const where = taxFor(zip)
  const tax = Math.round(subtotal * (where?.rate ?? 0))
  const total = subtotal + ship + tax
  const gap = Math.max(0, freeOver - subtotal)
  /* The cheapest one thing that gets there, and only if it's a small step. */
  const nudge = live.length && gap > 0 ? extras.filter((e) => !rows.some((r) => r.id === e.id && !r.gone) && e.price >= gap).sort((a, b) => a.price - b.price)[0] : undefined

  /* Gone rows stay as an undo line for a little while, then fold away. */
  const goneIds = rows.filter((r) => r.gone).map((r) => r.id).join()
  useEffect(() => {
    if (!goneIds) return
    const t = setTimeout(() => setRows((all) => all.filter((r) => !r.gone)), 7000)
    return () => clearTimeout(t)
  }, [goneIds])

  const wasFree = useRef(free)
  useEffect(() => {
    if (free !== wasFree.current && live.length) say(free ? 'Shipping is free now' : `Shipping is ${money(shipping.price)} again`)
    wasFree.current = free
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [free])

  const setQty = (rid: string, qty: number) => {
    const r = rows.find((x) => x.id === rid)!
    if (qty < 1) return remove(rid)
    const q = Math.min(qty, r.max ?? 99)
    setRows((all) => all.map((x) => (x.id === rid ? { ...x, qty: q } : x)))
    const next = subtotal + r.price * (q - r.qty)
    say(`${r.name}, ${q}. Total ${money(next + (next >= freeOver ? 0 : shipping.price) + Math.round(next * (where?.rate ?? 0)))}`)
  }
  const remove = (rid: string) => {
    /* Only one undo at a time: an older gone row leaves when a new one arrives. */
    setRows((all) => all.filter((x) => !x.gone || x.id === rid).map((x) => (x.id === rid ? { ...x, gone: true } : x)))
    say(`Removed ${rows.find((x) => x.id === rid)!.name}. Undo is next to where it was`)
  }
  const undo = (rid: string) => {
    setRows((all) => all.map((x) => (x.id === rid ? { ...x, gone: false } : x)))
    say(`${rows.find((x) => x.id === rid)!.name} is back`)
  }
  const addExtra = (e: Extra) => {
    setRows((all) => [...all.filter((x) => x.id !== e.id), { ...e, qty: 1 }])
    say(`Added ${e.name}`)
  }
  const saveZip = () => {
    const z = draft.trim()
    if (!/^\d{5}$/.test(z)) { setZipWhy('Five digits, like 28801'); zipField.current?.focus(); return }
    const found = taxFor(z)
    if (!found) { setZipWhy('We don’t ship there yet'); zipField.current?.focus(); return }
    setZip(z); setZipWhy(''); setEditing(false)
    say(`Shipping to ${z}, ${found.place}. Tax ${pct(found.rate)}`)
  }
  useEffect(() => { if (editing) { zipField.current?.focus(); zipField.current?.select() } }, [editing])
  const wasEditing = useRef(false)
  useEffect(() => { if (wasEditing.current && !editing) zipButton.current?.focus(); wasEditing.current = editing }, [editing])

  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="w-full max-w-[440px] rounded-[24px] bg-surface shadow-1">
        <header className="flex items-baseline justify-between gap-3 px-5 pt-5 sm:px-6">
          <h3 id={`${id}-title`} className="text-[17px] font-semibold tracking-[-0.01em]">Your bag</h3>
          <p className="nums text-[13px] text-ink-3"><Swap id={String(count)} align="end">{plural(count, 'item')}</Swap></p>
        </header>

        <div className="px-3 pt-4 sm:px-4">
          <Seal progress={live.length ? subtotal / freeOver : 0} gap={gap} free={free && !!live.length} empty={!live.length} freeOver={freeOver} />
        </div>

        <ul className="mt-2 px-5 sm:px-6" aria-label="In your bag">
          <AnimatePresence initial={false}>
            {rows.map((r) => (
              <motion.li key={r.id} className="relative" exit={{ opacity: 0 }}>
                <AnimatePresence initial={false}>
                  {r.gone ? (
                    <Fold key="gone" bleed>
                      <div className="flex h-12 items-center justify-between gap-3 border-t border-line text-[13px] first:border-t-0">
                        <span className="min-w-0 truncate text-ink-3">Removed {r.name}</span>
                        <button type="button" onClick={() => undo(r.id)} className="press hit shrink-0 rounded-md px-1 font-medium text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink">Undo</button>
                      </div>
                    </Fold>
                  ) : (
                    <Fold key="here" bleed>
                      <Line row={r} onQty={(q) => setQty(r.id, q)} onRemove={() => remove(r.id)} />
                    </Fold>
                  )}
                </AnimatePresence>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>

        <AnimatePresence initial={false}>
          {!live.length && (
            <Fold key="empty">
              <p className="px-6 pt-2 pb-6 text-center text-[13.5px] text-ink-2">Nothing in your bag. What you add shows up here with its real total.</p>
            </Fold>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {nudge && (
            <Fold key="nudge" bleed>
              <div className="px-3 pt-1 sm:px-4">
                <div className="flex items-center gap-3 rounded-2xl bg-sunken p-2.5 pr-3 shadow-[inset_0_0_0_1px_var(--line)]">
                  <span className="size-11 shrink-0 overflow-hidden rounded-[10px]">{nudge.image}</span>
                  <div className="min-w-0 flex-1 text-[13px] leading-[18px]">
                    <Swap id={nudge.id}>
                      <p className="font-medium text-pretty text-ink">{nudge.name} makes shipping free</p>
                    </Swap>
                    <p className="nums text-ink-3">
                      <Swap id={`${nudge.id}-${nudge.price - shipping.price}`}>
                        {money(nudge.price, { cents: nudge.price % 100 !== 0 })} · {nudge.price > shipping.price ? `${money(nudge.price - shipping.price)} more than shipping` : nudge.price < shipping.price ? `${money(shipping.price - nudge.price)} less than shipping` : 'same as shipping'}
                      </Swap>
                    </p>
                  </div>
                  <button type="button" onClick={() => addExtra(nudge)} aria-label={`Add ${nudge.name}`} className="press h-8 shrink-0 rounded-lg bg-raised px-3 text-[13px] font-medium shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]">Add</button>
                </div>
              </div>
            </Fold>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {live.length > 0 && (
            <Fold key="sums">
              <div className="px-5 pt-2 pb-5 sm:px-6 sm:pb-6">
                <dl className="nums space-y-2 border-t border-line pt-4 text-[13.5px]">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-ink-2">Subtotal</dt>
                    <dd><RollingNumber value={money(subtotal)} /></dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="min-w-0 text-ink-2">Shipping <span className="text-ink-3">· {shipping.label}</span></dt>
                    <dd className="relative flex items-baseline gap-1.5">
                      <span className={cn('text-ink-3 line-through decoration-ink-3/70 transition-opacity duration-300', free ? 'opacity-100' : 'w-0 opacity-0')} aria-hidden={!free}>{free && money(shipping.price)}</span>
                      <Swap id={free ? 'free' : 'paid'} align="end"><span className={free ? 'font-medium text-ok' : ''}>{free ? 'Free' : money(shipping.price)}</span></Swap>
                    </dd>
                  </div>
                  <div className="flex min-h-7 items-center justify-between gap-3">
                    <dt className="flex min-w-0 items-center gap-1 text-ink-2">
                      <span className="shrink-0">Tax</span>
                      {editing ? (
                        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); saveZip() }}>
                          <label htmlFor={`${id}-zip`} className="sr-only">ZIP code</label>
                          <input
                            ref={zipField}
                            id={`${id}-zip`}
                            inputMode="numeric"
                            autoComplete="postal-code"
                            maxLength={5}
                            value={draft}
                            aria-invalid={!!zipWhy || undefined}
                            aria-describedby={`${id}-zipwhy`}
                            onChange={(e) => { setDraft(e.target.value.replace(/\D/g, '')); setZipWhy('') }}
                            onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setDraft(zip); setZipWhy(''); setEditing(false) } }}
                            className={cn('nums h-7 w-[68px] rounded-lg bg-transparent px-2 text-[13.5px] text-ink outline-none max-sm:text-[16px]', zipWhy ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)] focus:shadow-[inset_0_0_0_2px_var(--live-line)]')}
                          />
                          <button type="submit" className="press hit h-7 rounded-lg px-2 text-[13px] font-medium text-ink hover:bg-hover">Save</button>
                        </form>
                      ) : (
                        <button
                          ref={zipButton}
                          type="button"
                          onClick={() => { setDraft(zip); setEditing(true) }}
                          className="press -my-1 min-w-0 truncate rounded-md px-1 py-1 text-left text-ink-3 underline decoration-line-2 underline-offset-[3px] hover:text-ink-2 hover:decoration-ink-3"
                        >
                          <span className="sr-only">Change ZIP, now </span>{where ? `${where.place} ${zip}, ${pct(where.rate)}` : zip}
                        </button>
                      )}
                    </dt>
                    <dd><RollingNumber value={money(tax)} /></dd>
                  </div>
                  <AnimatePresence initial={false}>
                    {zipWhy && <Fold key="why"><p id={`${id}-zipwhy`} className="pb-1 text-[13px] text-bad">{zipWhy}</p></Fold>}
                  </AnimatePresence>
                </dl>

                <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-[13.5px] font-medium">Total</p>
                    <p className="text-[12.5px] text-ink-3">Nothing is added at checkout</p>
                  </div>
                  <p className="text-[30px] leading-none font-semibold tracking-[-0.025em]"><RollingNumber value={money(total)} /></p>
                </div>

                <button type="button" onClick={() => onCheckout?.(total)} className="press mt-5 flex h-12 w-full items-center justify-center rounded-2xl bg-ink text-[14.5px] font-medium text-surface hover:bg-ink/88">
                  Check out
                </button>
              </div>
            </Fold>
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

function Line({ row, onQty, onRemove }: { row: Row; onQty: (q: number) => void; onRemove: () => void }) {
  const atMax = row.qty >= (row.max ?? 99)
  return (
    <div className="flex gap-3.5 border-t border-line py-4 [li:first-child_&]:border-t-0">
      <span className="size-16 shrink-0 overflow-hidden rounded-xl">{row.image}</span>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 truncate text-[14px] font-medium">{row.name}</p>
          <p className="nums shrink-0 text-[14px]"><RollingNumber value={money(row.price * row.qty)} /></p>
        </div>
        <p className="truncate text-[13px] text-ink-3">{row.detail}{row.qty > 1 && <span className="nums"> · {money(row.price)} each</span>}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <div className="flex items-center rounded-full bg-sunken shadow-[inset_0_0_0_1px_var(--line)]" role="group" aria-label={`How many ${row.name}`}>
            <button type="button" onClick={() => onQty(row.qty - 1)} aria-label={row.qty === 1 ? `Remove ${row.name}` : `One fewer ${row.name}`} className="press grid size-7 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink">
              <Minus className="size-3.5" strokeWidth={2.25} />
            </button>
            <span className="w-6 text-center text-[13px] font-medium"><RollingNumber value={String(row.qty)} /></span>
            <button type="button" onClick={() => onQty(row.qty + 1)} disabled={atMax} aria-label={`One more ${row.name}`} className="press grid size-7 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink disabled:hover:bg-transparent">
              <Plus className="size-3.5" strokeWidth={2.25} />
            </button>
          </div>
          {atMax && row.max ? <span className="mr-auto text-[12.5px] text-ink-3">Only {row.max} left</span> : null}
          <button type="button" onClick={onRemove} className="press hit -mr-1 rounded-md px-1 text-[12.5px] text-ink-3 hover:text-ink">Remove<span className="sr-only"> {row.name}</span></button>
        </div>
      </div>
    </div>
  )
}

/* ---------- The parcel: two flaps meet along a seam, and tape seals it as you get closer to free shipping. ---------- */

const FIBER = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .18  .16 0 0 0 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")}")`
/* Cut ends: little teeth on the left where it was torn from the roll. */
const TEETH = 'conic-gradient(from 45deg at 0 50%, #0000 90deg, #000 0) 0 0 / 2.5px 3.5px repeat-y, linear-gradient(#000 0 0) 2.5px 0 / calc(100% - 2.5px) 100% no-repeat'
const FLAP = 22

function Seal({ progress, gap, free, empty, freeOver }: { progress: number; gap: number; free: boolean; empty: boolean; freeOver: number }) {
  const still = useStill()
  /* Each time it becomes free, a hand smooths the tape down: a glint runs along it and the box gives a little. */
  const [smooths, setSmooths] = useState(0)
  const wasFree = useRef(free)
  useEffect(() => {
    if (free && !wasFree.current && !still) { const t = setTimeout(() => setSmooths((n) => n + 1), 520); wasFree.current = free; return () => clearTimeout(t) }
    wasFree.current = free
  }, [free, still])
  const p = useMotionValue(clamp(progress, 0, 1))
  const speed = useVelocity(p)
  useEffect(() => {
    const to = clamp(progress, 0, 1)
    if (still) { p.set(to); return }
    const run = animate(p, to, { type: 'spring', visualDuration: 0.7, bounce: 0 })
    return () => run.stop()
  }, [progress, still, p])

  /* The tape body stops a flap's width short of the end; the flap is the loose end, lifted off the paper. */

  const at = useTransform(p, (v) => `${v * 100}%`)
  /* It lifts more while it's being pulled, and lies down flat once it reaches the far side. */
  const lift = useTransform([p, speed] as const, ([v, s]: number[]) => (v >= 0.999 ? 0 : 26 + Math.min(26, Math.abs(s) * 40)) * clamp(v * 12, 0, 1))
  const flap = useTransform(lift, (d) => `perspective(90px) rotateY(${-d}deg)`)
  const cast = useTransform(lift, (d) => d / 52)
  /* Once it's pressed flat, the body runs right to the end and the loose end is no longer a separate piece. */
  const loose = useTransform(lift, (d) => clamp(d / 8, 0, 1))
  const body = useTransform([p, loose] as const, ([v, k]: number[]) => `inset(0 calc(${(1 - v) * 100}% + ${(FLAP - 2) * k}px) 0 0)`)
  const show = useTransform(p, (v) => (v <= 0.001 ? 0 : 1))

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 px-2 text-[14px]" aria-live="off">
        <p className="min-w-0 font-medium tracking-[-0.005em]">
          <Swap id={empty ? 'empty' : free ? 'free' : 'gap'}>
            {empty ? <span>Shipping is free over {money(freeOver, { cents: freeOver % 100 !== 0 })}</span> : free ? <span className="inline-flex items-baseline gap-1.5"><Check className="size-4 translate-y-[3px] self-start text-ok" strokeWidth={2.5} />Shipping is on us</span> : <span>Add <RollingNumber value={money(gap)} /> for free shipping</span>}
          </Swap>
        </p>
        <p className={cn('nums shrink-0 text-[12.5px] text-ink-3 transition-opacity duration-200', empty && 'opacity-0')} aria-hidden={empty}>over {money(freeOver, { cents: freeOver % 100 !== 0 })}</p>
      </div>
      <motion.div
        key={smooths}
        initial={smooths ? { scaleY: 0.96, scaleX: 0.995 } : false}
        animate={{ scaleY: 1, scaleX: 1 }}
        transition={{ type: 'spring', visualDuration: 0.35, bounce: 0.3 }}
        role="meter"
        aria-label="Towards free shipping"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamp(progress, 0, 1) * 100)}
        aria-valuetext={free ? 'Shipping is free' : `${money(gap)} to go`}
        className={cn(
          '[--kraft:oklch(0.955_0.018_75)] [--kraft-2:oklch(0.925_0.022_72)] [--seam:oklch(0.55_0.03_65/0.22)] [--tape:oklch(0.86_0.075_188/0.62)] [--tape-ink:oklch(0.42_0.06_195/0.5)] [--tape-under:oklch(0.74_0.06_190/0.85)]',
          'dark:[--kraft:oklch(0.33_0.018_70)] dark:[--kraft-2:oklch(0.3_0.02_68)] dark:[--seam:oklch(0.1_0.02_60/0.5)] dark:[--tape:oklch(0.72_0.07_188/0.5)] dark:[--tape-ink:oklch(0.92_0.04_190/0.38)] dark:[--tape-under:oklch(0.55_0.05_190/0.9)]',
          'relative mt-2.5 h-[58px] overflow-hidden rounded-2xl shadow-[inset_0_0_0_1px_oklch(0.4_0.03_60/0.08),inset_0_1px_0_oklch(1_0_0/0.35)]',
        )}
        style={{ background: `${FIBER}, linear-gradient(to bottom, var(--kraft) 0 50%, var(--kraft-2) 50% 100%)` }}
      >
        {/* Where the two flaps meet: a dark crease with a lit edge under it. */}
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px -translate-y-px bg-[var(--seam)]" />
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-[oklch(1_0_0/0.4)] dark:bg-[oklch(1_0_0/0.06)]" />

        <motion.div aria-hidden className="absolute inset-y-0 right-3 left-3" style={{ opacity: show }}>
          {/* The tape laid down so far. */}
          <motion.div className="absolute inset-x-0 top-1/2 h-[26px] -translate-y-1/2" style={{ clipPath: body }}>
            <div className="absolute inset-0 shadow-[0_1px_1px_oklch(0.3_0.03_60/0.1)]" style={{ background: 'linear-gradient(to bottom, oklch(1 0 0 / 0.28), transparent 40%, oklch(0 0 0 / 0.04)), var(--tape)', WebkitMask: TEETH, mask: TEETH }}>
              <Print />
              {smooths > 0 && (
                <motion.span
                  key={smooths}
                  className="absolute inset-y-0 w-[90px] -skew-x-12 bg-[linear-gradient(to_right,transparent,oklch(1_0_0/0.7),transparent)] dark:bg-[linear-gradient(to_right,transparent,oklch(1_0_0/0.3),transparent)]"
                  initial={{ left: '-20%' }}
                  animate={{ left: '110%' }}
                  transition={{ duration: 0.75, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
            </div>
          </motion.div>
          {/* The loose end. */}
          <motion.div className="absolute inset-y-0 left-0 w-full" style={{ x: at }}>
            <motion.span className="absolute top-1/2 h-[24px] -translate-y-1/2 rounded-[2px] bg-[oklch(0.3_0.04_60/0.35)] blur-[3px] dark:bg-black/60" style={{ width: FLAP, left: -FLAP + 7, opacity: cast }} />
            <motion.span
              className="absolute top-1/2 h-[26px] origin-left -translate-y-1/2 overflow-hidden"
              style={{ width: FLAP, left: -FLAP, transform: flap, opacity: loose, background: 'linear-gradient(to bottom, oklch(1 0 0 / 0.28), transparent 40%, oklch(0 0 0 / 0.04)), var(--tape)' }}
            >
              {/* The sticky side, showing as it curls up. Gone once it's pressed flat. */}
              <motion.span className="absolute inset-0" style={{ opacity: cast, background: 'linear-gradient(to right, transparent, var(--tape-under))' }} />
            </motion.span>
          </motion.div>
        </motion.div>
        {/* Where the tape has to reach. */}
        <span aria-hidden className={cn('absolute top-1/2 right-3 h-[34px] w-px -translate-y-1/2 bg-[var(--seam)] transition-opacity duration-500', free && 'opacity-0')} />
      </motion.div>
    </div>
  )
}

/* The tape's printing, faint, the way a small shop's tape has its name on it. */
function Print() {
  return (
    <span className="absolute inset-0 flex items-center gap-6 overflow-hidden pl-4 text-[9.5px] font-medium tracking-[0.06em] whitespace-nowrap text-[var(--tape-ink)] select-none">
      {Array.from({ length: 12 }, (_, i) => <span key={i}>ships free</span>)}
    </span>
  )
}
