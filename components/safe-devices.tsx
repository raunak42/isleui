'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Laptop, LogOut, Monitor, Smartphone, Tablet } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease, fold } from './lib/motion'
import { useStill } from './lib/still'

export type Session = {
  id: string
  name: string
  kind: 'laptop' | 'phone' | 'tablet' | 'desktop'
  /** The app or browser, in plain words. */
  app: string
  place: string
  /** The place’s time zone, such as “Europe/Lisbon”, so we can show the time and light there now. */
  zone: string
  /** When it was last used, already in words: “Active now”, “2 hours ago”. */
  seen: string
  current?: boolean
}
type Props = {
  sessions: Session[]
  account?: string
  /** What getting back in takes, for apps without passwords. */
  again?: string
  /** Return why it couldn’t sign out, or nothing. */
  signOut: (ids: string[]) => Promise<string | undefined>
  /** Pin the clock, for demos and tests. Left out, it follows the real time. */
  now?: Date
}

const icons = { laptop: Laptop, phone: Smartphone, tablet: Tablet, desktop: Monitor }

/* The sky at an hour of the day: two colors for the glass, and where the sun or moon sits. */
function sky(hour: number) {
  if (hour < 5 || hour >= 21) return { from: 'oklch(0.32 0.06 262)', to: 'oklch(0.22 0.05 268)', orb: 'oklch(0.95 0.03 95)', y: 30, night: true }
  if (hour < 8) return { from: 'oklch(0.86 0.07 40)', to: 'oklch(0.78 0.06 330)', orb: 'oklch(0.97 0.06 75)', y: 66, night: false }
  if (hour < 17) return { from: 'oklch(0.9 0.06 200)', to: 'oklch(0.8 0.08 220)', orb: 'oklch(0.99 0.04 95)', y: 26, night: false }
  return { from: 'oklch(0.84 0.09 62)', to: 'oklch(0.66 0.1 20)', orb: 'oklch(0.96 0.07 80)', y: 62, night: false }
}
const timeIn = (zone: string, now: Date) => {
  const f = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone })
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: zone }).format(now))
  return { text: f.format(now).toLowerCase().replace(' ', '\u202f'), hour }
}

/**
 * Where you’re signed in, each place shown as a small window lit with the sky there right now, so “3:40 am in
 * Toronto” reads at a glance as night and makes you ask whether that was you. Signing out turns that window’s
 * light off before the row folds away; signing out of everything else turns them off one after another.
 */
export function SafeDevices({ sessions, account, signOut, now: pinned, again = 'Anyone using it would need your password again.' }: Props) {
  const [gone, setGone] = useState<Set<string>>(new Set())
  const [dark, setDark] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [why, setWhy] = useState('')
  const [ticked, setNow] = useState(() => new Date())
  const now = pinned ?? ticked
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  /* The clocks move with the minute, not every second. */
  useEffect(() => {
    if (pinned) return
    const t = setTimeout(() => setNow(new Date()), 60000 - (Date.now() % 60000))
    return () => clearTimeout(t)
  }, [ticked, pinned])

  const left = sessions.filter((s) => !gone.has(s.id))
  const others = left.filter((s) => !s.current)
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, still ? 0 : ms))

  const out = async (ids: string[]) => {
    setBusy(true); setWhy('')
    const no = await signOut(ids).catch(() => 'We couldn’t reach the server. Try again')
    if (no) { setBusy(false); setWhy(no); say(no); return }
    /* Lights go out one by one, then each row folds away. */
    for (const [i, s] of ids.entries()) {
      if (i) await wait(160)
      setDark((d) => new Set(d).add(s))
    }
    await wait(520)
    setGone((g) => { const n = new Set(g); ids.forEach((s) => n.add(s)); return n })
    setBusy(false)
    const names = sessions.filter((s) => ids.includes(s.id))
    say(ids.length === 1 ? `Signed out of ${names[0].name} in ${names[0].place}` : `Signed out of ${ids.length} devices. You’re only signed in here now.`)
  }

  const count = left.length
  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="w-full max-w-[640px] rounded-[28px] bg-surface p-2.5 shadow-1">
        <header className="flex flex-col gap-4 px-4 pt-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-5 sm:pt-6">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-ink-2">Devices{account && <span className="text-ink-3"> · {account}</span>}</p>
            <h2 id={`${id}-title`} className="mt-1 text-[clamp(24px,4vw,28px)] leading-[1.1] font-semibold tracking-[-0.024em]">Where you’re signed in</h2>
            <p className="mt-2 text-[14px] text-ink-2">
              <span className="nums inline-flex"><RollingNumber value={String(count)} /></span> {count === 1 ? 'device' : 'devices'}.{' '}
              <Swap id={others.length ? 'some' : 'none'} className="inline-grid"><span>{others.length ? 'Sign out of any you don’t recognize.' : 'Only this one now.'}</span></Swap>
            </p>
          </div>
          <Button
            variant="solid"
            onClick={() => out(others.map((s) => s.id))}
            disabled={!others.length || busy}
            className="h-10 self-start rounded-xl px-4 text-[13.5px] sm:self-auto"
          >
            <LogOut className="size-4" />Sign out of all others
          </Button>
        </header>
        <AnimatePresence initial={false}>
          {why && (
            <motion.p key="why" role="alert" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={fold} className="overflow-hidden px-5 text-[13px] text-bad">
              <span className="block pb-3">{why}</span>
            </motion.p>
          )}
        </AnimatePresence>

        <ul className="flex flex-col gap-1 rounded-[20px] bg-sunken p-1.5 shadow-[inset_0_0_0_1px_var(--line)]">
          <AnimatePresence initial={false}>
            {left.map((s) => {
              const t = timeIn(s.zone, now), off = dark.has(s.id)
              return (
                <motion.li
                  key={s.id}
                  exit={{ height: 0, opacity: 0, marginTop: -4, transition: { height: fold, marginTop: fold, opacity: { duration: 0.16 } } }}
                  className="overflow-hidden"
                >
                  <div className={cn('flex items-center gap-3 rounded-[14px] py-3 pr-1.5 pl-2.5 sm:gap-4 sm:pr-2.5 sm:pl-3', s.current ? 'bg-surface shadow-1' : '')}>
                    <Window kind={s.kind} hour={t.hour} off={off} still={still} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[14px] font-medium">
                        <span className="truncate">{s.name}</span>
                        {s.current && <span className="shrink-0 rounded-full bg-ok-soft px-2 py-px text-[11.5px] font-medium text-ok">This device</span>}
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-ink-2">{s.place}<span className="text-ink-3"> · {t.text} there</span></p>
                      <p className="nums truncate text-[12.5px] text-ink-3">{s.seen} · {s.app}</p>
                    </div>
                    {!s.current && (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => out([s.id])} aria-label={`Sign out of ${s.name} in ${s.place}`} className="max-sm:size-8 max-sm:px-0">
                        <LogOut className="size-4 sm:hidden" />
                        <span className="max-sm:hidden">{off ? 'Signed out' : 'Sign out'}</span>
                      </Button>
                    )}
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
        <p className="px-4 pt-3.5 pb-2 text-[12.5px] text-ink-3 sm:px-5">Signing out closes the session there. {again}</p>
      </section>
      {region}
    </Kit>
  )
}

/* A small window onto the sky where the device is. Night gets a few stars; the light goes out when you sign it out. */
function Window({ kind, hour, off, still }: { kind: Session['kind']; hour: number; off: boolean; still: boolean }) {
  const s = sky(hour), Icon = icons[kind]
  return (
    <span aria-hidden className="relative isolate grid size-12 shrink-0 sm:size-14 place-items-center overflow-hidden rounded-[16px] shadow-[inset_0_0_0_1px_oklch(0_0_0/0.06),0_1px_2px_oklch(0_0_0/0.06)]" style={{ background: `linear-gradient(180deg, ${s.from}, ${s.to})` }}>
      {s.night && [[7, 9], [24, 6], [9, 29], [44, 8]].map(([x, y]) => <span key={`${x}${y}`} className="absolute size-[2px] rounded-full bg-white/80" style={{ left: x, top: y }} />)}
      <span className="absolute size-3 rounded-full" style={{ background: s.orb, left: s.night ? 36 : 9, top: `${s.y}%`, boxShadow: `0 0 10px 2px ${s.orb}` }} />
      {/* The ground line the device sits on, so the sky reads as a window and not a swatch. */}
      <span className="absolute inset-x-0 bottom-0 h-3 bg-[oklch(0.2_0.02_240/0.18)]" />
      <motion.span
        initial={false}
        animate={{ opacity: off ? 1 : 0 }}
        transition={still ? { duration: 0 } : { duration: 0.45, ease }}
        className="absolute inset-0 bg-[linear-gradient(180deg,oklch(0.34_0.01_250),oklch(0.27_0.01_250))] dark:bg-[linear-gradient(180deg,oklch(0.22_0.005_250),oklch(0.17_0.005_250))]"
      />
      <motion.span initial={false} animate={{ opacity: off ? 0.4 : 1 }} transition={still ? { duration: 0 } : { duration: 0.45, ease }} className="relative">
        <Icon className="size-5 text-white drop-shadow-[0_1px_1px_oklch(0_0_0/0.25)]" strokeWidth={2} />
      </motion.span>
    </span>
  )
}
