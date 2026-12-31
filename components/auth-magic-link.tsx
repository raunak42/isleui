'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUpRight, Clock, Search } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Morph } from './ui/morph'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { meant, missing } from './lib/email'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  /** What they’re signing in to. */
  product: string
  /** Where the first link went. */
  email: string
  /** Who the email comes from and what it says, so they can search for it. */
  from: string
  subject: string
  /** How long a link works. */
  minutes?: number
  /** Their mail, if you can tell from the address. */
  inbox?: { label: string; href: string }
  /** Sends a link, to the same address or a corrected one. Return why it couldn’t, or nothing. */
  send: (email: string) => Promise<string | void>
  /** Set this when the link has been opened, on any device. The page carries on by itself. */
  signedIn?: { name: string }
  waitSeconds?: number
}
type Step = 'wait' | 'edit' | 'in'

const ago = (ms: number) => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m === 1 ? 'a minute ago' : `${m} minutes ago` }

/**
 * The screen people stare at while they find an email. It tells them exactly what to search for, opens their mail,
 * lets them fix a wrong address without starting over, and doesn’t rush the resend. When the link is opened,
 * here or on a phone, it notices by itself: the envelope opens and they’re in.
 */
export function AuthMagicLink({ product, email: first, from, subject, minutes = 15, inbox, send, signedIn, waitSeconds = 30 }: Props) {
  const [email, setEmail] = useState(first)
  const [draft, setDraft] = useState(first)
  const [step, setStep] = useState<Step>('wait')
  const [left, setLeft] = useState(waitSeconds)
  const [sentAt, setSentAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [note, setNote] = useState('')
  const [round, setRound] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  const change = useRef<HTMLButtonElement>(null)
  const hello = useRef<HTMLHeadingElement>(null)
  const back = useRef(false)
  const id = useId()
  const [say, region] = useAnnouncer()
  const better = meant(draft)
  const expired = now - sentAt > minutes * 60000

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t) }, [])
  useEffect(() => {
    if (!signedIn || step === 'in') return
    setStep('in')
    say(`Signed in as ${signedIn.name}`)
  }, [signedIn, step, say])
  useEffect(() => {
    if (step === 'edit') { field.current?.focus(); field.current?.select() }
    if (step === 'wait' && back.current) { back.current = false; change.current?.focus() }
    if (step === 'in') hello.current?.focus({ preventScroll: true })
  }, [step])

  const again = async (to: string) => {
    if (busy) return
    setBusy(true); setWhy('')
    const no = await send(to).catch(() => 'We couldn’t send it. Try again')
    setBusy(false)
    if (no) { setWhy(no); return false }
    setEmail(to); setSentAt(Date.now()); setNow(Date.now()); setLeft(waitSeconds); setRound((r) => r + 1)
    setNote(to === email ? 'Sent again. The old link still works too.' : '')
    say(`New link sent to ${to}`)
    return true
  }
  const fix = async () => {
    const wrong = missing(draft)
    if (wrong) { setWhy(wrong); field.current?.focus(); return }
    if (await again(draft.trim())) { back.current = true; setStep('wait') }
  }

  return (
    <Kit>
      <section aria-label={`Sign in to ${product}`} className="w-full max-w-[420px] overflow-hidden rounded-[20px] bg-surface shadow-1">
        <Pond round={round} open={step === 'in'} lifted={step === 'edit'} />
        <Morph id={step} block time={0.36}>
          {step === 'wait' ? (
            <div className="px-6 pt-1 pb-6 text-center">
              <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">Check your email</h3>
              <p className="mx-auto mt-1.5 max-w-[320px] text-ink-2 text-pretty">
                We sent a sign-in link to <span className="font-medium break-words text-ink">{email}</span>
                <button ref={change} type="button" onClick={() => { setDraft(email); setWhy(''); setStep('edit') }} className="hit press ml-1.5 rounded-md font-medium text-ink-2 underline decoration-line-2 underline-offset-[3px] hover:text-ink hover:decoration-ink-3">
                  Wrong address?
                </button>
              </p>
              <div className="mt-6 flex flex-col gap-2">
                {inbox && (
                  <a href={inbox.href} target="_blank" rel="noreferrer" className="press group inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink text-[14px] font-medium text-surface hover:bg-ink/88">
                    {inbox.label}<ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-px group-hover:-translate-y-px" /><span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
                <Button
                  variant={inbox ? 'ghost' : 'solid'}
                  aria-disabled={left > 0 || busy || undefined}
                  onClick={() => { if (left <= 0 && !busy) void again(email) }}
                  className={cn('nums h-10 rounded-xl text-[14px]', !inbox && 'h-11', (left > 0 || busy) && 'cursor-default', left > 0 && inbox && 'text-ink-3 hover:bg-transparent hover:text-ink-3', left > 0 && !inbox && 'opacity-60')}
                >
                  <Swap id={busy ? 'busy' : left > 0 ? 'wait' : 'go'} align="center">
                    {busy ? 'Sending' : left > 0 ? <span className="inline-flex">Send again in 0:<RollingNumber value={String(left).padStart(2, '0')} /></span> : 'Send it again'}
                  </Swap>
                </Button>
              </div>
              <div aria-live="polite">
                <AnimatePresence initial={false}>
                  {(why || note) && <Fold key={why || note}><p className={cn('pt-1 text-[13px]', why ? 'text-bad' : 'text-ink-2')}>{why || note}</p></Fold>}
                </AnimatePresence>
              </div>
              <ul className="mt-5 flex flex-col gap-2.5 rounded-xl bg-sunken p-3.5 text-left text-[13px] text-ink-2">
                <li className="flex gap-2.5">
                  <Search className="mt-0.5 size-3.5 shrink-0 text-ink-3" strokeWidth={2.25} />
                  <span className="min-w-0 text-pretty">Look for <span className="font-medium text-ink">{subject}</span> from <span className="break-words">{from}</span>. Not there? Try your spam folder.</span>
                </li>
                <li className="flex gap-2.5">
                  <span aria-hidden className="relative mt-[5px] grid size-3.5 shrink-0 place-items-center">
                    <motion.span className="absolute size-2 rounded-full bg-live" animate={{ scale: [1, 2.2], opacity: [0.7, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut', repeatDelay: 0.6 }} />
                    <span className="relative size-2 rounded-full bg-live-line" />
                  </span>
                  <span className="min-w-0 text-pretty">You can open it on your phone. This page carries on by itself.</span>
                </li>
                <li className="flex gap-2.5">
                  <Clock className="mt-0.5 size-3.5 shrink-0 text-ink-3" strokeWidth={2.25} />
                  <span className={cn('min-w-0', expired && 'text-bad')}>
                    <Swap id={expired ? 'old' : ago(now - sentAt)}>{expired ? 'That link has run out. Send a new one.' : `Sent ${ago(now - sentAt)}. It works for ${minutes} minutes.`}</Swap>
                  </span>
                </li>
              </ul>
            </div>
          ) : step === 'edit' ? (
            <form noValidate onSubmit={(e) => { e.preventDefault(); void fix() }} className="px-6 pt-1 pb-6">
              <h3 className="text-center text-[22px] leading-7 font-semibold tracking-[-0.02em]">Where should it go?</h3>
              <p className="mt-1.5 mb-5 text-center text-ink-2">We’ll send a fresh link there.</p>
              <label htmlFor={`${id}-email`} className="mb-1.5 block text-[13px] font-medium">Email</label>
              <input
                ref={field}
                id={`${id}-email`}
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                value={draft}
                readOnly={busy}
                aria-invalid={!!why || undefined}
                aria-describedby={`${id}-help`}
                onChange={(e) => { setDraft(e.target.value); setWhy('') }}
                className={cn('h-11 w-full rounded-xl bg-transparent px-3.5 text-[14px] outline-none transition-shadow duration-150 max-sm:text-[16px]', why ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)] focus:shadow-[inset_0_0_0_2px_var(--live-line)]')}
              />
              <div id={`${id}-help`} aria-live="polite">
                <AnimatePresence initial={false}>
                  {why ? <Fold key="why"><p className="pt-2 text-[13px] text-bad">{why}</p></Fold>
                    : better ? (
                      <Fold key="hint" bleed>
                        <div className="pt-1">
                          <button type="button" className="press -mx-1.5 flex min-h-7 max-w-[calc(100%+12px)] items-center rounded-lg px-1.5 text-left text-[13px] text-ink-2 hover:bg-hover" onClick={() => { setDraft(`${better.before}@${better.domain}`); field.current?.focus() }}>
                            <span className="min-w-0 break-words">Did you mean {better.before}@<b className="font-semibold text-ink">{better.domain}</b>?</span>
                          </button>
                        </div>
                      </Fold>
                    ) : null}
                </AnimatePresence>
              </div>
              <div className="mt-5 flex gap-2">
                <Button type="button" variant="ghost" className="h-11 flex-1 rounded-xl text-[14px]" onClick={() => { back.current = true; setWhy(''); setStep('wait') }}>Back</Button>
                <Button type="submit" variant="solid" aria-disabled={busy || undefined} className="h-11 flex-[2] rounded-xl text-[14px]">
                  <Swap id={busy ? 'busy' : 'go'} align="center">{busy ? 'Sending' : 'Send the link'}</Swap>
                </Button>
              </div>
            </form>
          ) : (
            <div className="px-6 pt-1 pb-8 text-center">
              <h3 ref={hello} tabIndex={-1} className="text-[22px] leading-7 font-semibold tracking-[-0.02em] break-words outline-none">
                You’re in{signedIn?.name ? `, ${signedIn.name.split(/\s+/)[0]}` : ''}
              </h3>
              <p className="mt-1.5 text-ink-2">Opening {product}</p>
            </div>
          )}
        </Morph>
        {region}
      </section>
    </Kit>
  )
}

/* Paper, in both themes. Warm, never pure white or gray. */
const paper = 'light-dark(oklch(0.995 0.004 85), oklch(0.93 0.008 85))'
const fold = 'light-dark(oklch(0.965 0.008 85), oklch(0.86 0.01 85))'
const inside = 'light-dark(oklch(0.9 0.014 85), oklch(0.7 0.014 85))'

/**
 * An envelope resting on still water. It bobs a little while it waits, and soft rings spread from under it.
 * A new link drops a new envelope in; the old one lifts away. When the link is opened, the flap swings up and the
 * letter rises out.
 */
function Pond({ round, open, lifted }: { round: number; open: boolean; lifted: boolean }) {
  const still = useStill()
  const rings = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const [splash, setSplash] = useState(0)

  /* The rings and the bob run on the compositor, and rest when the pond is off screen. */
  useEffect(() => {
    if (still || open) return
    const el = rings.current!, all = [...el.querySelectorAll<HTMLElement>('[data-ring]')]
    const runs = all.map((r, i) => r.animate([{ transform: 'scale(0.35)', opacity: 0 }, { opacity: 0.9, offset: 0.15 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 5400, delay: i * 1800, iterations: Infinity, easing: 'cubic-bezier(0.2, 0.6, 0.35, 1)' }))
    const bob = [...scene.current!.querySelectorAll<HTMLElement>('[data-bob]')].at(-1)!.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }], { duration: 4200, iterations: Infinity, easing: 'ease-in-out' })
    const shadow = scene.current!.querySelector<HTMLElement>('[data-shade]')!.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.88)', opacity: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 4200, iterations: Infinity, easing: 'ease-in-out' })
    const all2 = [...runs, bob, shadow]
    const seen = new IntersectionObserver(([e]) => all2.forEach((a) => (e.isIntersecting ? a.play() : a.pause())))
    seen.observe(el)
    return () => { seen.disconnect(); all2.forEach((a) => a.cancel()) }
  }, [still, open, round])

  return (
    <div ref={scene} aria-hidden className="relative h-[204px] overflow-hidden" style={{ background: 'linear-gradient(to bottom, light-dark(oklch(0.975 0.018 200), oklch(0.235 0.022 210)), var(--surface) 92%)' }}>
      {/* The water. */}
      <div className="absolute bottom-3 left-1/2 h-[74px] w-[340px] -translate-x-1/2 rounded-[50%]" style={{ background: 'radial-gradient(closest-side, light-dark(oklch(0.86 0.06 195), oklch(0.42 0.06 200)), light-dark(oklch(0.93 0.035 195 / 0.7), oklch(0.32 0.04 205 / 0.6)) 62%, transparent)' }} />
      <div ref={rings} className="absolute bottom-[26px] left-1/2 h-[46px] w-[200px] -translate-x-1/2">
        {[0, 1, 2].map((i) => (
          <span key={i} data-ring className="absolute inset-0 rounded-[50%] opacity-0" style={{ background: 'radial-gradient(closest-side, transparent 72%, light-dark(oklch(1 0 0 / 0.85), oklch(0.85 0.05 195 / 0.35)) 88%, transparent)' }} />
        ))}
        <AnimatePresence>
          {splash > 0 && (
            <motion.span
              key={splash}
              className="absolute inset-0 rounded-[50%]"
              style={{ background: 'radial-gradient(closest-side, transparent 66%, light-dark(oklch(1 0 0 / 0.95), oklch(0.88 0.06 195 / 0.5)) 86%, transparent)' }}
              initial={{ scale: 0.4, opacity: 1 }}
              animate={{ scale: 2, opacity: 0 }}
              transition={{ duration: 1.4, ease: [0.2, 0.6, 0.35, 1] }}
            />
          )}
        </AnimatePresence>
      </div>
      <span data-shade className="absolute bottom-[30px] left-1/2 h-4 w-[120px] -ml-[60px] rounded-[50%] bg-[radial-gradient(closest-side,light-dark(oklch(0.45_0.06_210/0.28),oklch(0.05_0.02_210/0.5)),transparent)]" />

      <AnimatePresence initial={false}>
        <Drop key={round} late={round > 0} open={open} lifted={lifted} onLand={() => setSplash((s) => s + 1)} />
      </AnimatePresence>
    </div>
  )
}

/** One envelope. A new one falls in a moment after the old one has lifted away, and lands with a ring. */
function Drop({ late, open, lifted, onLand }: { late: boolean; open: boolean; lifted: boolean; onLand: () => void }) {
  const still = useStill()
  const landed = useRef(!late)
  const wait = landed.current ? 0 : 0.25
  return (
    <motion.div
      className="absolute bottom-[44px] left-1/2 -ml-[74px]"
      initial={still ? { opacity: 0 } : { y: -150, rotate: -4, opacity: 0 }}
      animate={{ y: open ? 24 : lifted ? -10 : 0, rotate: 0, opacity: 1 }}
      exit={still ? { opacity: 0 } : { y: -170, rotate: 5, opacity: 0, transition: { duration: 0.45, ease: [0.5, 0, 0.75, 0] } }}
      transition={{ y: landed.current ? { type: 'spring', visualDuration: 0.5, bounce: 0 } : { type: 'spring', visualDuration: 0.6, bounce: 0.18, delay: wait }, rotate: { duration: 0.6, ease, delay: wait }, opacity: { duration: 0.2, delay: wait } }}
      onAnimationComplete={() => { if (!landed.current) { landed.current = true; onLand() } }}
    >
      <div data-bob>
        <Envelope open={open} onOpened={onLand} />
      </div>
    </motion.div>
  )
}

function Envelope({ open, onOpened }: { open: boolean; onOpened: () => void }) {
  const still = useStill()
  const t = (d: number, delay = 0) => (still ? { duration: 0 } : { duration: d, ease: [0.45, 0, 0.2, 1] as const, delay })
  return (
    <div className="relative h-[96px] w-[148px] [perspective:520px]">
      <div className="absolute inset-0 rounded-[10px]" style={{ background: inside, boxShadow: '0 1px 1px oklch(0.3 0.03 220 / 0.08), 0 14px 26px -12px oklch(0.25 0.05 220 / 0.45)' }} />
      {/* The letter. */}
      <motion.div
        className="absolute inset-x-3 top-2 z-10 flex h-[84px] flex-col items-center gap-1.5 rounded-md pt-3 shadow-[0_1px_2px_oklch(0_0_0/0.12)]"
        style={{ background: 'light-dark(oklch(1 0 0), oklch(0.97 0.004 85))' }}
        initial={false}
        animate={{ y: open ? -60 : 0 }}
        transition={t(0.6, 0.38)}
        onAnimationComplete={() => { if (open) onOpened() }}
      >
        <span className="grid size-6 place-items-center rounded-full bg-[oklch(0.94_0.045_158)] text-[oklch(0.45_0.11_156)]">
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <motion.path d="M5 12.5 10 17.5 19.5 7" initial={false} animate={{ pathLength: open ? 1 : 0 }} transition={t(0.3, 0.8)} />
          </svg>
        </span>
        <span className="h-1 w-14 rounded-full bg-[oklch(0.2_0_0/0.1)]" />
        <span className="h-1 w-9 rounded-full bg-[oklch(0.2_0_0/0.07)]" />
      </motion.div>
      {/* The pocket, with its two side folds a shade darker. */}
      <svg viewBox="0 0 148 96" className="absolute inset-0 z-20 size-full overflow-visible">
        <defs>
          <linearGradient id="hv-env-low" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: paper }} /><stop offset="1" style={{ stopColor: fold }} /></linearGradient>
        </defs>
        <path d="M0 10 L68 56 Q74 60 80 56 L148 10 V86 Q148 96 138 96 H10 Q0 96 0 86 Z" style={{ fill: fold }} />
        <path d="M0 86 L66 50 Q74 45 82 50 L148 86 Q148 96 138 96 H10 Q0 96 0 86 Z" fill="url(#hv-env-low)" />
      </svg>
      {/* The flap. It swings up and over, and goes behind the letter once it’s past upright. */}
      <motion.div
        className="absolute inset-x-0 top-0 h-[66%] origin-top"
        initial={false}
        animate={open ? { rotateX: 180, zIndex: [30, 30, 5] } : { rotateX: 0, zIndex: 30 }}
        transition={{ rotateX: t(0.42), zIndex: still ? { duration: 0 } : { duration: 0.42, times: [0, 0.5, 0.5] } }}
      >
        <svg viewBox="0 0 148 64" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" style={{ filter: 'drop-shadow(0 2px 2px oklch(0.3 0.03 60 / 0.16))' }}>
          <defs><linearGradient id="hv-env-flap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: paper }} /><stop offset="1" style={{ stopColor: fold }} /></linearGradient></defs>
          <path d="M0 9 Q0 0 9 0 H139 Q148 0 148 9 L82 58 Q74 64 66 58 Z" fill="url(#hv-env-flap)" />
        </svg>
        {/* The seal: coral, because it’s waiting on you. */}
        <motion.span className="absolute bottom-[-5px] left-1/2 -ml-[7px] size-3.5 rounded-full bg-live shadow-[inset_0_-1px_0_oklch(0_0_0/0.12),0_1px_2px_oklch(0.4_0.1_30/0.35)]" initial={false} animate={{ opacity: open ? 0 : 1 }} transition={{ duration: 0.12 }} />
      </motion.div>
    </div>
  )
}
