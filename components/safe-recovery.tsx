'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Copy, Download, Printer } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type Kept = 'manager' | 'printed' | 'file'
type Props = {
  service: string
  account: string
  codes: string[]
  /** The date printed on the slip, already formatted. */
  date: string
  /** Called with where they said they kept them, so you can remind them later. */
  onDone?: (kept: Kept) => void
}

const places: { id: Kept; label: string }[] = [
  { id: 'manager', label: 'Password manager' },
  { id: 'printed', label: 'Printed' },
  { id: 'file', label: 'On my computer' },
]

/**
 * Recovery codes on a paper slip that folds itself away once you’ve saved it somewhere. The part the usual
 * versions leave out: it asks where you put them, already guessed from what you pressed, so months later,
 * when you’ve lost your phone, the sign-in page can say “you kept these in your password manager”.
 */
export function SafeRecovery({ service, account, codes, date, onDone }: Props) {
  const [saved, setSaved] = useState<Kept | null>(null)
  const [kept, setKept] = useState<Kept>('file')
  const [done, setDone] = useState(false)
  const [copied, setCopied] = useState(false)
  const id = useId()
  const [say, region] = useAnnouncer()
  const still = useStill()
  const radios = useRef<(HTMLButtonElement | null)[]>([])
  const text = `${service} recovery codes for ${account}\n${date}\n\nEach code works once.\n\n${codes.map((c, i) => `${String(i + 1).padStart(2, ' ')}. ${c}`).join('\n')}\n`

  const keep = (how: Kept, words: string) => { setSaved(how); setKept(how); say(`${words}. Where did you keep them?`) }
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${service.toLowerCase()}-recovery-codes.txt` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    keep('file', 'Downloaded')
  }
  const copy = async () => {
    await navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(true); setTimeout(() => setCopied(false), 1600)
    keep('manager', 'Copied')
  }
  const print = () => {
    /* Prints just the slip, not the page around it. */
    const f = Object.assign(document.createElement('iframe'), { style: 'position:fixed;width:0;height:0;border:0' })
    document.body.append(f)
    const d = f.contentDocument!
    d.body.innerHTML = `<pre style="font:15px/1.7 ui-sans-serif,system-ui;padding:40px"></pre>`
    d.querySelector('pre')!.textContent = text
    f.contentWindow?.print()
    setTimeout(() => f.remove(), 1000)
    keep('printed', 'Sent to the printer')
  }
  const finish = () => { setDone(true); onDone?.(kept); say('Recovery codes saved') }

  const title = done ? 'Kept safe' : saved ? 'Where did you keep them?' : 'Keep these somewhere safe'
  const line = done
    ? `If you ever lose your phone, we’ll remind you ${kept === 'manager' ? 'they’re in your password manager' : kept === 'printed' ? 'that you printed them' : 'they’re in a file on your computer'}.`
    : saved ? 'We’ll remind you if you ever need one. It saves a search at the worst moment.'
    : 'If you lose your phone, one of these gets you back in. Each code works once.'

  return (
    <Kit>
      <section aria-labelledby={`${id}-title`} className="grid w-full max-w-[920px] grid-cols-1 gap-2 rounded-[28px] bg-surface p-2.5 shadow-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-3">
        <div className="order-2 flex min-w-0 flex-col px-4 pt-3 pb-4 sm:px-6 md:order-1 md:py-8 md:pr-4 md:pl-7">
          <p className="text-[13px] text-ink-2">Recovery codes<span className="text-ink-3"> · {account}</span></p>
          <h2 id={`${id}-title`} className="mt-1.5 text-[clamp(26px,3.3vw,34px)] leading-[1.08] font-semibold tracking-[-0.026em] text-balance"><Swap id={title}>{title}</Swap></h2>
          <p className="mt-3 min-h-[66px] max-w-[40ch] text-[14.5px] leading-[22px] text-pretty text-ink-2"><Swap id={line}>{line}</Swap></p>

          <div className="mt-6 grid md:mt-auto">
            <AnimatePresence initial={false} mode="popLayout">
              {!saved ? (
                <motion.div key="save" className="grid grid-cols-2 gap-2 [grid-area:1/1] sm:flex sm:flex-wrap sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                  <Button variant="solid" onClick={download} className="col-span-2 h-11 rounded-xl px-5 text-[14px]"><Download className="size-4" />Download</Button>
                  <Button onClick={copy} className="h-11 rounded-xl px-4 text-[14px]"><Swap id={copied ? 'y' : 'n'}>{copied ? <span className="flex items-center gap-1.5"><Check className="size-4" />Copied</span> : <span className="flex items-center gap-1.5"><Copy className="size-4" />Copy</span>}</Swap></Button>
                  <Button onClick={print} className="h-11 rounded-xl px-4 text-[14px]"><Printer className="size-4" />Print</Button>
                </motion.div>
              ) : !done ? (
                <motion.div key="where" className="[grid-area:1/1]" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { ...enter, delay: 0.35 } }} exit={{ opacity: 0, transition: exit }}>
                  <div role="radiogroup" aria-labelledby={`${id}-title`} className="flex flex-wrap gap-2">
                    {places.map((p, i) => {
                      const on = kept === p.id
                      return (
                        <button
                          key={p.id}
                          ref={(el) => { radios.current[i] = el }}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          tabIndex={on ? 0 : -1}
                          onClick={() => setKept(p.id)}
                          onKeyDown={(e) => {
                            const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
                            if (!d) return
                            e.preventDefault()
                            const n = (i + d + places.length) % places.length
                            setKept(places[n].id); radios.current[n]?.focus()
                          }}
                          className={cn('press flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,box-shadow,color]', on ? 'bg-ink text-surface' : 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] hover:text-ink')}
                        >
                          {on && <Check className="size-3.5" strokeWidth={2.75} />}
                          {p.label}
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-5 flex items-center gap-3">
                    <Button variant="solid" onClick={finish} className="h-11 rounded-xl px-5 text-[14px]">Done</Button>
                    <Button variant="ghost" onClick={() => setSaved(null)} className="h-11 rounded-xl px-3 text-[13.5px]">Save another way</Button>
                  </div>
                </motion.div>
              ) : (
                <motion.p key="done" className="flex items-start gap-2 text-[13.5px] text-ok [grid-area:1/1]" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                  <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />Saved {date}. You can make new ones any time.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        <Slip service={service} account={account} codes={codes} date={date} folded={!!saved} still={still} onOpen={() => { setSaved(null); setDone(false) }} />
      </section>
      {region}
    </Kit>
  )
}

function Slip({ service, account, codes, date, folded, still, onOpen }: { service: string; account: string; codes: string[]; date: string; folded: boolean; still: boolean; onOpen: () => void }) {
  const turn = useMotionValue(0)
  /* The folding half darkens as it stands upright and lightens again as it lies down: light from above. */
  const shade = useTransform(turn, [0, 90, 180], [0, 0.14, 0.04])
  const lift = useTransform(turn, [0, 90, 180], [0, 1, 0])
  const backShade = useTransform(turn, [90, 180], [0.12, 0])
  /* Once it lies flat, the half underneath steps out, so no sliver of it shows at the corners. */
  const under = useTransform(turn, [176, 180], [1, 0])
  useEffect(() => {
    const c = animate(turn, folded ? 180 : 0, still ? { duration: 0 } : { duration: 0.85, ease: [0.55, 0, 0.2, 1], delay: folded ? 0.1 : 0 })
    return () => c.stop()
  }, [folded, still, turn])

  const face = (
    <div className="flex h-full flex-col px-6 pt-6 pb-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold tracking-[-0.01em] text-[oklch(0.25_0.01_70)]">{service}</p>
        <p className="nums text-[12px] text-[oklch(0.5_0.015_70)]">{date}</p>
      </div>
      <p className="mt-0.5 truncate text-[12.5px] text-[oklch(0.5_0.015_70)]">Recovery codes for {account}</p>
      <ol className="mt-5 grid flex-1 grid-cols-2 content-center gap-x-6 gap-y-3">
        {codes.map((c, i) => (
          <li key={c} className="nums flex items-baseline gap-2.5 text-[15px] font-medium tracking-[0.02em] text-[oklch(0.22_0.01_70)]">
            <span className="w-4 text-right text-[11px] font-normal text-[oklch(0.6_0.015_70)]">{i + 1}</span>{c}
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[12px] text-[oklch(0.5_0.015_70)]">Each code works once.</p>
    </div>
  )
  const paper = 'bg-[linear-gradient(170deg,oklch(0.995_0.006_85),oklch(0.975_0.012_80))] dark:bg-[linear-gradient(170deg,oklch(0.95_0.01_85),oklch(0.91_0.014_80))]'

  return (
    <div className="relative order-1 isolate grid min-h-[380px] place-items-center overflow-hidden rounded-[20px] bg-[radial-gradient(130%_100%_at_50%_0%,oklch(0.975_0.022_180),oklch(0.925_0.045_195))] px-5 py-10 md:order-2 md:min-h-[408px] dark:bg-[radial-gradient(130%_100%_at_50%_0%,oklch(0.31_0.04_188),oklch(0.215_0.03_205))]">
      <motion.div
        initial={false}
        animate={{ y: folded ? '25%' : '0%' }}
        transition={still ? { duration: 0 } : { duration: 0.6, ease, delay: folded ? 0.55 : 0 }}
        className="relative h-[320px] w-full max-w-[318px] [perspective:1400px]"
      >
        {/* The shadow under the slip shrinks with it. */}
        <motion.span initial={false} animate={{ height: folded ? '50%' : '100%' }} transition={still ? { duration: 0 } : { duration: 0.85, ease: [0.55, 0, 0.2, 1] }} className="absolute inset-x-0 top-0 h-full rounded-[14px] shadow-[0_0_0_1px_oklch(0.3_0.03_80/0.06),0_2px_5px_-2px_oklch(0.3_0.04_80/0.15),0_28px_56px_-24px_oklch(0.3_0.06_200/0.45)] dark:shadow-[0_0_0_1px_oklch(1_0_0/0.06),0_28px_56px_-20px_oklch(0_0_0/0.7)]" />

        {/* Top half stays put. */}
        <motion.div aria-hidden style={{ opacity: under }} className={cn('absolute inset-0 rounded-[14px] [clip-path:inset(0_0_50%_0)]', paper)}>{face}</motion.div>
        {/* Bottom half folds up over it, around the crease. */}
        <motion.div style={{ rotateX: turn }} className="absolute inset-0 origin-center [transform-style:preserve-3d]">
          <div aria-hidden className={cn('absolute inset-0 rounded-[14px] [backface-visibility:hidden] [clip-path:inset(50%_0_0_0)]', paper)}>
            {face}
            <motion.span style={{ opacity: shade }} className="absolute inset-0 rounded-[14px] bg-[oklch(0.35_0.03_80)]" />
          </div>
          {/* Its back, which ends up on top: plain paper with a label, as you’d write on a folded note. */}
          <div className={cn('absolute inset-x-0 top-1/2 bottom-0 rounded-t-[14px] [backface-visibility:hidden] [transform:rotateX(180deg)]', paper)}>
            <button
              type="button"
              tabIndex={folded ? 0 : -1}
              aria-hidden={!folded}
              onClick={onOpen}
              className="group flex size-full flex-col items-center justify-center gap-1 rounded-t-[14px] text-center"
            >
              <span className="text-[14px] font-semibold tracking-[-0.01em] text-[oklch(0.25_0.01_70)]">{service} recovery codes</span>
              <span className="text-[12.5px] text-[oklch(0.5_0.015_70)]">Kept {date}</span>
              <span className="mt-2 rounded-full px-2.5 py-1 text-[12px] font-medium text-[oklch(0.42_0.06_195)] transition-colors group-hover:bg-[oklch(0.42_0.06_195/0.08)]">Unfold to see them</span>
            </button>
            <motion.span style={{ opacity: backShade }} className="pointer-events-none absolute inset-0 rounded-t-[14px] bg-[oklch(0.35_0.03_80)]" />
          </div>
        </motion.div>
        {/* The crease catches a little light as it turns. */}
        <motion.span style={{ opacity: lift }} className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-[oklch(1_0_0/0.8)]" />
        <ol className="sr-only">{codes.map((c) => <li key={c}>{c}</li>)}</ol>
      </motion.div>
    </div>
  )
}
