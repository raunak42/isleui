'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowUp, CornerUpLeft } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type Kind = 'see' | 'eat' | 'walk' | 'rest'
export type Stop = { time: string; title: string; note?: string; kind: Kind; /** Hours it takes, roughly. Sets the bead's size. */ hours: number }
export type Choice = {
  id: string
  label: string
  hint: string
  /** The plan this answer leads to, one list of stops per day. The card previews it as beads. */
  days: Stop[][]
  /** What the assistant says before the plan. */
  intro: string
}
type Props = {
  ask: string
  question: string
  choices: Choice[]
  /** Names the days, in order. */
  dayNames: string[]
  /** Which choice a typed answer is closest to. */
  match: (text: string) => string
  height?: number
}

/* Each kind of stop has its own soft color, like beads on a string: water for sights, petal for food, leaf for walks, sand for rest. */
const tint: Record<Kind, string> = {
  see: 'var(--b-see)',
  eat: 'var(--b-eat)',
  walk: 'var(--b-walk)',
  rest: 'var(--b-rest)',
}
const kindName: Record<Kind, string> = { see: 'Sight', eat: 'Food', walk: 'Walk', rest: 'Rest' }

/**
 * An assistant that asks one question before it plans, as answers you can tap. Each answer shows the shape of the
 * plan it leads to, a string of beads per day, so you can see what "slow" means before you pick it. Pick one and
 * its beads pour down into the plan, each becoming a stop. Usually you only find out what an answer meant after the
 * long reply arrives; here you see it first, and you can change your answer afterwards.
 */
export function TalkClarify({ ask, question, choices, dayNames, match, height = 580 }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [answer, setAnswer] = useState<{ choice: Choice; typed?: string } | null>(null)
  const [round, setRound] = useState(0)
  const [shown, setShown] = useState(0)
  const [text, setText] = useState('')
  const log = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const refocus = useRef(false)
  /* Changing your answer puts you back on the first answer, once it's on screen again. */
  useEffect(() => { if (!answer && refocus.current) { refocus.current = false; cards.current[0]?.focus() } }, [answer])

  const stops = answer ? answer.choice.days.flat() : []
  const done = !!answer && shown >= stops.length

  /* The plan arrives a stop at a time, at a reading pace. */
  useEffect(() => {
    if (!answer) return
    if (still) { setShown(stops.length); return }
    setShown(0)
    let n = 0
    let t = setTimeout(function next() {
      n++
      setShown(n)
      if (n < stops.length) t = setTimeout(next, 230)
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, still])
  useEffect(() => { if (done && answer) say(`Plan ready: ${stops.length} stops over ${answer.choice.days.length} days`) }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  /* Follows the newest stop down, only as far as it needs to, so the question and your answer stay put until the plan outgrows the view. */
  useLayoutEffect(() => {
    const el = log.current
    if (!el || !answer || shown === 0) return
    const row = el.querySelector(`[data-at="${shown - 1}"]`)
    if (!row) return
    const over = row.getBoundingClientRect().bottom + 20 - el.getBoundingClientRect().bottom
    if (over > 0) el.scrollBy({ top: over, behavior: still ? 'auto' : 'smooth' })
  }, [shown, answer, still])

  const choose = (c: Choice, typed?: string) => {
    if (answer) setRound((r) => r + 1)
    setAnswer({ choice: c, typed })
    setText('')
    say(`You said: ${typed ?? c.label}. Planning.`)
  }
  const reopen = () => {
    setAnswer(null)
    setShown(0)
    setRound((r) => r + 1)
    say('Pick a different answer')
    refocus.current = true
  }

  const key = (c: Choice) => `${id}-${round}-${c.id}`
  const choiceKeys = (e: React.KeyboardEvent, i: number) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (by) { e.preventDefault(); cards.current[(i + by + choices.length) % choices.length]?.focus() }
  }

  return (
    <Kit>
      <LayoutGroup id={id}>
        <section
          aria-label="Trip planner"
          onKeyDown={(e) => {
            if (answer || e.target instanceof HTMLInputElement) return
            const n = Number(e.key)
            if (n >= 1 && n <= choices.length) { e.preventDefault(); choose(choices[n - 1]) }
          }}
          className="[--b-eat:oklch(0.83_0.075_15)] [--b-rest:oklch(0.88_0.05_80)] [--b-see:oklch(0.8_0.075_210)] [--b-walk:oklch(0.82_0.08_160)] dark:[--b-eat:oklch(0.72_0.09_15)] dark:[--b-rest:oklch(0.76_0.06_80)] dark:[--b-see:oklch(0.7_0.08_210)] dark:[--b-walk:oklch(0.72_0.085_160)] flex w-full max-w-[680px] flex-col overflow-hidden rounded-[24px] bg-surface shadow-1"
          style={{ height }}
        >
          <motion.div layoutScroll ref={log} role="log" aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pb-4 [scrollbar-width:thin] max-sm:px-4 [mask-image:linear-gradient(to_bottom,transparent,black_16px,black_calc(100%-16px),transparent)]">
            <p className="mb-6 ml-auto w-fit max-w-[85%] rounded-[18px] rounded-br-md bg-press px-3.5 py-2 text-[14.5px] leading-[22px] text-pretty">{ask}</p>

            <p className="text-[clamp(19px,2.4vw,22px)] leading-[1.3] font-semibold tracking-[-0.015em] text-balance">{question}</p>

            <AnimatePresence initial={false} mode="popLayout">
              {!answer ? (
                <motion.div key={`ask-${round}`} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, pointerEvents: 'none', transition: { duration: 0.16 } }}>
                  <div role="group" aria-label={`${question} Press 1 to ${choices.length} to answer`} className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {choices.map((c, i) => (
                      <motion.button
                        key={c.id}
                        ref={(el) => { cards.current[i] = el }}
                        type="button"
                        layoutId={key(c)}
                        transition={move}
                        onClick={() => choose(c)}
                        onKeyDown={(e) => choiceKeys(e, i)}
                        aria-label={`${c.label}. ${c.hint}. ${c.days.map((d, k) => `${dayNames[k]}: ${d.length} stops`).join(', ')}`}
                        style={{ borderRadius: 18 }}
                        className="press group/c flex flex-col items-stretch bg-raised p-3 text-left shadow-1 [--press-to:0.98] transition-shadow duration-200 hover:shadow-2 max-sm:flex-row max-sm:items-center max-sm:gap-3"
                      >
                        <Strip days={c.days} beadKey={key(c)} />
                        <span className="flex min-w-0 flex-col px-1 pt-3 max-sm:pt-0">
                          <span className="text-[15px] leading-5 font-semibold">{c.label}</span>
                          <span className="mt-0.5 text-[13px] leading-[18px] text-pretty text-ink-2">{c.hint}</span>
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div key={`plan-${round}`} initial={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none', transition: exit }}>
                  {/* Your answer: the card you picked, folded into a reply. Its beads have already left for the plan. */}
                  <div className="mt-4 flex flex-col items-end gap-1.5">
                    <motion.div
                      layoutId={answer.typed ? undefined : key(answer.choice)}
                      transition={move}
                      initial={answer.typed ? { opacity: 0, y: 6 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      style={{ borderRadius: 18 }}
                      className="max-w-[85%] rounded-br-md bg-press px-3.5 py-2 text-[14.5px] leading-[22px]"
                    >
                      <motion.span layout="position" className="block">{answer.typed ?? `${answer.choice.label}. ${answer.choice.hint}`}</motion.span>
                    </motion.div>
                    <AnimatePresence>
                      {done && (
                        <motion.button
                          type="button"
                          onClick={reopen}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1, transition: enter }}
                          className="press hit flex h-7 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-ink-3 hover:bg-hover hover:text-ink"
                        >
                          <CornerUpLeft className="size-3.5" />Change answer
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                  <Plan choice={answer.choice} dayNames={dayNames} shown={shown} beadKey={answer.typed ? undefined : key(answer.choice)} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
          <div className="shrink-0 px-3 pb-3">
            <form
              onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) choose(choices.find((c) => c.id === match(t)) ?? choices[0], t) }}
              className="flex items-center rounded-[18px] bg-surface shadow-[0_0_0_1px_var(--line-2),0_6px_18px_-10px_oklch(0_0_0/0.18)] transition-shadow duration-150 has-[input:focus-visible]:shadow-[0_0_0_1.5px_color-mix(in_oklab,var(--ink)_42%,transparent),0_6px_18px_-10px_oklch(0_0_0/0.18)]"
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label={answer ? 'Message' : 'Answer in your own words'}
                placeholder={answer ? 'Ask for a change, like “slower on Sunday”' : 'Or answer in your own words'}
                className="h-[52px] min-w-0 flex-1 bg-transparent pl-4 text-[14.5px] outline-none"
              />
              <button type="submit" aria-label="Send" aria-disabled={!text.trim()} className={cn('press hit m-2 grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-150', text.trim() ? 'bg-ink text-surface hover:bg-ink/88' : 'cursor-default bg-press text-ink-3')}>
                <ArrowUp className="size-4" strokeWidth={2.25} />
              </button>
            </form>
          </div>
          {region}
        </section>
      </LayoutGroup>
    </Kit>
  )
}

/* A glazed bead: lit from the top left, a little darker where it turns away. */
const bead = (c: string) => ({
  background: `radial-gradient(circle at 34% 30%, color-mix(in oklab, white 70%, ${c}) 0 10%, transparent 34%), radial-gradient(circle at 42% 38%, color-mix(in oklab, white 12%, ${c}), ${c} 55%, color-mix(in oklab, black 18%, ${c}))`,
  boxShadow: 'inset 0 -1.5px 3px oklch(0 0 0 / 0.14), 0 1px 2px oklch(0 0 0 / 0.14)',
})
const beadSize = (h: number) => Math.round(8 + Math.min(3.5, h) * 2.6)

/* The string is the day, 8 in the morning to 10 at night; each bead sits at the middle of its stop. */
const FROM = 8, TO = 22
const hour = (t: string) => { const [h, m] = t.split(':').map(Number); return h + (m || 0) / 60 }
const along = (s: Stop) => Math.min(1, Math.max(0, (hour(s.time) + s.hours / 2 - FROM) / (TO - FROM)))

/** One answer's plan, as beads on two strings: one per day, each bead a stop at its time, bigger for longer ones. */
function Strip({ days, beadKey }: { days: Stop[][]; beadKey?: string }) {
  return (
    <span aria-hidden className="flex w-full flex-col gap-1 rounded-[12px] bg-sunken px-3 py-2 shadow-[inset_0_0_0_1px_var(--line)] max-sm:w-[136px] max-sm:shrink-0">
      {days.map((d, k) => (
        <span key={k} className="relative block h-[24px]">
          <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-line" />
          <span className="absolute inset-y-0 right-[7px] left-[7px]">
            {d.map((s, i) => {
              const z = beadSize(s.hours)
              return (
                <span key={i} className="absolute top-1/2" style={{ left: `${along(s) * 100}%` }}>
                  <motion.span layoutId={beadKey ? `${beadKey}-${k}-${i}` : undefined} className="absolute block rounded-full" style={{ width: z, height: z, left: -z / 2, top: -z / 2, ...bead(tint[s.kind]) }} />
                </span>
              )
            })}
          </span>
        </span>
      ))}
    </span>
  )
}

function Plan({ choice, dayNames, shown, beadKey }: { choice: Choice; dayNames: string[]; shown: number; beadKey?: string }) {
  const still = useStill()
  /* Once every bead has landed it lets go of its shared name, so scrolling the plan never sets it moving again. */
  const [landed, setLanded] = useState(false)
  useEffect(() => { const t = setTimeout(() => setLanded(true), 1100); return () => clearTimeout(t) }, [])
  let n = 0
  return (
    <div className="mt-5">
      <motion.p initial={still ? false : { opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.35 } }} className="max-w-[56ch] text-[14.5px] leading-[23px] text-pretty">{choice.intro}</motion.p>
      {choice.days.map((day, k) => (
        <div key={k} className="mt-5">
          <motion.p initial={still ? false : { opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.4 } }} className="mb-1 text-[12.5px] font-medium tracking-[0.01em] text-ink-3">{dayNames[k]}</motion.p>
          <ol className="relative">
            {day.map((s, i) => {
              const at = n++
              const on = at < shown
              return (
                <li key={i} data-at={at} className="relative grid grid-cols-[28px_52px_minmax(0,1fr)] items-start py-[7px] max-sm:grid-cols-[24px_46px_minmax(0,1fr)]">
                  {/* The string between beads, drawn only as far as the plan has got. */}
                  {i < day.length - 1 && <span aria-hidden className={cn('absolute top-[19px] left-[13px] h-full w-[2px] rounded-full bg-line transition-opacity duration-300 max-sm:left-[11px]', on ? 'opacity-100' : 'opacity-0')} />}
                  <span className="relative grid h-6 place-items-center">
                    {/* Each bead flies here from the card you picked, a few hundredths of a second after the one before. */}
                    <motion.span
                      layoutId={beadKey && !landed ? `${beadKey}-${k}-${i}` : undefined}
                      initial={beadKey || still ? false : { opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ ...move, delay: beadKey ? at * 0.035 : at * 0.05, visualDuration: 0.42 }}
                      className="rounded-full"
                      style={{ width: 14, height: 14, ...bead(tint[s.kind]) }}
                    />
                  </span>
                  <span className={cn('nums pt-[2px] text-[13px] leading-5 text-ink-3 transition-opacity duration-300', on ? 'opacity-100' : 'opacity-0')}>{s.time}</span>
                  <span className={cn('min-w-0 pt-[2px] transition-[opacity,translate] duration-300 ease-out', on ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0')}>
                    <span className="block text-[14.5px] leading-5 font-medium text-pretty">{s.title}<span className="sr-only">, {kindName[s.kind]}</span></span>
                    {s.note && <span className="mt-0.5 block text-[13px] leading-[19px] text-pretty text-ink-2">{s.note}</span>}
                  </span>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
    </div>
  )
}

