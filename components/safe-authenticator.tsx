'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronDown, Copy, ShieldCheck } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease, enter, exit, fold } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  service: string
  account: string
  /** The shared secret, in base32. It’s drawn as the square and shown in groups of four for typing. */
  secret: string
  /** Return why the code is wrong, or nothing if it’s right. */
  verify: (code: string) => Promise<string | undefined>
  /** What to do next once it’s on, such as saving recovery codes. */
  next?: { label: string; onClick: () => void }
}
type State = 'typing' | 'checking' | 'wrong' | 'on'

const N = 33
/* A square that looks and reads like the real thing. Swap in your QR encoder's modules if you have one: it takes any N×N grid. */
function modules(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const rand = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000 }
  const g: boolean[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => rand() > 0.5))
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
      const rr = r0 + r, cc = c0 + c
      if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3))
      g[rr][cc] = ring !== 2 && ring !== 4
    }
  }
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0)
  for (let i = 8; i < N - 7; i++) { g[6][i] = i % 2 === 0; g[i][6] = i % 2 === 0 }
  /* The small alignment square near the bottom right. */
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) g[N - 7 + r][N - 7 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1
  return g
}

/**
 * Turning on two-step codes without the usual wall of instructions: one square to scan, six boxes for the code
 * it gives back, and the key in groups of four for anyone who can’t scan. A wrong code says the likely reason,
 * that codes change every 30 seconds, instead of just “invalid”. When it’s right, a wave of color runs out
 * from the middle of the square, so the moment it turns on is something you see, not a toast you miss.
 */
export function SafeAuthenticator({ service, account, secret, verify, next }: Props) {
  const [code, setCode] = useState('')
  const [state, setState] = useState<State>('typing')
  const [why, setWhy] = useState('')
  const [manual, setManual] = useState(false)
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const tried = useRef(0)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()
  const on = state === 'on'
  const groups = secret.replace(/\s/g, '').match(/.{1,4}/g) ?? []

  const check = async (full: string) => {
    const me = ++tried.current
    setState('checking')
    const wrong = await verify(full).catch(() => 'We couldn’t check it. Try again')
    if (me !== tried.current) return
    if (!wrong) { setState('on'); say('Two-step sign-in is on'); field.current?.blur(); return }
    setWhy(wrong); setState('wrong'); say(wrong)
    field.current?.focus(); field.current?.select()
  }
  const change = (raw: string) => {
    const nextCode = raw.replace(/\D/g, '').slice(0, 6)
    setCode(nextCode)
    tried.current++
    setState('typing')
    if (nextCode.length === 6 && nextCode !== code) void check(nextCode)
  }
  const copy = async () => {
    await navigator.clipboard?.writeText(groups.join('')).catch(() => {})
    setCopied(true); say('Key copied')
    setTimeout(() => setCopied(false), 1600)
  }

  const title = on ? 'Two-step sign-in is on' : 'Add a code from your phone'
  const line = on
    ? `When you sign in to ${service} on a new device, we’ll ask for a code from your app after your password.`
    : 'Scan the square with any authenticator app. It shows a new six-digit code every 30 seconds.'

  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="grid w-full max-w-[920px] grid-cols-1 gap-2 rounded-[28px] bg-surface p-2.5 shadow-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-3">
        <div className="order-2 flex min-w-0 flex-col px-4 pt-3 pb-4 sm:px-6 md:order-1 md:py-8 md:pr-4 md:pl-7">
          <p className="text-[13px] text-ink-2">Two-step sign-in<span className="text-ink-3"> · {account}</span></p>
          <h2 id={`${id}-title`} className="mt-1.5 text-[clamp(26px,3.3vw,34px)] leading-[1.08] font-semibold tracking-[-0.026em] text-balance"><Swap id={title}>{title}</Swap></h2>
          <p className="mt-3 min-h-[66px] max-w-[40ch] text-[14.5px] leading-[22px] text-pretty text-ink-2"><Swap id={line}>{line}</Swap></p>

          <div className="mt-6 grid md:mt-auto">
            <AnimatePresence initial={false} mode="popLayout">
              {on ? (
                <motion.div key="on" className="flex flex-col items-start gap-3 [grid-area:1/1]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { ...enter, delay: 0.5 } }} exit={{ opacity: 0, transition: exit }}>
                  {next && <Button variant="solid" onClick={next.onClick} className="h-11 rounded-xl px-5 text-[14px]">{next.label}</Button>}
                  <p className="text-[12.5px] text-ink-3">Lose your phone? Recovery codes get you back in.</p>
                </motion.div>
              ) : (
                <motion.div key="code" className="[grid-area:1/1]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                  <label htmlFor={`${id}-code`} className="mb-2 block text-[13px] font-medium">The code your app shows</label>
                  <Boxes id={`${id}-code`} field={field} code={code} state={state} onChange={change} onEnter={() => code.length === 6 && void check(code)} />
                  <p className="mt-2.5 h-5 text-[13px]" role={state === 'wrong' ? 'alert' : undefined}>
                    <Swap id={state}><span className={state === 'wrong' ? 'text-bad' : 'text-ink-3'}>{state === 'wrong' ? why : state === 'checking' ? 'Checking' : 'It checks itself once all six are in.'}</span></Swap>
                  </p>

                  {/* You can’t scan your own screen. On a phone-sized screen, hand the key straight to the app instead. */}
                  <a href={`otpauth://totp/${encodeURIComponent(`${service}:${account}`)}?secret=${groups.join('')}&issuer=${encodeURIComponent(service)}`} className="press mt-4 flex h-10 items-center justify-center rounded-xl bg-raised text-[13.5px] font-medium shadow-1 sm:hidden">On this phone? Add it to your app</a>
                  <button type="button" onClick={() => setManual((m) => !m)} aria-expanded={manual} aria-controls={`${id}-key`} className="press -ml-1 mt-4 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[13px] text-ink-2 hover:text-ink">
                    Can’t scan? Type a key instead
                    <ChevronDown className={cn('size-3.5 transition-transform duration-200', manual && 'rotate-180')} />
                  </button>
                  <AnimatePresence initial={false}>
                    {manual && (
                      <motion.div id={`${id}-key`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={fold} className="overflow-hidden">
                        <div className="mt-2 flex items-center gap-2 rounded-xl bg-sunken py-2 pr-2 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
                          <span className="nums min-w-0 flex-1 text-[13px] font-medium tracking-[0.04em] [word-spacing:0.2em] sm:text-[14px] sm:tracking-[0.06em] sm:[word-spacing:0.35em]" aria-label={`Key: ${groups.join(' ').split('').join(' ')}`}>{groups.join(' ')}</span>
                          <Button size="sm" variant="ghost" onClick={copy} aria-label="Copy the key"><Swap id={copied ? 'y' : 'n'} align="center">{copied ? <Check className="size-3.5" strokeWidth={2.5} /> : <Copy className="size-3.5" />}</Swap></Button>
                        </div>
                        <p className="mt-2 text-[12.5px] text-ink-3">Choose “time-based” if your app asks.</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <Square secret={secret} service={service} account={account} on={on} waiting={state !== 'on'} still={still} />
      </section>
      {region}
    </Kit>
  )
}

function Boxes({ id, field, code, state, onChange, onEnter }: { id: string; field: React.RefObject<HTMLInputElement | null>; code: string; state: State; onChange: (v: string) => void; onEnter: () => void }) {
  const [focused, setFocused] = useState(false)
  return (
    <div className="relative">
      <input
        ref={field}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        aria-invalid={state === 'wrong' || undefined}
        readOnly={state === 'checking'}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } }}
        onFocus={(e) => { setFocused(true); const el = e.currentTarget; requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length)) }}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div aria-hidden className="flex max-w-[340px] gap-1.5 sm:gap-2">
        {Array.from({ length: 6 }, (_, i) => {
          const char = code[i], here = focused && i === Math.min(code.length, 5) && state !== 'checking'
          return (
            <span
              key={i}
              className={cn(
                'nums grid h-13 min-w-0 flex-1 place-items-center rounded-xl text-[21px] font-semibold transition-[background-color,box-shadow] duration-150',
                i === 3 && 'ml-1.5 sm:ml-2',
                state === 'wrong' ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : here ? 'bg-live-soft shadow-[inset_0_0_0_2px_var(--live-line)]' : char ? 'shadow-[inset_0_0_0_1px_var(--line-2)]' : 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]',
                state === 'checking' && 'code-wait',
              )}
              style={{ animationDelay: state === 'checking' ? `${i * 70}ms` : undefined }}
            >
              {char !== undefined ? <span key={char + i} className="code-digit">{char}</span> : here ? <span className="code-caret h-6 w-0.5 rounded-full bg-live-line" /> : null}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Square({ secret, service, account, on, waiting, still }: { secret: string; service: string; account: string; on: boolean; waiting: boolean; still: boolean }) {
  const grid = useMemo(() => modules(secret + account), [secret, account])
  const mid = (N - 1) / 2
  return (
    <div aria-hidden className="relative order-1 isolate grid min-h-[340px] place-items-center overflow-hidden rounded-[20px] bg-[radial-gradient(130%_100%_at_50%_0%,oklch(0.975_0.022_180),oklch(0.925_0.045_195))] px-5 py-10 md:order-2 md:min-h-[408px] max-sm:min-h-[300px] max-sm:py-8 dark:bg-[radial-gradient(130%_100%_at_50%_0%,oklch(0.31_0.04_188),oklch(0.215_0.03_205))]">
      <div className="flex flex-col items-center">
        <div className="relative rounded-[24px] bg-[oklch(0.995_0.004_190)] p-4 shadow-[0_0_0_1px_oklch(0.3_0.03_200/0.08),0_2px_6px_-2px_oklch(0.3_0.04_200/0.12),0_30px_60px_-24px_oklch(0.3_0.06_200/0.4)] dark:bg-[oklch(0.95_0.008_190)] dark:shadow-[0_0_0_1px_oklch(1_0_0/0.1),0_30px_60px_-20px_oklch(0_0_0/0.65)]">
          <div className="relative size-[176px] overflow-hidden rounded-[6px] sm:size-[220px]">
            <svg viewBox={`0 0 ${N} ${N}`} className="size-full" shapeRendering="crispEdges">
              {grid.flatMap((row, r) => row.map((dark, c) => dark && (
                <rect
                  key={`${r}-${c}`}
                  x={c} y={r} width={1.02} height={1.02}
                  className={cn('transition-[fill] duration-300', on ? 'fill-[oklch(0.58_0.1_192)]' : 'fill-[oklch(0.22_0.015_220)]')}
                  style={{ transitionDelay: on && !still ? `${Math.hypot(r - mid, c - mid) * 22}ms` : '0ms' }}
                />
              )))}
            </svg>
            {/* A soft line of light passes over it now and then while it waits to be scanned. */}
            {waiting && !still && (
              <motion.span
                className="absolute inset-x-0 h-16 bg-[linear-gradient(to_bottom,transparent,oklch(0.85_0.1_185/0.5),transparent)] mix-blend-multiply"
                initial={{ top: '-30%' }}
                animate={{ top: ['-30%', '110%'] }}
                transition={{ duration: 1.8, ease: [0.45, 0, 0.55, 1], repeat: Infinity, repeatDelay: 2.4, delay: 0.6 }}
              />
            )}
          </div>
          <AnimatePresence>
            {on && (
              <motion.span
                key="badge"
                initial={still ? false : { opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1, transition: { duration: 0.42, ease, delay: still ? 0 : 0.42 } }}
                exit={{ opacity: 0, transition: exit }}
                className="absolute top-1/2 left-1/2 grid size-[72px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[22px] bg-[oklch(0.995_0.004_190)] text-[oklch(0.5_0.1_192)] shadow-[0_0_0_1px_oklch(0.3_0.03_200/0.08),0_10px_24px_-8px_oklch(0.3_0.06_200/0.45)] dark:bg-[oklch(0.95_0.008_190)]"
              >
                <ShieldCheck className="size-8" strokeWidth={1.75} />
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <p className="mt-5 text-center text-[13px] font-medium text-[oklch(0.38_0.05_200)] dark:text-[oklch(0.86_0.05_190)]">{service}</p>
        <p className="mt-0.5 max-w-[260px] truncate text-center text-[12.5px] text-[oklch(0.45_0.04_200)] dark:text-[oklch(0.75_0.04_195)]">{account}</p>
      </div>
    </div>
  )
}
