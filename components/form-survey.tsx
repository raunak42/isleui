'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowLeft, ArrowRight, Check, Mail, MailX } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { Switch } from './ui/switch'
import { cn } from './lib/cn'
import { ease, enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type Person = { name: string; role: string }
/** Something people can say helped or got in the way, and who looks after it. */
export type Topic = { id: string; label: string; /** How it reads in a sentence, like “The phone editor”. */ about?: string; owner?: Person; doing?: string }
type Props = {
  product: string
  /** The person who reads every answer. */
  reader: Person
  /** Their email, shown when they can reply. */
  you: { name: string; email: string }
  /** Five words from worst to best. */
  scale: [string, string, string, string, string]
  topics: Topic[]
  /** When the reader usually replies by, like “Wednesday”. */
  replyBy: string
  onSend?: (answers: { rating: number; topics: string[]; note: string; reply: boolean }) => void
}

/**
 * Three short questions, then a thank-you that tells the truth: who has your answers now, who they go to
 * next, and whether anyone will write back. Your answers fold into a note and land with the person reading them.
 */
export function FormSurvey({ product, reader, you, scale, topics, replyBy, onSend }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState(1)
  const [rating, setRating] = useState<number | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [reply, setReply] = useState(true)
  const [wrong, setWrong] = useState('')
  const [sent, setSent] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  const thanks = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const t = setTimeout(() => (sent ? thanks : head).current?.focus({ preventScroll: true }), still ? 0 : 260)
    return () => clearTimeout(t)
  }, [step, sent, still])

  const low = (rating ?? 3) <= 2
  const questions = [
    `How has ${product} been this week?`,
    low ? 'What got in the way?' : 'What helped most?',
    `Anything you’d like ${reader.name.split(' ')[0]} to know?`,
  ]
  const go = (to: number) => { setDir(to > step ? 1 : -1); setStep(to); setWrong(''); say(`Question ${to + 1} of 3. ${questions[to]}`) }
  const next = () => {
    if (step === 0 && rating === null) { setWrong('Pick whichever is closest. There’s no wrong answer.'); say('Pick whichever is closest. There’s no wrong answer.'); return }
    if (step < 2) return go(step + 1)
    setSent(true)
    onSend?.({ rating: rating!, topics: picked, note, reply })
    say(`Sent. Thank you, ${you.name.split(' ')[0]}. ${reader.name} has your note.`)
  }

  const chosen = topics.filter((t) => picked.includes(t.id))
  /* One row per person the answers go on to, with everything of theirs you mentioned. */
  const owners = [...chosen.reduce((m, t) => (t.owner ? m.set(t.owner.name, [...(m.get(t.owner.name) ?? []), t]) : m), new Map<string, Topic[]>()).values()]
  const named = (ts: Topic[]) => { const n = ts.map((t, k) => (k ? (t.about ?? t.label).toLowerCase() : t.about ?? t.label)); return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] }
  const first = reader.name.split(' ')[0]
  const quote = note.trim() || `${scale[rating ?? 2]}${chosen.length ? ` · ${chosen.map((t) => t.label.toLowerCase()).join(', ')}` : ''}`

  return (
    <Kit>
      <section aria-label={`${product} survey`} className="mx-auto w-full max-w-[480px] px-1">
        <LayoutGroup id={id}>
          <AnimatePresence mode="popLayout" initial={false}>
            {!sent ? (
              <motion.div
                key="ask"
                layoutId="note"
                exit={{ opacity: 0, transition: { duration: still ? 0 : 0.14 } }}
                transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.55, bounce: 0.08 }}
                className="overflow-hidden bg-raised shadow-2"
                style={{ borderRadius: 18 }}
              >
                <motion.div exit={{ opacity: 0, transition: { duration: 0.12 } }} className="px-6 pt-6 pb-5 sm:px-8 sm:pt-7">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13px] text-ink-3">{product} · three quick questions</span>
                    <span className="flex gap-1" aria-hidden>
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="h-1 w-5 overflow-hidden rounded-full bg-line-2">
                          <motion.span className="block h-full rounded-full bg-ink" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} style={{ originX: 0 }} transition={{ duration: 0.35, ease }} />
                        </span>
                      ))}
                    </span>
                  </div>

                  <div className="relative mt-5 min-h-[204px]">
                    <AnimatePresence mode="popLayout" initial={false} custom={dir}>
                      <motion.div
                        key={step}
                        custom={dir}
                        initial={still ? { opacity: 0 } : { opacity: 0, x: dir * 24 }}
                        animate={{ opacity: 1, x: 0, transition: { ...enter, duration: 0.26 } }}
                        exit={still ? { opacity: 0, transition: exit } : { opacity: 0, x: dir * -24, transition: { ...exit, duration: 0.16 } }}
                      >
                        <h3 ref={head} tabIndex={-1} className="text-balance text-[23px] leading-[29px] font-semibold tracking-[-0.016em] text-ink outline-none">{questions[step]}</h3>
                        {step === 0 && <Scale words={scale} value={rating} onChange={(v) => { setRating(v); setWrong('') }} label={questions[0]} />}
                        {step === 1 && (
                          <div className="mt-5">
                            <p className="mb-3 text-[13px] text-ink-3">Pick any, or skip this one.</p>
                            <div className="flex flex-wrap gap-2" role="group" aria-label={questions[1]}>
                              {topics.map((t) => {
                                const on = picked.includes(t.id)
                                return (
                                  <button
                                    key={t.id}
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t.id) : [...p, t.id]))}
                                    className={cn('press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium', on ? 'bg-ink text-surface' : 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-hover hover:text-ink')}
                                  >
                                    <span className={cn('grid overflow-hidden transition-[width,opacity] duration-200 ease-out', on ? 'w-3.5 opacity-100' : 'w-0 opacity-0')} aria-hidden><Check className="size-3.5" strokeWidth={2.4} /></span>
                                    {t.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        )}
                        {step === 2 && (
                          <div className="mt-5">
                            <textarea
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              rows={4}
                              aria-label={questions[2]}
                              placeholder={low ? 'What happened, in your own words' : 'What you’d like more of'}
                              className="block w-full resize-none rounded-xl bg-sunken px-3.5 py-3 text-[14px] leading-[21px] text-ink shadow-[inset_0_0_0_1px_var(--line)] outline-none transition-shadow focus:shadow-[inset_0_0_0_1.5px_var(--ink)]"
                            />
                            <label className="mt-3.5 flex cursor-pointer items-center justify-between gap-3 text-[13.5px] text-ink-2">
                              <span>{first} can write back to me</span>
                              <Switch on={reply} onChange={setReply} label={`${first} can write back to me`} />
                            </label>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  <AnimatePresence initial={false}>
                    {wrong && <Fold key="w"><p role="alert" className="pb-1 text-[13px] text-bad">{wrong}</p></Fold>}
                  </AnimatePresence>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <Button variant="ghost" onClick={() => go(step - 1)} className={cn('-ml-2', step === 0 && 'invisible')} aria-hidden={step === 0 || undefined} tabIndex={step === 0 ? -1 : 0}>
                      <ArrowLeft className="size-3.5" aria-hidden /> Back
                    </Button>
                    <Button variant="solid" onClick={next} className="min-w-[104px]">
                      <Swap id={step === 2 ? 'send' : step === 1 && !picked.length ? 'skip' : 'next'} align="center">
                        {step === 2 ? `Send to ${first}` : <span className="inline-flex items-center gap-1.5">{step === 1 && !picked.length ? 'Skip' : 'Next'} <ArrowRight className="size-3.5" aria-hidden /></span>}
                      </Swap>
                    </Button>
                  </div>
                </motion.div>
              </motion.div>
            ) : (
              <motion.div key="thanks" className="px-1 pt-2" initial={false}>
                <motion.h3
                  ref={thanks}
                  tabIndex={-1}
                  initial={still ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease, delay: 0.15 }}
                  className="text-[30px] leading-9 font-semibold tracking-[-0.022em] text-ink outline-none"
                >
                  Thank you, {you.name.split(' ')[0]}.
                </motion.h3>
                <motion.p initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.25 }} className="mt-2 text-[14px] leading-[21px] text-ink-2">
                  Here’s what happens to what you said.
                </motion.p>

                <ol className="mt-7">
                  <Step i={0} still={still} last={false} mark={<Avatar name={reader.name} size={32} />} title={`${first} has it`} when="Just now" held={<>
                    {/* The survey card itself shrinks into this note and lands here. */}
                    <motion.div
                      layoutId="note"
                      transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.55, bounce: 0.08 }}
                      className="mt-2.5 bg-raised shadow-2"
                      style={{ borderRadius: 10 }}
                    >
                      {/* `layout` keeps the words their real size while the card around them shrinks. */}
                      <motion.p layout initial={still ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ opacity: { duration: 0.2, delay: 0.06 } }} className="px-3.5 py-2.5 text-[13.5px] leading-5 text-ink">
                        <span className="line-clamp-3">“{quote}”</span>
                      </motion.p>
                    </motion.div>
                  </>}>
                    <span className="text-ink-3">{reader.role}. {first} reads every one.</span>
                  </Step>
                  {owners.map((ts, k) => {
                    const o = ts[0].owner!
                    return (
                      <Step key={o.name} i={k + 1} still={still} last={false} mark={<Avatar name={o.name} size={32} />} title={`${named(ts)} ${ts.length > 1 ? 'go' : 'goes'} to ${o.name.split(' ')[0]}`} when="Monday">
                        <span className="text-ink-3">{ts.map((t) => t.doing).filter(Boolean).join(' ') || `${o.role}.`}</span>
                      </Step>
                    )
                  })}
                  <Step
                    i={owners.length + 1}
                    still={still}
                    last
                    mark={<span className="grid size-8 place-items-center rounded-full bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">{reply ? <Mail className="size-4" aria-hidden /> : <MailX className="size-4" aria-hidden />}</span>}
                    title={reply ? `${first} writes back` : 'No reply, as you asked'}
                    when={reply ? `By ${replyBy}` : ''}
                  >
                    <span className="text-ink-3">{reply ? <>To <span className="text-ink-2">{you.email}</span>, from a real inbox you can answer.</> : `You can still write to ${first} any time from Help.`}</span>
                  </Step>
                </ol>
              </motion.div>
            )}
          </AnimatePresence>
        </LayoutGroup>
        {region}
      </section>
    </Kit>
  )
}

/**
 * One row of what happens next. Rows arrive one after another, once the note has landed. The note itself
 * (`held`) is never faded: it's the survey card, still visible, on its way into this row.
 */
function Step({ i, still, last, mark, title, when, children, held }: { i: number; still: boolean; last: boolean; mark: ReactNode; title: string; when: string; children: ReactNode; held?: ReactNode }) {
  const fade = still ? {} : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { ...move, delay: 0.3 + i * 0.14 } }
  return (
    <li className="relative flex gap-3.5 pb-6 last:pb-0">
      {!last && <motion.span {...(still ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.4, delay: 0.45 + i * 0.14 } })} aria-hidden className="absolute top-10 bottom-1.5 left-4 w-px -translate-x-1/2 bg-line-2" />}
      <motion.span {...fade} className="relative shrink-0">{mark}</motion.span>
      <div className="min-w-0 flex-1 pt-[5px]">
        <motion.div {...fade}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[14.5px] leading-[21px] font-medium text-ink">{title}</span>
            {when && <span className="shrink-0 nums text-[12.5px] text-ink-3">{when}</span>}
          </div>
          <div className="mt-0.5 text-[13.5px] leading-5">{children}</div>
        </motion.div>
        {held}
      </div>
    </li>
  )
}

/* A weather of moods, from rain to sun. Each word keeps its own color, so the scale reads without numbers. */
const MOODS = [
  { dot: 'oklch(0.66 0.045 250)', soft: 'oklch(0.94 0.018 250)', deep: 'oklch(0.4 0.05 250)', night: 'oklch(0.33 0.035 250)' },
  { dot: 'oklch(0.7 0.045 220)', soft: 'oklch(0.945 0.02 220)', deep: 'oklch(0.4 0.05 222)', night: 'oklch(0.33 0.035 220)' },
  { dot: 'oklch(0.72 0.07 160)', soft: 'oklch(0.95 0.03 160)', deep: 'oklch(0.38 0.06 160)', night: 'oklch(0.33 0.045 160)' },
  { dot: 'oklch(0.72 0.085 185)', soft: 'oklch(0.95 0.035 185)', deep: 'oklch(0.38 0.065 188)', night: 'oklch(0.34 0.05 185)' },
  { dot: 'oklch(0.79 0.11 75)', soft: 'oklch(0.96 0.04 80)', deep: 'oklch(0.42 0.08 60)', night: 'oklch(0.36 0.055 70)' },
]

/** Five words in a row. Arrow keys move along it, and the number keys pick directly. */
function Scale({ words, value, onChange, label }: { words: string[]; value: number | null; onChange: (v: number) => void; label: string }) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="mt-6 grid grid-cols-5 gap-1.5 sm:gap-2"
      onKeyDown={(e) => { const n = +e.key; if (n >= 1 && n <= 5) { e.preventDefault(); onChange(n - 1); e.currentTarget.querySelectorAll('input')[n - 1]?.focus() } }}
    >
      {words.map((w, i) => {
        const on = value === i, m = MOODS[i]
        return (
          <label
            key={w}
            style={{ '--mood': m.dot, '--mood-soft': m.soft, '--mood-deep': m.deep, '--mood-night': m.night } as React.CSSProperties}
            className={cn(
              'press group/m relative flex h-[104px] cursor-pointer flex-col items-center justify-between rounded-[14px] px-1 pt-5 pb-3.5 text-center transition-[background-color,box-shadow,color] duration-300 [--press-to:0.96] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
              on
                ? 'bg-[var(--mood-soft)] text-[var(--mood-deep)] shadow-[inset_0_0_0_1.5px_var(--mood)] dark:bg-[var(--mood-night)] dark:text-ink'
                : 'bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] hover:text-ink',
            )}
          >
            <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onChange(i)} />
            {/* The drop of color swells when it's yours, with a soft halo like light through water. */}
            <span aria-hidden className="relative grid size-8 place-items-center">
              <span className={cn('absolute inset-0 rounded-full bg-[var(--mood)] opacity-0 blur-[6px] transition-opacity duration-300', on && 'opacity-45')} />
              <span className={cn('relative rounded-full bg-[var(--mood)] shadow-[inset_0_-2px_4px_oklch(0_0_0/0.12),inset_0_2px_3px_oklch(1_0_0/0.45)] transition-[width,height] duration-300 ease-out', on ? 'size-7' : 'size-4 group-hover/m:size-5')} />
            </span>
            <span className="text-[12.5px] leading-4 font-medium text-balance">{w}</span>
          </label>
        )
      })}
    </div>
  )
}
