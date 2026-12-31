'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Download, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Fold } from './ui/fold'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { Switch } from './ui/switch'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { money } from './lib/format'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Question = { q: string; a: string; /** The real thing, where there is one. */ show?: ReactNode }
type Props = {
  eyebrow: string
  title: string
  line: string
  questions: Question[]
  /** Someone real to ask when the answers run out. */
  person: { name: string; note: string; action: { label: string; href: string } }
}

/**
 * An FAQ that shows instead of tells. Where an answer can be proved on the spot, it comes with a small working
 * copy of the real thing: flip the switch and see what your partner sees, press cancel and see what happens,
 * download the export. Answers you can check are the only kind people believe.
 */
export function SectionFaq({ eyebrow, title, line, questions, person }: Props) {
  const id = useId()
  const [open, setOpen] = useState<Set<number>>(() => new Set([0]))
  const toggle = (i: number) => setOpen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="relative isolate overflow-x-clip bg-bg text-ink [--aqua:oklch(0.6_0.085_192)] [--aqua-soft:oklch(0.95_0.025_195)] dark:[--aqua:oklch(0.72_0.08_190)] dark:[--aqua-soft:oklch(0.3_0.035_200)]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-x-16 gap-y-12 px-8 py-28 max-lg:grid-cols-1 max-sm:px-5 max-sm:py-20 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-24 lg:self-start lg:pt-5">
            <p className="text-[15px] font-medium text-ink-3">{eyebrow}</p>
            <h2 id={`${id}-h`} className="mt-4 text-[clamp(36px,4.4vw,58px)] leading-[1.04] font-bold tracking-[-0.035em] text-balance">{title}</h2>
            <p className="mt-5 max-w-[38ch] text-[17px] leading-7 text-pretty text-ink-2">{line}</p>
            <div className="mt-10 flex items-start gap-3.5 max-lg:max-w-[460px]">
              <Avatar name={person.name} size={44} className="mt-0.5" />
              <div>
                <p className="text-[15px] leading-[22px] text-pretty text-ink-2"><span className="font-semibold text-ink">{person.name}.</span> {person.note}</p>
                <a href={person.action.href} className="mt-1.5 inline-flex rounded-md text-[15px] font-medium underline decoration-line-2 underline-offset-4 transition-colors hover:decoration-ink-3">{person.action.label}</a>
              </div>
            </div>
          </div>

          <ul className="min-w-0">
            {questions.map((item, i) => {
              const on = open.has(i)
              return (
                <li key={item.q} className="border-b border-line first:border-t">
                  <h3>
                    <button
                      type="button"
                      id={`${id}-q${i}`}
                      aria-expanded={on}
                      aria-controls={`${id}-a${i}`}
                      onClick={() => toggle(i)}
                      className="group flex w-full items-center justify-between gap-6 rounded-lg py-6 text-left focus-visible:outline-offset-[-2px] max-sm:py-5"
                    >
                      <span className="flex items-center gap-3">
                        <span className="text-[20px] leading-7 font-semibold tracking-[-0.015em] text-pretty max-sm:text-[18px] max-sm:leading-[26px]">{item.q}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        {item.show && <span className={cn('rounded-full bg-[var(--aqua-soft)] px-2.5 py-1 text-[12.5px] font-medium text-[var(--aqua)] transition-opacity duration-200 max-sm:hidden', on && 'opacity-0')}>Try it</span>}
                        <span className={cn('grid size-8 place-items-center rounded-full transition-[background-color,rotate] duration-300 ease-[var(--ease-out)]', on ? 'rotate-45 bg-ink text-surface' : 'bg-press text-ink group-hover:bg-line-2')}>
                          <Plus aria-hidden className="size-4" strokeWidth={2.25} />
                        </span>
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {on && (
                      <Fold bleed>
                        <div id={`${id}-a${i}`} role="region" aria-labelledby={`${id}-q${i}`} className="pb-7">
                          <p className="max-w-[60ch] text-[16px] leading-[26px] text-pretty text-ink-2">{item.a}</p>
                          {item.show && <div className="mt-5">{item.show}</div>}
                        </div>
                      </Fold>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </div>
      </section>
    </Kit>
  )
}

const Panel = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn('rounded-2xl bg-sunken p-2 shadow-[inset_0_0_0_1px_var(--line)]', className)}>{children}</div>

/** Each account is shared or just yours. The other person's view frosts over what they can't see. */
export function ShareProof({ you, partner, accounts }: { you: string; partner: string; accounts: { name: string; balance: number; shared: boolean }[] }) {
  const [shared, setShared] = useState(() => accounts.map((a) => a.shared))
  const [say, region] = useAnnouncer()
  return (
    <Panel className="grid grid-cols-2 gap-2 max-sm:grid-cols-1">
      <div className="rounded-xl bg-surface p-4 shadow-1">
        <p className="flex items-center gap-2 text-[13px] font-medium text-ink-3"><Avatar name={you} size={20} />What you see</p>
        <ul className="mt-3 space-y-1">
          {accounts.map((a, i) => (
            <li key={a.name} className="flex items-center gap-3 rounded-lg py-1.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{a.name}</span>
                <span className="nums block text-[13px] text-ink-3">{money(a.balance)}</span>
              </span>
              <span className={cn('text-[12.5px] transition-colors sm:max-xl:hidden', shared[i] ? 'text-ink-2' : 'text-ink-3')}>{shared[i] ? 'Shared' : 'Just you'}</span>
              <Switch on={shared[i]} label={`Share ${a.name} with ${partner}`} onChange={(v) => { setShared((s) => s.map((x, k) => (k === i ? v : x))); say(v ? `${partner} can now see ${a.name}` : `${a.name} is hidden from ${partner}`) }} />
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-surface p-4 shadow-1">
        <p className="flex items-center gap-2 text-[13px] font-medium text-ink-3"><Avatar name={partner} size={20} />What {partner} sees</p>
        <ul className="mt-3 space-y-1">
          {accounts.map((a, i) => (
            <li key={a.name} className="relative rounded-lg py-1.5">
              <span aria-hidden={!shared[i]} className={cn('block px-0.5 transition-opacity duration-500', !shared[i] && 'select-none')}>
                <span className="block truncate text-[14px] font-medium">{a.name}</span>
                <span className="nums block text-[13px] text-ink-3">{money(a.balance)}</span>
              </span>
              {/* Frosted glass slides over what Sam isn't allowed to see. */}
              <span className={cn('absolute -inset-x-1.5 inset-y-0.5 flex items-center rounded-[10px] bg-[oklch(0.985_0.006_200/0.55)] pl-3 shadow-[inset_0_1px_0_oklch(1_0_0/0.9),inset_0_0_0_1px_oklch(1_0_0/0.6),0_1px_2px_oklch(0.25_0.03_210/0.08),0_6px_16px_-8px_oklch(0.25_0.03_210/0.25)] backdrop-blur-[7px] backdrop-saturate-150 transition-[opacity,clip-path] duration-500 ease-[var(--ease-out)] dark:bg-[oklch(0.32_0.012_210/0.5)] dark:shadow-[inset_0_1px_0_oklch(1_0_0/0.12),inset_0_0_0_1px_oklch(1_0_0/0.07),0_8px_18px_-8px_oklch(0_0_0/0.6)]', shared[i] ? 'pointer-events-none opacity-0 [clip-path:inset(0_0_0_100%_round_10px)]' : 'opacity-100 [clip-path:inset(0_0_0_0_round_10px)]')}>
                <span className="rounded-full bg-[var(--aqua-soft)] px-2.5 py-1 text-[12.5px] font-medium text-[var(--aqua)]">Private to {you}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      {region}
    </Panel>
  )
}

/** A working copy of the cancel button, so nobody has to wonder what it does. */
export function CancelProof({ plan, price, renews }: { plan: string; price: string; renews: string }) {
  const [gone, setGone] = useState(false)
  const [say, region] = useAnnouncer()
  return (
    <Panel>
      <div className="flex items-center justify-between gap-4 rounded-xl bg-surface p-4 shadow-1 max-sm:flex-col max-sm:items-start">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            {plan}
            <Swap id={gone ? 'g' : 'a'}><span className={cn('rounded-full px-2 py-0.5 text-[12px] font-medium', gone ? 'bg-press text-ink-2' : 'bg-ok-soft text-ok')}>{gone ? 'Canceled' : 'Active'}</span></Swap>
          </p>
          <div className="mt-0.5 min-h-[40px] text-[14px] leading-5 text-ink-2">
            <Swap id={gone ? 'g' : 'a'}>
              {gone ? <span>You keep everything until {renews}.<br className="max-sm:hidden" /> You won’t be charged again.</span> : <span>{price} · Renews {renews}</span>}
            </Swap>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setGone(!gone); say(gone ? 'Plan resumed.' : `Canceled. You keep everything until ${renews}.`) }}
          className={cn('press inline-flex h-9 shrink-0 items-center rounded-lg px-3.5 text-[14px] font-medium', gone ? 'bg-ink text-surface hover:bg-ink/88' : 'bg-bad-soft text-bad hover:bg-[color-mix(in_oklab,var(--bad-soft),var(--bad)_8%)]')}
        >
          <Labels on={gone ? 'u' : 'c'} items={[['c', 'Cancel plan'], ['u', 'Undo']]} />
        </button>
      </div>
      {region}
    </Panel>
  )
}

/** Where every dollar comes from. The bars fill when the answer opens. */
export function MoneyProof({ sources }: { sources: { name: string; share: number }[] }) {
  const still = useStill()
  const [shown, setShown] = useState(still)
  useEffect(() => { const t = setTimeout(() => setShown(true), 180); return () => clearTimeout(t) }, [])
  return (
    <Panel>
      <ul className="space-y-1 rounded-xl bg-surface p-4 shadow-1">
        {sources.map((s) => (
          <li key={s.name} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_48px] items-center gap-4 py-1.5 max-sm:grid-cols-[minmax(0,1fr)_48px] max-sm:gap-y-1.5">
            <span className={cn('text-[14px]', s.share ? 'font-medium' : 'text-ink-2')}>{s.name}</span>
            <span className="relative h-2.5 overflow-hidden rounded-full bg-press max-sm:order-last max-sm:col-span-2">
              <motion.span
                className="absolute inset-0 origin-left rounded-full bg-[var(--aqua)]"
                initial={false}
                animate={{ scaleX: shown ? s.share / 100 : 0 }}
                transition={{ duration: still ? 0 : 0.9, ease, delay: 0.05 }}
              />
            </span>
            <RollingNumber value={`${shown ? s.share : 0}%`} className={cn('justify-self-end text-[14px]', s.share ? 'font-semibold' : 'text-ink-3')} />
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** A real export: it builds the file in the browser and downloads it. */
export function ExportProof({ file, rows }: { file: string; rows: string[][] }) {
  const [state, setState] = useState<'ready' | 'making' | 'done'>('ready')
  const [say, region] = useAnnouncer()
  const still = useStill()
  const t = useRef(0)
  useEffect(() => () => clearTimeout(t.current), [])
  const csv = rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n')
  const size = new Blob([csv]).size
  const go = () => {
    if (state === 'making') return
    setState('making')
    t.current = window.setTimeout(() => {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
      const a = document.createElement('a')
      a.href = url; a.download = file; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setState('done')
      say(`Downloaded ${file}, ${rows.length - 1} transactions.`)
    }, still ? 0 : 900)
  }
  return (
    <Panel>
      <div className="flex items-center justify-between gap-4 rounded-xl bg-surface p-4 shadow-1 max-sm:flex-col max-sm:items-stretch">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="relative grid h-11 w-9 shrink-0 place-items-end overflow-hidden rounded-[6px] bg-[var(--aqua-soft)] pb-1.5 text-[9px] font-bold tracking-[0.04em] text-[var(--aqua)] shadow-[inset_0_0_0_1px_var(--line)] [clip-path:polygon(0_0,calc(100%-10px)_0,100%_10px,100%_100%,0_100%)]">
            <span className="absolute top-0 right-0 size-[10px] rounded-bl-[3px] bg-[color-mix(in_oklab,var(--aqua-soft),var(--aqua)_25%)]" />
            CSV
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-medium">{file}</span>
            <span className="nums block text-[13px] text-ink-3">{rows.length - 1} transactions · {(size / 1024).toFixed(1)} KB</span>
          </span>
        </div>
        <button type="button" onClick={go} aria-disabled={state === 'making'} className="press relative inline-flex h-9 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-lg bg-ink px-3.5 text-[14px] font-medium text-surface hover:bg-ink/88">
          <motion.span aria-hidden className="absolute inset-y-0 left-0 w-full origin-left bg-[oklch(1_0_0/0.16)] dark:bg-[oklch(0_0_0/0.14)]" initial={false} animate={{ scaleX: state === 'making' ? 1 : 0, opacity: state === 'making' ? 1 : 0 }} transition={state === 'making' ? { duration: 0.9, ease: 'linear' } : { duration: 0.2 }} />
          <span className="relative">
            <Labels on={state} items={[['ready', <><Download className="size-4" strokeWidth={2.25} />Download everything</>], ['making', <><Download className="size-4" strokeWidth={2.25} />Packing it up…</>], ['done', <><Check className="size-4" strokeWidth={2.5} />Downloaded</>]]} />
          </span>
        </button>
      </div>
      {region}
    </Panel>
  )
}

/** Every label a button can have, stacked, so it keeps the width of the longest and never jumps. The one going out leaves before the next comes in, so two never show at once. */
function Labels({ on, items }: { on: string; items: [string, ReactNode][] }) {
  return (
    <span className="grid justify-items-center">
      {items.map(([k, node]) => (
        <span key={k} aria-hidden={k !== on} className={cn('[grid-area:1/1] flex items-center gap-2 transition-opacity', k === on ? 'opacity-100 delay-75 duration-150' : 'opacity-0 duration-100')}>{node}</span>
      ))}
    </span>
  )
}
