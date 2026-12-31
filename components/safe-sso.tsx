'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, BadgeCheck, Loader2, Lock } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { apart, missing } from './lib/email'
import { ease } from './lib/motion'

export type Company = {
  name: string
  /** The email domain they’ve proved they own. */
  domain: string
  /** Where their sign-in page lives, shown before anyone is sent there. */
  host: string
  /** When the domain was checked, already formatted. */
  verified: string
  /** Their color, which the card takes on once they’re recognized. */
  color: string
  mark?: ReactNode
}
type Props = {
  /** What they’re signing in to. */
  service: string
  logo?: ReactNode
  companies: Company[]
  /** Sends them to their company’s page. */
  onCompany: (company: Company, email: string) => Promise<void> | void
  /** No company for this address: carry on with a password or a code. */
  onOther: (email: string) => void
  defaultEmail?: string
}
type Read = { kind: 'empty' } | { kind: 'company'; company: Company } | { kind: 'near'; company: Company; domain: string } | { kind: 'other' }

const split = (email: string) => { const at = email.lastIndexOf('@'); return at < 0 ? [email, ''] : [email.slice(0, at + 1), email.slice(at + 1)] }

/**
 * Work sign-in that says where you’re going before it sends you there. Once the part after the @ matches a
 * company’s checked domain, the card takes on their color and shows the exact address of their sign-in page.
 * The bit the usual versions leave out is a lookalike check: “larkspur-studio.co” is one slip away from
 * “larkspur.studio”, so it asks instead of quietly treating you as a stranger.
 */
export function SafeSso({ service, logo, companies, onCompany, onOther, defaultEmail = '' }: Props) {
  const [email, setEmail] = useState(defaultEmail)
  const [why, setWhy] = useState('')
  const [going, setGoing] = useState(false)
  const [scroll, setScroll] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()

  const [, domain] = split(email.trim().toLowerCase())
  const read: Read = (() => {
    if (!domain.includes('.')) return { kind: 'empty' }
    const exact = companies.find((c) => c.domain === domain)
    if (exact) return { kind: 'company', company: exact }
    const bare = (d: string) => d.replace(/[^a-z0-9]/g, '')
    const near = companies.find((c) => apart(bare(domain), bare(c.domain)) <= 2 || bare(domain).startsWith(bare(c.domain)))
    if (near) return { kind: 'near', company: near, domain }
    return { kind: 'other' }
  })()
  const company = read.kind === 'company' ? read.company : undefined
  const [before, after] = split(email)

  const go = async () => {
    const no = missing(email)
    if (no) { setWhy(no); say(no); field.current?.focus(); return }
    if (company) {
      setGoing(true)
      say(`Opening ${company.host}`)
      await onCompany(company, email.trim())
      return
    }
    onOther(email.trim())
  }
  const fix = (c: Company) => {
    const next = `${before}${c.domain}`
    setEmail(next); setWhy('')
    say(`Changed to ${next}`)
    requestAnimationFrame(() => field.current?.focus())
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="relative isolate w-full max-w-[440px] overflow-hidden rounded-[28px] bg-surface px-6 pt-8 pb-6 shadow-1 sm:px-9 sm:pt-10 sm:pb-8">
        {/* The company's light. It washes in from the top once they're recognized, so the change is felt before it's read. */}
        <motion.span
          aria-hidden
          initial={false}
          animate={{ opacity: company ? 1 : 0 }}
          transition={{ duration: 0.6, ease }}
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[300px] opacity-0 dark:mix-blend-screen"
          style={{ background: `radial-gradient(120% 100% at 50% 0%, color-mix(in oklab, ${company?.color ?? 'transparent'} 26%, transparent), transparent 70%)` }}
        />

        <div className="flex items-center gap-2 text-[13.5px] font-medium">{logo}{service}</div>
        <h2 id={`${id}-title`} className="mt-6 text-[clamp(26px,6vw,30px)] leading-[1.1] font-semibold tracking-[-0.026em] text-balance">Sign in with your work email</h2>
        <p className="mt-2.5 text-[14.5px] leading-[22px] text-pretty text-ink-2">If your company uses single sign-on, we’ll take you to its own sign-in page.</p>

        <form className="mt-7" noValidate onSubmit={(e) => { e.preventDefault(); void go() }}>
          <label htmlFor={`${id}-email`} className="mb-2 block text-[13px] font-medium">Work email</label>
          <div className={cn('relative h-12 rounded-xl bg-raised transition-shadow', why ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : 'shadow-[inset_0_0_0_1px_var(--line-2)] focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)]')}>
            {/* The same text drawn underneath, so the company's domain can be marked without a second field. */}
            <div aria-hidden className="pointer-events-none absolute inset-0 isolate overflow-hidden px-3.5 text-[15px] leading-12 whitespace-pre">
              <span className="inline-block" style={{ transform: `translateX(${-scroll}px)` }}>
                <span className="text-ink">{company ? before : email}</span>
                {company && (
                  <span className="relative text-ink">
                    <motion.span
                      initial={{ opacity: 0, scaleX: 0.6 }}
                      animate={{ opacity: 1, scaleX: 1 }}
                      transition={{ duration: 0.32, ease }}
                      className="absolute -inset-x-1 inset-y-[-3px] -z-10 origin-left rounded-md"
                      style={{ background: `color-mix(in oklab, ${company.color} 30%, transparent)` }}
                    />
                    {after}
                  </span>
                )}
              </span>
            </div>
            <input
              ref={field}
              id={`${id}-email`}
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              autoCapitalize="none"
              placeholder="you@company.com"
              value={email}
              readOnly={going}
              aria-invalid={!!why || undefined}
              aria-describedby={`${id}-why`}
              onChange={(e) => { setEmail(e.target.value); setWhy(''); setScroll(e.target.scrollLeft) }}
              onScroll={(e) => setScroll(e.currentTarget.scrollLeft)}
              onKeyUp={(e) => setScroll(e.currentTarget.scrollLeft)}
              className="relative h-full w-full rounded-xl bg-transparent px-3.5 text-[15px] text-transparent caret-ink outline-none selection:text-ink placeholder:text-ink-3"
            />
          </div>
          <p id={`${id}-why`} role={why ? 'alert' : undefined} className="sr-only">{why}</p>

          <AnimatePresence initial={false}>
            {why && <Fold key="why"><p className="pt-2 text-[13px] text-bad">{why}</p></Fold>}
          </AnimatePresence>

          <AnimatePresence initial={false} mode="popLayout">
            {company && (
              <Fold key={`c-${company.domain}`} bleed>
                <div className="pt-4 pb-1.5">
                  <div className="rounded-2xl bg-[color-mix(in_oklab,var(--raised)_86%,transparent)] p-4 shadow-[0_0_0_1px_var(--line),0_8px_24px_-12px_oklch(0.3_0.03_200/0.25)]">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl text-[16px] font-semibold text-white shadow-[inset_0_0_0_1px_oklch(0_0_0/0.06),inset_0_1px_0_oklch(1_0_0/0.3),0_6px_14px_-6px_var(--tint)]" style={{ background: `linear-gradient(160deg, color-mix(in oklab, ${company.color}, white 14%), ${company.color})`, ['--tint' as string]: company.color }}>{company.mark ?? company.name[0]}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-medium">{company.name}</span>
                        <span className="flex items-center gap-1 text-[12.5px] text-ink-2"><BadgeCheck className="size-3.5 shrink-0 text-ok" /><span className="min-w-0 truncate">Domain checked<span className="text-ink-3"> · {company.verified}</span></span></span>
                      </span>
                    </div>
                    <div className="mt-3.5 flex items-center gap-2 rounded-lg bg-sunken px-3 py-2 text-[12.5px] shadow-[inset_0_0_0_1px_var(--line)]">
                      <Lock className="size-3 shrink-0 text-ink-3" />
                      <span className="min-w-0 flex-1 truncate"><span className="text-ink-3">You’ll sign in at </span><span className="font-medium">{company.host}</span></span>
                    </div>
                  </div>
                </div>
              </Fold>
            )}
            {read.kind === 'near' && (
              <Fold key={`n-${read.company.domain}`}>
                <p className="pt-3 text-[13px] leading-5 text-ink-2">
                  Did you mean <button type="button" onClick={() => fix(read.company)} className="press rounded-sm font-medium text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink">{before}{read.company.domain}</button>? <span className="text-ink-3">That’s {read.company.name}.</span>
                </p>
              </Fold>
            )}
          </AnimatePresence>

          <Button type="submit" variant="solid" aria-disabled={going || undefined} className={cn('mt-4 h-12 w-full rounded-xl text-[14.5px]', going && 'pointer-events-none bg-ink/88')}>
            <Swap id={going ? 'go' : company ? company.domain : 'plain'} align="center">
              {going
                ? <span className="flex items-center gap-2"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" />Opening {company?.host}</span>
                : company ? <span className="flex items-center gap-1.5">Continue with {company.name}<ArrowRight className="size-4" /></span> : 'Continue'}
            </Swap>
          </Button>
          <p className="mt-3 h-5 text-center text-[12.5px] text-ink-3">
            <Swap id={going ? 'g' : company ? 'c' : 'p'} align="center">
              {going ? <button type="button" onClick={() => setGoing(false)} className="press rounded px-1 text-ink-2 hover:text-ink">Use a different email</button> : company ? 'Then you’ll come straight back here.' : 'No single sign-on? We’ll ask for your password next.'}
            </Swap>
          </p>
        </form>
        {region}
      </section>
    </Kit>
  )
}
