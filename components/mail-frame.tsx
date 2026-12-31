// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronLeft, Monitor, Moon, Smartphone, Sun, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { cn } from './lib/cn'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'

/*
 * The shared stage for the mail- emails: a calm tinted room, a believable mail client in the middle of it, and one
 * switch at the bottom that folds the client down into a phone. The window really narrows, so the email reflows the
 * way it will on a small screen, rather than swapping to a second drawing of it.
 */

export type Accent = {
  /** The brand color in a light inbox, as any CSS color. */
  light: string
  /** The same color, lifted so it reads on a dark inbox. */
  dark: string
}
export type Sender = { name: string; address: string; mark: ReactNode }
export type OtherMail = { from: string; subject: string; preview: string; time: string }

type FrameProps = {
  sender: Sender
  subject: string
  /** The hidden line inboxes show after the subject. Most templates forget it, and the inbox fills it with "View in browser". */
  preview: string
  to: string
  time: string
  accent: Accent
  /** A few other messages, so the list looks like a real inbox. */
  others: OtherMail[]
  /** Drop the phone's arrival banner in when switching to the phone, for emails whose subject and preview are the whole job. */
  banner?: boolean
  children: ReactNode
}

/** The accent as CSS variables, worked out for light and dark in one go. */
const tone = (a: Accent) => ({
  '--m': `light-dark(${a.light}, ${a.dark})`,
  '--m-soft': `light-dark(oklch(from ${a.light} 0.955 0.028 h), oklch(from ${a.dark} 0.29 0.04 h))`,
  '--m-wash': `light-dark(oklch(from ${a.light} 0.952 0.024 h), oklch(from ${a.dark} 0.205 0.02 h))`,
  '--m-ink': 'light-dark(white, oklch(0.18 0 0))',
}) as CSSProperties

/* A real client shows a fixed window you scroll inside. The room is always phone height, so switching never moves the page. */
const DESK_H = 528
const PHONE_H = 584
const PHONE_W = 316

export function MailFrame({ sender, subject, preview, to, time, accent, others, banner, children }: FrameProps) {
  const [phone, setPhone] = useState(false)
  const [room, setRoom] = useState(0)
  const [ping, setPing] = useState(0)
  // The mail app's own theme. It starts as the page's and can be flipped on its own, because dark mail apps are where
  // most templates break.
  const [page, setPage] = useState<'light' | 'dark'>('light')
  const [own, setOwn] = useState<'light' | 'dark' | null>(null)
  const [fading, setFading] = useState(false)
  const box = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  // The window is sized in pixels from the room it sits in, so the switch can animate a real width.
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setRoom(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const read = () => box.current && setPage(getComputedStyle(box.current).colorScheme.includes('dark') ? 'dark' : 'light')
    read()
    const mo = new MutationObserver(read)
    mo.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['class', 'data-theme'] })
    const mq = matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', read)
    return () => { mo.disconnect(); mq.removeEventListener('change', read) }
  }, [])
  useEffect(() => { if (!fading) return; const t = setTimeout(() => setFading(false), 420); return () => clearTimeout(t) }, [fading])

  const theme = own ?? page
  const wide = room >= 720
  const deskW = Math.min(room, 900)
  const phoneW = Math.min(room, PHONE_W)
  const list = wide && !phone
  const travel = still ? { duration: 0 } : { type: 'spring' as const, visualDuration: 0.5, bounce: 0 }

  const pick = (next: boolean) => {
    if (next === phone) return
    setPhone(next)
    if (next && banner) setPing((n) => n + 1)
    say(next ? 'Showing the email on a phone' : 'Showing the email in a desktop inbox')
  }
  const paint = (next: 'light' | 'dark') => {
    if (next === theme) return
    setOwn(next)
    if (!still) setFading(true)
    say(next === 'dark' ? 'Showing the email in a dark mail app' : 'Showing the email in a light mail app')
  }

  return (
    <section
      ref={box}
      aria-label={`Email preview: ${subject}`}
      style={tone(accent)}
      className="relative w-full max-w-[980px] overflow-hidden rounded-[28px] bg-[var(--m-wash)] shadow-1"
    >
      {/* Soft light from the top, so the window sits in a room rather than on a flat fill. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_70%_at_50%_0%,light-dark(oklch(1_0_0/0.75),oklch(1_0_0/0.05)),transparent_70%)]" />

      <div className="relative px-3 pt-4 pb-[68px] sm:px-8 sm:pt-5 sm:pb-[70px]">
        <div ref={stage} className="flex w-full items-center justify-center" style={{ height: PHONE_H }}>
          <motion.div
            initial={false}
            animate={{
              width: room ? (phone ? phoneW : deskW) : '100%',
              height: phone ? PHONE_H : DESK_H,
              borderRadius: phone ? 46 : 16,
            }}
            transition={travel}
            data-theme={theme}
            className={cn(
              // Its own theme scope. While the theme flips, colors ease across instead of snapping.
              'isle relative flex overflow-hidden bg-surface',
              fading && '[&_*]:[transition:background-color_.4s_ease,color_.4s_ease,border-color_.4s_ease,fill_.4s_ease,stroke_.4s_ease]',
              phone ? 'shadow-[0_0_0_7px_light-dark(oklch(0.2_0_0),oklch(0.08_0_0)),0_0_0_8px_light-dark(oklch(0_0_0/0.25),oklch(1_0_0/0.12)),0_40px_70px_-24px_oklch(0.2_0.03_200/0.45)]' : 'shadow-3',
            )}
            style={{ transition: still ? undefined : 'box-shadow 300ms ease, background-color 400ms ease' }}
          >
            {/* The message list: only on a wide screen, and it folds away as the window narrows. */}
            <motion.div
              initial={false}
              animate={{ width: list ? 248 : 0, opacity: list ? 1 : 0 }}
              transition={travel}
              aria-hidden={!list}
              className="shrink-0 overflow-hidden border-r border-line bg-sunken"
            >
              <Inbox sender={sender} subject={subject} preview={preview} time={time} others={others} />
            </motion.div>

            <div className="flex min-w-0 flex-1 flex-col">
              <AnimatePresence initial={false}>
                {phone && (
                  <motion.div
                    key="bar"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1, transition: { ...travel, opacity: { ...enter, delay: still ? 0 : 0.2 } } }}
                    exit={{ height: 0, opacity: 0, transition: { ...travel, opacity: exit } }}
                    className="shrink-0 overflow-hidden"
                  >
                    <PhoneBar />
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                tabIndex={0}
                aria-label="The email"
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-offset-[-3px] [scrollbar-width:none]"
              >
                <Head sender={sender} subject={subject} to={to} time={time} phone={phone} room={room} />
                <div className={cn('@container/mail bg-sunken shadow-[inset_0_1px_0_var(--line)]', phone ? 'px-2.5 pt-2.5 pb-8' : 'px-3 pt-4 pb-8 sm:px-8 sm:pt-8')}>{children}</div>
              </div>
            </div>

            <AnimatePresence>
              {phone && banner && ping > 0 && <Banner key={ping} sender={sender} subject={subject} preview={preview} still={still} />}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-3.5 flex justify-center sm:bottom-4">
        <div className="flex items-center gap-2">
          <Seg id={`${id}-view`} label="Preview on" options={[{ label: 'Desktop', icon: Monitor, on: !phone }, { label: 'Phone', icon: Smartphone, on: phone }]} onPick={(i) => pick(i === 1)} />
          <Seg id={`${id}-theme`} label="Mail app theme" bare options={[{ label: 'Light', icon: Sun, on: theme === 'light' }, { label: 'Dark', icon: Moon, on: theme === 'dark' }]} onPick={(i) => paint(i ? 'dark' : 'light')} />
        </div>
      </div>
      {region}
    </section>
  )
}

/* ---------- Pieces of the client ---------- */

function Inbox({ sender, subject, preview, time, others }: { sender: Sender; subject: string; preview: string; time: string; others: OtherMail[] }) {
  const rows = [{ from: sender.name, subject, preview, time, mine: true }, ...others.map((o) => ({ ...o, mine: false }))]
  return (
    <div className="w-[248px] p-2">
      <p className="flex items-baseline justify-between px-2.5 pt-2 pb-2.5 text-[13px]">
        <span className="font-semibold">Inbox</span>
        <span className="nums text-[12px] text-ink-3">{rows.length} new</span>
      </p>
      <ul className="space-y-0.5">
        {rows.map((r) => (
          <li
            key={r.subject}
            className={cn('relative rounded-[10px] py-2 pr-2.5 pl-4', r.mine ? 'bg-surface shadow-1' : '')}
          >
            {r.mine && <span aria-hidden className="absolute top-[14px] left-[6px] size-1.5 rounded-full bg-[var(--m)]" />}
            <p className="flex items-baseline gap-2 text-[12.5px] leading-[18px]">
              <span className={cn('min-w-0 flex-1 truncate', r.mine ? 'font-semibold text-ink' : 'text-ink-2')}>{r.from}</span>
              <span className="nums shrink-0 text-[11.5px] text-ink-3">{r.time}</span>
            </p>
            <p className={cn('truncate text-[12.5px] leading-[18px]', r.mine ? 'font-medium text-ink' : 'text-ink-2')}>{r.subject}</p>
            <p className="line-clamp-2 text-[12px] leading-[17px] text-ink-3">{r.preview}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Head({ sender, subject, to, time, phone, room }: { sender: Sender; subject: string; to: string; time: string; phone: boolean; room: number }) {
  return (
    <div className={cn('px-4 sm:px-6', phone ? 'pt-2 pb-4' : 'pt-5 pb-5 sm:pt-6')}>
      <h3 className="text-[17px] leading-6 font-semibold tracking-[-0.012em] text-pretty sm:text-[18px]">{subject}</h3>
      <div className="mt-3 flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--m-soft)]">{sender.mark}</span>
        <div className="min-w-0 flex-1 text-[13px] leading-[18px]">
          <p className="flex items-baseline gap-2">
            <span className="truncate font-medium">{sender.name}</span>
            <span className="nums ml-auto shrink-0 text-[12px] text-ink-3">{time}</span>
          </p>
          <p className="truncate text-ink-3">{sender.address}<span className={phone || room < 560 ? 'hidden' : ''}> · to {to}</span></p>
        </div>
      </div>
    </div>
  )
}

function PhoneBar() {
  return (
    <div className="px-6 pt-3.5">
      <div className="flex items-center justify-between text-[13px] font-semibold">
        <span className="nums">9:41</span>
        <span aria-hidden className="h-[22px] w-[78px] rounded-full bg-[light-dark(oklch(0.2_0_0),oklch(0.08_0_0))]" />
        <span aria-hidden className="relative h-[11px] w-[22px] rounded-[3.5px] border border-ink/40 p-[1.5px]"><span className="block h-full w-3/4 rounded-[1.5px] bg-ink" /></span>
      </div>
      <p className="-ml-1.5 flex items-center pt-3 text-[14px] text-[var(--m)]"><ChevronLeft className="size-5" strokeWidth={2.2} aria-hidden />Inbox</p>
    </div>
  )
}

/** The lock-screen style banner: the subject and preview are often all anyone reads, so it shows what they'll see. */
function Banner({ sender, subject, preview, still }: { sender: Sender; subject: string; preview: string; still: boolean }) {
  const [shown, setShown] = useState(true)
  useEffect(() => { const t = setTimeout(() => setShown(false), 3600); return () => clearTimeout(t) }, [])
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          initial={still ? { opacity: 0 } : { y: -90, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1, transition: still ? { duration: 0.2 } : { type: 'spring', visualDuration: 0.42, bounce: 0.12, delay: 0.45 } }}
          exit={still ? { opacity: 0 } : { y: -90, opacity: 0, transition: { duration: 0.32, ease: [0.4, 0, 0.8, 0.4] } }}
          className="absolute inset-x-2.5 top-11 z-10 flex gap-2.5 rounded-[20px] bg-[light-dark(oklch(0.98_0_0/0.86),oklch(0.3_0_0/0.86))] p-3 shadow-2 backdrop-blur-xl"
          aria-hidden
        >
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-[9px] bg-[var(--m-soft)]">{sender.mark}</span>
          <div className="min-w-0 flex-1 text-[13px] leading-[17px]">
            <p className="flex items-baseline gap-2"><span className="truncate font-semibold">{sender.name}</span><span className="ml-auto shrink-0 text-[11.5px] text-ink-3">now</span></p>
            <p className="truncate font-medium">{subject}</p>
            <p className="line-clamp-2 text-ink-2">{preview}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** A small segmented switch. `bare` shows icons only, with the words kept for screen readers and the tooltip. */
function Seg({ id, label, options, onPick, bare }: { id: string; label: string; options: { label: string; icon: LucideIcon; on: boolean }[]; onPick: (i: number) => void; bare?: boolean }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-full bg-[light-dark(oklch(1_0_0/0.8),oklch(0.26_0_0/0.85))] p-1 shadow-2 backdrop-blur-md">
      {options.map((o, i) => (
        <button
          key={o.label}
          ref={(el) => { refs.current[i] = el }}
          type="button"
          role="radio"
          aria-checked={o.on}
          aria-label={bare ? o.label : undefined}
          title={bare ? o.label : undefined}
          tabIndex={o.on ? 0 : -1}
          onClick={() => onPick(i)}
          onKeyDown={(e) => {
            const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
            if (!by) return
            e.preventDefault()
            const n = (i + by + options.length) % options.length
            onPick(n)
            refs.current[n]?.focus()
          }}
          className={cn(
            'press relative flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-colors duration-150',
            bare ? 'w-9' : 'px-3.5',
            o.on ? 'text-ink' : 'text-ink-2 hover:text-ink',
          )}
        >
          {o.on && <motion.span layoutId={`${id}-pill`} transition={{ type: 'spring', visualDuration: 0.26, bounce: 0 }} className="absolute inset-0 rounded-full bg-surface shadow-1" />}
          <o.icon aria-hidden className="relative size-4" strokeWidth={1.9} />
          {!bare && <span className="relative">{o.label}</span>}
        </button>
      ))}
    </div>
  )
}

/* ---------- Building blocks for the email itself ---------- */

/** The email's own canvas, at the width most templates use. */
export function MailBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[560px] rounded-[16px] bg-surface px-5 py-7 shadow-1 @[480px]/mail:px-10 @[480px]/mail:py-10', className)}>{children}</div>
}

/** One button, in the brand color. Emails get one. */
export function MailButton({ children, href = '#' }: { children: ReactNode; href?: string }) {
  return (
    <a
      href={href}
      onClick={(e) => e.preventDefault()}
      className="press inline-flex h-11 items-center justify-center rounded-[11px] bg-[var(--m)] px-5 text-[14.5px] font-medium text-[var(--m-ink)] shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_1px_2px_oklch(0_0_0/0.12)] transition-[filter] duration-150 hover:brightness-[1.06]"
    >
      {children}
    </a>
  )
}

/** Small print at the bottom: who sent it, why, and how to stop it if it's the kind you can stop. */
export function MailFoot({ children }: { children: ReactNode }) {
  return <div className="mx-auto mt-5 max-w-[560px] space-y-1 px-5 text-center text-[12px] leading-[18px] text-ink-3 text-pretty @[480px]/mail:px-10">{children}</div>
}

/** The product's name and mark, top left of the email. */
export function MailBrand({ mark, name }: { mark: ReactNode; name: string }) {
  return <p className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em]"><span className="grid size-6 place-items-center">{mark}</span>{name}</p>
}
