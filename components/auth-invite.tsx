'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowRight, ChevronDown, Lock } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Morph } from './ui/morph'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

export type Space = { name: string; /** A few words, such as “14 pages”. */ detail?: string; access: 'edit' | 'view' | 'none'; icon?: ReactNode }
type Person = { name: string; email?: string }
type Props = {
  workspace: { name: string; /** One hue for its mark, 0 to 360. */ hue?: number }
  inviter: Person
  /** What they wrote when they invited you. One or two short sentences. */
  note?: string
  /** The role you’ll have, in a word, and what it lets you do. */
  role: { name: string; can: string }
  /** Where the invite was sent. If it isn’t the address you’re signed in with, it says so. */
  sentTo: string
  you: Person & { email: string }
  spaces: Space[]
  expires: string
  /** Return why it couldn’t, or nothing. */
  onAccept: () => Promise<string | void>
  onDecline?: () => void
  onSwitch?: () => void
  onOpen?: () => void
}

const FACE = 34

/** “A, B and C”, or “A, B and 3 more” once it gets long. */
const list = (names: string[]) => {
  const shown = names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} more`] : names
  return shown.length < 2 ? shown.join('') : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`
}

/**
 * An invite you understand at a glance: whose face, which workspace, one button. What you’ll be able to see is a
 * single quiet line that opens into the detail, private spaces included. Join, and your face takes its place
 * beside the person who asked you.
 */
export function AuthInvite({ workspace, inviter, note, role, sentTo, you, spaces, expires, onAccept, onDecline, onSwitch, onOpen }: Props) {
  const [state, setState] = useState<'open' | 'busy' | 'joined' | 'declined'>('open')
  const [why, setWhy] = useState('')
  const [more, setMore] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const [say, region] = useAnnouncer()
  const id = useId()
  const hue = workspace.hue ?? 192
  const first = inviter.name.split(/\s+/)[0]
  const other = sentTo.trim().toLowerCase() !== you.email.trim().toLowerCase()
  const seen = spaces.filter((s) => s.access !== 'none')
  const hidden = spaces.length - seen.length
  const joined = state === 'joined'
  const declined = state === 'declined'
  const a = /^[aeiou]/i.test(role.name) ? 'an' : 'a'

  useEffect(() => { if (joined || declined) heading.current?.focus({ preventScroll: true }) }, [joined, declined])

  const join = async () => {
    if (state !== 'open') return
    setState('busy'); setWhy('')
    const no = await onAccept().catch(() => 'We couldn’t add you. Try again')
    if (no) { setState('open'); setWhy(no); return }
    setState('joined')
    say(`You joined ${workspace.name}. You can see ${list(seen.map((s) => s.name))}`)
  }
  const decline = () => {
    if (state !== 'open') return
    setState('declined'); setMore(false); onDecline?.()
    say(`Declined. ${first} will be told`)
  }

  return (
    <Kit>
      <section aria-label={`Invite to ${workspace.name}`} className="@container relative w-full max-w-[420px] overflow-clip rounded-[22px] bg-surface shadow-1">
        <Mark hue={hue} letter={workspace.name[0]} inviter={inviter.name} you={you.name} joined={joined} quiet={declined} />

        <div className="px-7 pb-7 text-center @max-[360px]:px-5">
          <h3 ref={heading} tabIndex={-1} className="mx-auto max-w-[19ch] text-[24px] leading-[30px] font-semibold tracking-[-0.022em] text-balance outline-none">
            <Swap id={state === 'joined' ? 'in' : declined ? 'no' : 'ask'} align="center">
              {joined ? `You’re in ${workspace.name}` : declined ? 'Maybe another time' : `${first} invited you to ${workspace.name}`}
            </Swap>
          </h3>
          <Morph id={joined ? 'in' : declined ? 'no' : 'ask'} block className="mt-2">
            <p className="mx-auto max-w-[34ch] text-[15px] leading-[22px] text-ink-2 text-pretty">
              {joined ? `${first} will see that you joined.` : declined ? `We’ll let ${first} know. The invite works until ${expires} if you change your mind.` : note ? `“${note}”` : `${first} would like you to join as ${a} ${role.name.toLowerCase()}.`}
            </p>
          </Morph>

          <div className="mt-6">
            {declined ? (
              <Button variant="soft" className="h-12 w-full rounded-xl text-[15px]" onClick={() => setState('open')}>I changed my mind</Button>
            ) : (
              <Button variant="solid" className="group h-12 w-full rounded-xl text-[15px]" aria-disabled={state === 'busy' || undefined} onClick={() => (joined ? onOpen?.() : void join())}>
                <Swap id={state} align="center">
                  <span className="flex items-center gap-1.5">
                    {state === 'busy' ? 'Joining' : joined ? <>Open {workspace.name}<ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" /></> : `Join ${workspace.name}`}
                  </span>
                </Swap>
              </Button>
            )}
          </div>
          <div aria-live="polite">
            <AnimatePresence initial={false}>{why && <Fold key="why"><p className="pt-3 text-[13px] text-bad">{why}</p></Fold>}</AnimatePresence>
          </div>

          {/* What you’ll see: one quiet line, and the detail for anyone who wants it. */}
          <AnimatePresence initial={false}>
            {!declined && (
              <Fold key="see" bleed>
                <button
                  type="button"
                  aria-expanded={more}
                  aria-controls={id}
                  onClick={() => setMore((m) => !m)}
                  className="press group mx-auto mt-4 block max-w-[42ch] rounded-md px-1 text-center text-[13px] leading-[19px] text-pretty text-ink-2 hover:text-ink"
                >
                  {joined ? 'You can see' : 'You’ll see'} {list(seen.map((s) => s.name))}
                  <ChevronDown aria-hidden className={cn('ml-0.5 inline size-4 -translate-y-px align-middle text-ink-3 transition-transform duration-200 group-hover:text-ink-2', more && 'rotate-180')} />
                </button>
              </Fold>
            )}
          </AnimatePresence>
          <div id={id}>
            <AnimatePresence initial={false}>
              {more && !declined && (
                <Fold key="more" bleed>
                  <div className="pt-4 text-left">
                    <ul className="flex flex-col rounded-2xl bg-sunken p-1.5">
                      {seen.map((s) => (
                        <li key={s.name} className="flex items-center gap-3 px-2 py-1.5">
                          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-3.5" style={{ backgroundColor: `light-dark(oklch(0.94 0.035 ${hue}), oklch(0.32 0.045 ${hue}))`, color: `light-dark(oklch(0.42 0.09 ${hue}), oklch(0.86 0.07 ${hue}))` }}>{s.icon}</span>
                          <span className="min-w-0 flex-1 text-[13.5px] leading-[18px]">
                            <span className="font-medium">{s.name}</span>
                            {s.detail && <span className="text-ink-3"> · {s.detail}</span>}
                          </span>
                          <span className="shrink-0 text-[12.5px] text-ink-3">{s.access === 'edit' ? 'Can edit' : 'Can look'}</span>
                        </li>
                      ))}
                      {hidden > 0 && (
                        /* Honest that there’s more, without saying what. */
                        <li className="flex items-center gap-3 px-2 py-1.5 text-[13.5px] leading-[18px] text-ink-3">
                          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-lg shadow-[inset_0_0_0_1px_var(--line)]"><Lock className="size-3.5" /></span>
                          {hidden === 1 ? 'One private space you won’t see' : `${hidden} private spaces you won’t see`}
                        </li>
                      )}
                    </ul>
                    <p className="px-1 pt-3 text-[13px] leading-[18px] text-ink-2 text-pretty">{role.can} {!joined && `The invite works until ${expires}.`}</p>
                  </div>
                </Fold>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Who you are, and the way out. Quiet, and only loud when the address isn’t the one invited. */}
        <AnimatePresence initial={false}>
          {(state === 'open' || state === 'busy') && (
            <Fold key="foot">
              <div className="border-t border-line px-7 py-3.5 text-[13px] leading-[18px] @max-[360px]:px-5">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 break-words text-ink-3">
                    Joining as <span className="text-ink-2">{you.email}</span>
                    {onSwitch && <> · <button type="button" onClick={onSwitch} className="hit rounded-sm text-ink-2 underline decoration-line-2 underline-offset-[3px] hover:text-ink hover:decoration-ink-3">Not you?</button></>}
                  </span>
                  <button type="button" onClick={decline} className="hit press shrink-0 rounded-md font-medium text-ink-2 hover:text-ink">Not now</button>
                </div>
                <AnimatePresence initial={false}>
                  {other && (
                    <Fold key="other">
                      <p className="mt-3 rounded-xl bg-warn-soft px-3.5 py-2.5 text-pretty text-ink">
                        {first} sent this to <span className="font-medium break-words">{sentTo}</span>. You can still join with this address, and {first} will see it.
                      </p>
                    </Fold>
                  )}
                </AnimatePresence>
              </div>
            </Fold>
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

/**
 * The workspace’s mark in its own soft light, with the person who asked you at its corner. Join, and your face slides
 * out from behind theirs, and the light opens once.
 */
function Mark({ hue, letter, inviter, you, joined, quiet }: { hue: number; letter: string; inviter: string; you: string; joined: boolean; quiet: boolean }) {
  const glow = useRef<HTMLSpanElement>(null)
  const still = useStill()
  /* The light breathes, slowly. Nothing moves while it’s off screen. */
  useEffect(() => {
    if (still || !glow.current) return
    const run = glow.current.animate([{ opacity: 0.75, transform: 'scale(0.96)' }, { opacity: 1, transform: 'scale(1.04)' }, { opacity: 0.75, transform: 'scale(0.96)' }], { duration: 6400, iterations: Infinity, easing: 'ease-in-out' })
    const seen = new IntersectionObserver(([e]) => (e.isIntersecting ? run.play() : run.pause()))
    seen.observe(glow.current)
    return () => { seen.disconnect(); run.cancel() }
  }, [still])
  return (
    <div
      aria-hidden
      className="relative grid h-[168px] place-items-center"
      style={{ background: `linear-gradient(to bottom, light-dark(oklch(0.975 0.018 ${hue + 15}), oklch(0.235 0.022 ${hue + 15})), var(--surface) 92%)` }}
    >
      <span
        ref={glow}
        className={cn('absolute top-1/2 left-1/2 -mt-[100px] -ml-[150px] h-[200px] w-[300px] rounded-full transition-opacity duration-500', quiet && 'opacity-40!')}
        style={{ background: `radial-gradient(closest-side, light-dark(oklch(0.88 0.07 ${hue} / 0.75), oklch(0.42 0.08 ${hue} / 0.55)), transparent)` }}
      />
      <span className="relative mt-3">
        {/* The light opens once when you’re in. */}
        <AnimatePresence>
          {joined && !still && (
            <motion.span
              key="ring"
              className="absolute inset-0 rounded-[22px]"
              style={{ boxShadow: `0 0 0 2px light-dark(oklch(0.7 0.11 ${hue} / 0.5), oklch(0.75 0.1 ${hue} / 0.5))` }}
              initial={{ scale: 1, opacity: 1 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 1.1, ease: [0.2, 0.7, 0.3, 1], delay: 0.25 }}
            />
          )}
        </AnimatePresence>
        <span
          className={cn('relative grid size-[76px] place-items-center rounded-[22px] text-[32px] font-semibold tracking-[-0.02em] text-white transition-[filter] duration-500', quiet && 'saturate-[0.55]')}
          style={{
            background: `radial-gradient(circle at 30% 18%, oklch(1 0 0 / 0.5), transparent 58%), linear-gradient(160deg, light-dark(oklch(0.74 0.1 ${hue}), oklch(0.7 0.095 ${hue})), light-dark(oklch(0.62 0.12 ${hue + 12}), oklch(0.56 0.1 ${hue + 12})))`,
            boxShadow: `inset 0 1px 0 oklch(1 0 0 / 0.45), inset 0 -2px 6px oklch(0.3 0.08 ${hue} / 0.25), 0 1px 2px oklch(0 0 0 / 0.14), 0 18px 32px -14px oklch(0.35 0.09 ${hue} / 0.6)`,
          }}
        >
          {letter}
        </span>
        {/* Who asked, at the corner. You, beside them, once you’re in. */}
        <span className="absolute -right-4 -bottom-3 flex">
          <AnimatePresence initial={false}>
            {joined && (
              <motion.span
                key="you"
                className="relative z-0 block shrink-0 overflow-visible"
                initial={still ? false : { width: 0, opacity: 0 }}
                animate={{ width: FACE - 3, opacity: 1 }}
                transition={{ width: { type: 'spring', visualDuration: 0.5, bounce: 0.25 }, opacity: { duration: 0.2 } }}
              >
                <span className="block w-max rounded-full shadow-[0_0_0_3px_var(--surface),0_8px_16px_-6px_oklch(0.2_0.04_220/0.45)]"><Avatar name={you} size={FACE} /></span>
              </motion.span>
            )}
          </AnimatePresence>
          <span className="relative z-10 block rounded-full shadow-[0_0_0_3px_var(--surface),0_8px_16px_-6px_oklch(0.2_0.04_220/0.45)]"><Avatar name={inviter} size={FACE} /></span>
        </span>
      </span>
    </div>
  )
}
