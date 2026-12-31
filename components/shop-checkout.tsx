'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronDown, Lock } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { money } from './lib/format'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Address = { email: string; name: string; street: string; unit: string; city: string; state: string; zip: string }
type Props = {
  shop: { name: string; from: string }
  lines: { label: string; cents: number }[]
  /** Cents, everything included. */
  total: number
  /** What's in the order, in a few words. */
  summary: string
  /** Where a ZIP is, so a city that doesn't match can be pointed out. */
  place: (zip: string) => { city: string; state: string } | null
  /** Filled in from a past order, if you have one. What they typed here wins. */
  initial?: Partial<Address>
  /** Where what they type is kept on this device. Card details never are. */
  storageKey?: string
  /** Resolve for paid, reject with a reason to show. Nothing they typed is cleared either way. */
  pay?: (card: { number: string; expiry: string; cvc: string }) => Promise<void>
}

const EMPTY: Address = { email: '', name: '', street: '', unit: '', city: '', state: '', zip: '' }
const TEST = '4242 4242 4242 4242'
const squash = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
const since = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? 'just now' : m === 1 ? 'a minute ago' : m < 60 ? `${m} minutes ago` : 'earlier' }
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/* Test mode: one card that works, one that's declined. Anything else is a gentle nudge to the one that works. */
const testPay = async (card: { number: string }) => {
  await wait(1100)
  const n = card.number.replace(/\s/g, '')
  if (n === '4000000000000002') throw new Error('The test bank declined it. Nothing was charged, and everything you typed is still here.')
  if (n !== '4242424242424242') throw new Error(`In test mode, use ${TEST}.`)
}

/**
 * Checkout in one calm column. Everything you type is kept on this device as you go, so a reload, a closed tab or
 * a declined card never sends you back to empty boxes; card details are the one thing it won't keep. Above the form
 * is the label that goes on the box, written as you type, so a wrong city shows up before the courier finds it.
 */
export function ShopCheckout({ shop, lines, total, summary, place, initial, storageKey = 'isle-checkout', pay = testPay }: Props) {
  const [v, setV] = useState<Address>({ ...EMPTY, ...initial })
  const [card, setCard] = useState({ number: '', expiry: '', cvc: '' })
  const [restored, setRestored] = useState<number | null>(null)
  const [kept, setKept] = useState(0)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [missing, setMissing] = useState<string[]>([])
  const [paid, setPaid] = useState<{ at: Date; track: string } | null>(null)
  const loaded = useRef(false)
  const refs = useRef(new Map<string, HTMLInputElement>())
  const done = useRef<HTMLHeadingElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()

  /* What was typed last time comes back before anything paints that could be typed over. */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const saved = JSON.parse(raw) as { v: Address; at: number }
        if (Object.values(saved.v).some(Boolean)) { setV({ ...EMPTY, ...initial, ...saved.v }); setRestored(saved.at) }
      }
    } catch { /* Private windows can refuse storage. It just won't be kept. */ }
    loaded.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey])
  useEffect(() => {
    if (!loaded.current || paid) return
    const t = setTimeout(() => {
      try { localStorage.setItem(storageKey, JSON.stringify({ v, at: Date.now() })); setKept((n) => n + 1) } catch { /* see above */ }
    }, 450)
    return () => clearTimeout(t)
  }, [v, storageKey, paid])
  useEffect(() => { if (paid) done.current?.focus({ preventScroll: true }) }, [paid])

  const set = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => { setV((x) => ({ ...x, [k]: k === 'zip' ? e.target.value.replace(/\D/g, '').slice(0, 5) : k === 'state' ? e.target.value.toUpperCase().slice(0, 2) : e.target.value })); setMissing((m) => m.filter((x) => x !== k)) }
  const where = v.zip.length === 5 ? place(v.zip) : null
  const cityOff = !!where && !!v.city.trim() && squash(v.city) !== squash(where.city)
  const stateOff = !!where && v.state.length === 2 && v.state !== where.state
  const fix = () => { setV((x) => ({ ...x, city: where!.city, state: where!.state })); say(`Changed to ${where!.city}, ${where!.state}`) }
  const startOver = () => { setV({ ...EMPTY }); setCard({ number: '', expiry: '', cvc: '' }); setRestored(null); try { localStorage.removeItem(storageKey) } catch { /* fine */ } ; refs.current.get('email')?.focus(); say('Cleared. Nothing is kept now') }

  const submit = async () => {
    if (busy || paid) return
    const need = (['email', 'name', 'street', 'city', 'state', 'zip'] as const).filter((k) => !v[k].trim() || (k === 'zip' && v.zip.length < 5) || (k === 'email' && !/^\S+@\S+\.\S+$/.test(v.email)))
    const cardNeed = ['number', 'expiry', 'cvc'].filter((k) => !card[k as keyof typeof card].trim())
    const all = [...need, ...cardNeed]
    setMissing(all)
    if (all.length) { refs.current.get(all[0])?.focus(); say(`${all.length === 1 ? 'One thing' : `${all.length} things`} still to fill in`); return }
    setBusy(true); setWhy('')
    try {
      await pay(card)
      setBusy(false)
      setPaid({ at: new Date(), track: `HP ${String(Math.abs([...v.email].reduce((n, c) => (n * 31 + c.charCodeAt(0)) | 0, 7)) % 1e8).padStart(8, '0').replace(/(\d{4})(\d{4})/, '$1 $2')}` })
      try { localStorage.removeItem(storageKey) } catch { /* fine */ }
      say(`Paid ${money(total)}. A receipt is on its way to ${v.email}`)
    } catch (e) {
      setBusy(false)
      const msg = e instanceof Error ? e.message : 'That didn’t go through. Nothing was charged.'
      setWhy(msg); say(msg)
      refs.current.get('number')?.focus()
    }
  }

  const field = (k: keyof Address, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, extra?: ReactNode) => (
    <div className="min-w-0">
      <label htmlFor={`${id}-${k}`} className="mb-1.5 block text-[13px] font-medium">{label}</label>
      <Input id={`${id}-${k}`} ref={(el) => { if (el) refs.current.set(k, el); else refs.current.delete(k) }} value={v[k]} onChange={set(k)} bad={missing.includes(k)} {...props} />
      {extra}
    </div>
  )

  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="w-full max-w-[460px] rounded-[24px] bg-surface shadow-1">
        <AnimatePresence initial={false}>
          {!paid && (
            <Fold key="form">
              <form noValidate onSubmit={(e) => { e.preventDefault(); void submit() }} className="px-5 pt-5 pb-6 sm:px-6">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 id={`${id}-title`} className="text-[17px] font-semibold tracking-[-0.01em]">Checkout</h3>
                  <Kept tick={kept} />
                </div>
                <AnimatePresence initial={false}>
                  {restored && (
                    <Fold key="restored" bleed>
                      <p className="pt-1 text-[13px] text-ink-2">Picked up where you left off, {since(restored)}. <button type="button" onClick={startOver} className="press hit rounded-md font-medium text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink">Start over</button></p>
                    </Fold>
                  )}
                </AnimatePresence>

                <div className="mt-4 rounded-2xl bg-sunken shadow-[inset_0_0_0_1px_var(--line)]">
                  <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="press flex h-12 w-full items-center gap-2 rounded-2xl px-4 text-left text-[13.5px] [--press-to:0.99] hover:bg-hover">
                    <span className="min-w-0 flex-1 truncate text-ink-2">{summary}</span>
                    <span className="nums font-medium">{money(total)}</span>
                    <ChevronDown className={cn('size-4 text-ink-3 transition-transform duration-200', open && 'rotate-180')} />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <Fold key="lines">
                        <dl className="nums space-y-1.5 px-4 pb-3.5 text-[13px]">
                          {lines.map((l) => <div key={l.label} className="flex justify-between gap-3"><dt className="text-ink-2">{l.label}</dt><dd>{l.cents ? money(l.cents) : 'Free'}</dd></div>)}
                        </dl>
                      </Fold>
                    )}
                  </AnimatePresence>
                </div>

                <div className="mt-5">
                  <Label v={v} shop={shop} cityOff={cityOff || stateOff} where={where} />
                </div>

                <fieldset className="mt-6">
                  <legend className="sr-only">Contact</legend>
                  {field('email', 'Email', { type: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false, placeholder: 'you@example.com' })}
                </fieldset>

                <fieldset className="mt-3.5 space-y-3.5">
                  <legend className="sr-only">Ship to</legend>
                  {field('name', 'Full name', { autoComplete: 'name' })}
                  {field('street', 'Street address', { autoComplete: 'address-line1' })}
                  {field('unit', 'Apartment, floor', { autoComplete: 'address-line2', placeholder: 'Optional' })}
                  <div className="grid grid-cols-[minmax(0,1fr)_64px_92px] gap-2.5">
                    {field('city', 'City', { autoComplete: 'address-level2', 'aria-describedby': cityOff || stateOff ? `${id}-place` : undefined })}
                    {field('state', 'State', { autoComplete: 'address-level1', maxLength: 2 })}
                    {field('zip', 'ZIP', { autoComplete: 'postal-code', inputMode: 'numeric', className: 'nums' })}
                  </div>
                  <AnimatePresence initial={false}>
                    {(cityOff || stateOff) && where && (
                      <Fold key="place" bleed>
                        <div id={`${id}-place`} className="flex items-center justify-between gap-3 rounded-xl bg-warn-soft px-3 py-2 text-[13px] text-pretty">
                          <span className="min-w-0 text-ink-2"><span className="nums">{v.zip}</span> is {where.city}, {where.state}.</span>
                          <button type="button" onClick={fix} className="press hit shrink-0 rounded-md font-medium text-ink underline decoration-ink/30 underline-offset-[3px] hover:decoration-ink">Use that</button>
                        </div>
                      </Fold>
                    )}
                  </AnimatePresence>
                </fieldset>

                <fieldset className="mt-6">
                  <legend className="mb-3 flex w-full items-center justify-between gap-3 text-[14px] font-semibold">
                    <span>Card</span>
                    <span className="flex items-center gap-1 text-[12.5px] font-normal text-ink-3"><Lock className="size-3" />Never kept on this device</span>
                  </legend>
                  <div className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-info-soft px-3 py-2.5 text-[13px]">
                    <span className="min-w-0 text-ink-2">Test mode. No real cards, no real money.</span>
                    <button type="button" onClick={() => { setCard({ number: TEST, expiry: '12 / 34', cvc: '123' }); setMissing((m) => m.filter((x) => !['number', 'expiry', 'cvc'].includes(x))); setWhy(''); say('Test card filled in') }} className="press hit shrink-0 rounded-md font-medium text-ink underline decoration-ink/30 underline-offset-[3px] hover:decoration-ink">Use test card</button>
                  </div>
                  <div className="space-y-3.5">
                    <div>
                      <label htmlFor={`${id}-number`} className="mb-1.5 block text-[13px] font-medium">Card number</label>
                      <Input
                        id={`${id}-number`}
                        ref={(el) => { if (el) refs.current.set('number', el) }}
                        value={card.number}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={TEST}
                        className="nums"
                        bad={missing.includes('number') || !!why}
                        aria-describedby={why ? `${id}-why` : undefined}
                        onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 16); setCard((c) => ({ ...c, number: d.replace(/(\d{4})(?=\d)/g, '$1 ') })); setWhy(''); setMissing((m) => m.filter((x) => x !== 'number')) }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor={`${id}-expiry`} className="mb-1.5 block text-[13px] font-medium">Expiry</label>
                        <Input id={`${id}-expiry`} ref={(el) => { if (el) refs.current.set('expiry', el) }} value={card.expiry} inputMode="numeric" autoComplete="off" placeholder="MM / YY" className="nums" bad={missing.includes('expiry')}
                          onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); setCard((c) => ({ ...c, expiry: d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d })); setMissing((m) => m.filter((x) => x !== 'expiry')) }} />
                      </div>
                      <div>
                        <label htmlFor={`${id}-cvc`} className="mb-1.5 block text-[13px] font-medium">Security code</label>
                        <Input id={`${id}-cvc`} ref={(el) => { if (el) refs.current.set('cvc', el) }} value={card.cvc} inputMode="numeric" autoComplete="off" placeholder="123" className="nums" bad={missing.includes('cvc')}
                          onChange={(e) => { setCard((c) => ({ ...c, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })); setMissing((m) => m.filter((x) => x !== 'cvc')) }} />
                      </div>
                    </div>
                  </div>
                  <AnimatePresence initial={false}>
                    {why && <Fold key="why"><p id={`${id}-why`} role="alert" className="pt-2.5 text-[13px] text-pretty text-bad">{why}</p></Fold>}
                  </AnimatePresence>
                </fieldset>

                <button type="submit" aria-disabled={busy || undefined} className="press mt-6 flex h-12 w-full items-center justify-center rounded-2xl bg-ink text-[14.5px] font-medium text-surface hover:bg-ink/88">
                  <Swap id={busy ? 'busy' : 'pay'} align="center"><span className="nums">{busy ? 'Paying' : `Pay ${money(total)}`}</span></Swap>
                </button>
                <AnimatePresence initial={false}>
                  {missing.length > 0 && <Fold key="missing"><p className="pt-2.5 text-center text-[13px] text-bad">{missing.length === 1 ? 'One thing' : `${missing.length} things`} still to fill in, marked in red</p></Fold>}
                </AnimatePresence>
              </form>
            </Fold>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {paid && (
            <Fold key="paid">
              <div className="px-5 pt-6 pb-6 sm:px-6">
                <Label v={v} shop={shop} paid={paid} />
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease, delay: 1.05 } }} className="mt-6 text-center">
                  <h3 ref={done} tabIndex={-1} className="text-[19px] font-semibold tracking-[-0.015em] outline-none">Paid {money(total)}</h3>
                  <p className="mt-1 text-[13.5px] text-ink-2">Receipt sent to <span className="break-all text-ink">{v.email}</span></p>
                  <p className="text-[13.5px] text-ink-3">{shop.name} packs it next</p>
                </motion.div>
              </div>
            </Fold>
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

function Input({ bad, className, ref, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { bad?: boolean; ref?: React.Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      aria-invalid={bad || undefined}
      {...props}
      className={cn(
        'h-11 w-full min-w-0 rounded-xl bg-transparent px-3.5 text-[14px] leading-5 outline-none transition-shadow duration-150 autofill:[transition:background-color_99999s,color_99999s,box-shadow_150ms] max-sm:text-[16px]',
        bad ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)] hover:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--line-2),var(--ink)_15%)] focus:shadow-[inset_0_0_0_2px_var(--live-line)]',
        className,
      )}
    />
  )
}

/* A soft tick each time what you typed is put away, so you can trust it's there. */
function Kept({ tick }: { tick: number }) {
  const still = useStill()
  return (
    <p className="flex items-center gap-1.5 text-[12.5px] text-ink-3" aria-live="off">
      <span className="relative grid size-3.5 place-items-center">
        {tick > 0 && !still && <motion.span key={tick} className="absolute inset-0 rounded-full bg-ok/25" initial={{ scale: 0.4, opacity: 1 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 0.6, ease }} />}
        <Check className="relative size-3.5 text-ok" strokeWidth={2.5} />
      </span>
      Kept on this device
    </p>
  )
}

/* ---------- The label that goes on the box. ---------- */

const PAPER = '[--paper:oklch(0.99_0.007_85)] [--paper-ink:oklch(0.24_0.012_60)] [--paper-2:oklch(0.5_0.012_60)] [--paper-3:oklch(0.62_0.012_60)] [--blank:oklch(0.24_0.02_60/0.07)] [--postmark:oklch(0.48_0.085_200)] [--mark:oklch(0.94_0.075_88)] [--mark-line:oklch(0.62_0.12_70)] dark:[--mark:oklch(0.85_0.08_85)] dark:[--mark-line:oklch(0.5_0.12_65)] dark:[--paper:oklch(0.91_0.01_85)] dark:[--paper-ink:oklch(0.2_0.012_60)] dark:[--paper-2:oklch(0.42_0.012_60)] dark:[--paper-3:oklch(0.52_0.012_60)] dark:[--blank:oklch(0.2_0.02_60/0.1)] dark:[--postmark:oklch(0.42_0.085_200)]'
const INK = `url("data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='2'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.75'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>")}")`

function Label({ v, shop, cityOff, where, paid }: { v: Address; shop: Props['shop']; cityOff?: boolean; where?: { city: string; state: string } | null; paid?: { at: Date; track: string } }) {
  const still = useStill()
  const line3 = [v.city.trim(), [v.state.trim(), v.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')
  const rows = [
    { key: 'name', text: v.name.trim(), w: '46%', big: true },
    { key: 'street', text: [v.street.trim(), v.unit.trim()].filter(Boolean).join(', '), w: '64%' },
    { key: 'city', text: line3, w: '52%', off: cityOff },
  ]
  return (
    <motion.div
      className={cn(PAPER, 'relative overflow-hidden rounded-[12px] bg-[var(--paper)] px-4 pt-3.5 pb-4 text-[var(--paper-ink)] shadow-[0_0_0_1px_oklch(0.3_0.02_60/0.07),0_1px_2px_oklch(0_0_0/0.06),0_6px_16px_-8px_oklch(0.3_0.03_60/0.18)]')}
      /* Paid: it's pressed down onto the box, as a sticker is. */
      initial={paid && !still ? { scale: 1.035, rotate: -1.2, y: -6, boxShadow: '0 0 0 1px oklch(0.3 0.02 60 / 0.07), 0 18px 36px -12px oklch(0.3 0.03 60 / 0.35)' } : false}
      animate={paid ? { scale: 1, rotate: 0, y: 0, boxShadow: '0 0 0 1px oklch(0.3 0.02 60 / 0.07), 0 6px 16px -8px oklch(0.3 0.03 60 / 0.18)' } : undefined}
      transition={{ type: 'spring', visualDuration: 0.42, bounce: 0.15, delay: 0.25 }}
      aria-label={paid ? `Label. Tracking number ${paid.track}` : 'The label for your parcel, as you type it'}
      role="img"
    >
      <div className="flex items-baseline justify-between gap-3 text-[11.5px] text-[var(--paper-2)]">
        <span className="min-w-0 truncate">From {shop.name}, {shop.from}</span>
      </div>
      <div className={cn('mt-3 space-y-1', paid && 'pr-24')}>
        {rows.map((r) => (
          <div key={r.key} className={cn('relative flex min-h-[22px] items-center', r.big && 'min-h-[26px]')}>
            {r.text ? (
              <span className={cn('min-w-0 truncate rounded-[4px] transition-colors duration-300', r.big ? 'text-[17px] font-semibold tracking-[-0.01em]' : 'text-[14.5px]', r.off && '-mx-1 bg-[var(--mark)] px-1 underline decoration-[var(--mark-line)] decoration-wavy decoration-1 underline-offset-[4px]')}>{r.text}</span>
            ) : (
              <span className="h-2.5 rounded-full bg-[var(--blank)]" style={{ width: r.w }} />
            )}
          </div>
        ))}
      </div>
      <div className="mt-3.5 flex items-end justify-between gap-3">
        <AnimatePresence initial={false} mode="popLayout">
          {paid ? (
            <motion.p key="track" className="nums text-[12.5px] text-[var(--paper-2)]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.7, duration: 0.3 } }}>Tracking {paid.track}</motion.p>
          ) : (
            <motion.p key="hint" className="text-[12px] text-[var(--paper-3)]" exit={{ opacity: 0 }}>{cityOff && where ? `This ZIP is in ${where.city}` : 'Written as you type'}</motion.p>
          )}
        </AnimatePresence>
        {/* Bars along the bottom, the way a courier's label has them; drawn soft, not as a real code. */}
        <span aria-hidden className="flex h-6 items-end gap-[2px] opacity-55">
          {[3, 1, 2, 1, 1, 3, 2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2].map((b, i) => <span key={i} className="h-full rounded-[1px] bg-[var(--paper-ink)]" style={{ width: b }} />)}
        </span>
      </div>
      {/* The corner, just lifting off its backing. */}
      {!paid && <span aria-hidden className="absolute right-0 bottom-0 size-4 rounded-tl-[6px] bg-[linear-gradient(135deg,oklch(0.86_0.01_85)_0_48%,oklch(0.3_0.02_60/0.06)_50%,transparent_51%)] shadow-[-1px_-1px_2px_oklch(0_0_0/0.08)]" />}
      {paid && <Postmark at={paid.at} shop={shop.name} still={still} />}
    </motion.div>
  )
}

/* Inked on, a little uneven, at an angle: the moment it's paid for. */
function Postmark({ at, shop, still }: { at: Date; shop: string; still: boolean }) {
  const date = at.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }).toUpperCase()
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 120 120"
      className="absolute top-7 right-5 size-[104px] text-[var(--postmark)]"
      style={{ maskImage: INK, WebkitMaskImage: INK }}
      initial={still ? { opacity: 0.85, rotate: -12 } : { opacity: 0, scale: 1.6, rotate: -4 }}
      animate={{ opacity: 0.85, scale: 1, rotate: -12 }}
      transition={still ? { duration: 0 } : { delay: 0.6, type: 'spring', visualDuration: 0.22, bounce: 0.25 }}
    >
      <defs><path id="pm-ring" d="M60 60 m-42 0 a42 42 0 1 1 84 0 a42 42 0 1 1 -84 0" /></defs>
      <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="60" cy="60" r="33" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fill="currentColor" fontSize="10.5" fontWeight="600" letterSpacing="2.2"><textPath href="#pm-ring" startOffset="2%">{`${shop.toUpperCase()} · PAID ·`}</textPath></text>
      <text x="60" y="58" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="700" letterSpacing="1.5">PAID</text>
      <text x="60" y="74" textAnchor="middle" fill="currentColor" fontSize="10" fontWeight="600" letterSpacing="1">{date}</text>
    </motion.svg>
  )
}
