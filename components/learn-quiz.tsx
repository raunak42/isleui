'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, fold, move } from './lib/motion'
import { useStill } from './lib/still'

/** `why` is said when someone picks it and it's wrong. Start with what was right about the thinking. `clue` is the words in the sentence that give it away. */
export type QuizOption = { text: string; why?: string; clue?: string }
export type QuizQuestion = {
  id: string
  /** The sentence either side of the gap. */
  before: string
  after: string
  /** What the whole sentence means, so the question is about grammar, not vocabulary. */
  meaning: string
  options: QuizOption[]
  answer: number
  /** Said when it's right: the rule in one or two sentences. */
  right: string
  clue: string
}
type Props = { topic: string; questions: QuizQuestion[]; onFinish?: (secondTries: string[]) => void }

const flight = { ...move, visualDuration: 0.4 }
const words = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']

/**
 * A gap-fill question that never just says "wrong". Your word goes into the sentence so you can see it there,
 * the words that give the answer away get marked, and the note starts with what your thinking got right.
 */
export function LearnQuiz({ topic, questions, onFinish }: Props) {
  const still = useStill()
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [tried, setTried] = useState<number[]>([])
  const [again, setAgain] = useState<string[]>([])
  const [finished, setFinished] = useState(false)
  const [say, region] = useAnnouncer()
  const next = useRef<HTMLButtonElement>(null)
  /* The first choice of a new question takes focus once it exists, so keys and Tab carry on from there. */
  const fresh = useRef(false)
  const first = (el: HTMLButtonElement | null) => { if (el && fresh.current) { fresh.current = false; el.focus({ preventScroll: true }) } }
  const q = questions[at]
  const right = picked === q.answer
  const wrong = picked !== null && !right
  const shown = picked === null ? null : q.options[picked]
  const clue = right ? q.clue : wrong ? (shown?.clue ?? q.clue) : null

  /* When it's right, the next step is under your hand. */
  useEffect(() => { if (right) next.current?.focus({ preventScroll: true }) }, [right])

  const pick = (i: number) => {
    if (right || tried.includes(i) || picked === i) return
    const o = q.options[i]
    if (picked !== null) setTried((t) => [...t, picked])
    setPicked(i)
    if (i === q.answer) say(`Right. ${q.right}`)
    else {
      if (!again.includes(q.id)) setAgain((a) => [...a, q.id])
      say(`Not this one. ${o.why ?? ''}`)
    }
  }
  const advance = () => {
    if (at === questions.length - 1) {
      setFinished(true)
      onFinish?.(again)
      say('That’s the set.')
      return
    }
    fresh.current = document.activeElement === next.current
    setAt(at + 1); setPicked(null); setTried([])
  }
  const restart = () => { setAt(0); setPicked(null); setTried([]); setAgain([]); setFinished(false) }

  return (
    <Kit>
      <section
        aria-label={`${topic} quiz`}
        onKeyDown={(e) => {
          if (finished || e.metaKey || e.ctrlKey || e.altKey) return
          const n = Number(e.key)
          if (n >= 1 && n <= q.options.length) { e.preventDefault(); pick(n - 1) }
        }}
        className={cn(
          'relative w-full max-w-[620px] overflow-hidden rounded-[20px] bg-surface shadow-2',
          '[--marker:oklch(0.92_0.11_93)] [--marker-ok:oklch(0.91_0.065_160)] dark:[--marker:oklch(0.52_0.09_84/0.7)] dark:[--marker-ok:oklch(0.45_0.075_160/0.75)]',
          '[--paper:oklch(0.975_0.013_84)] [--paper-2:oklch(0.955_0.02_78)] dark:[--paper:oklch(0.245_0.012_80)] dark:[--paper-2:oklch(0.215_0.01_78)]',
        )}
      >
        <header className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex h-14 items-center justify-between gap-4 px-6 max-sm:px-4">
          <p className="truncate text-[13px] text-ink-2">{topic}</p>
          <ol aria-label={finished ? 'All questions done' : `Question ${at + 1} of ${questions.length}`} className="flex shrink-0 items-center gap-1.5">
            {questions.map((x, i) => (
              <li
                key={x.id}
                className={cn(
                  'h-1 w-5 rounded-full transition-colors duration-300',
                  finished || i < at || (i === at && right) ? 'bg-ink' : i === at ? 'bg-live' : 'bg-line-2',
                )}
              />
            ))}
          </ol>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          {finished ? (
            <motion.div key="end" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: enter }} exit={{ opacity: 0, transition: exit }} className="pt-24 pr-4 pb-4 pl-[34px] max-sm:pt-20 max-sm:pl-[26px] max-sm:pr-3">
              <h3 className="text-[30px] leading-[38px] font-semibold tracking-[-0.02em] max-sm:text-[26px] max-sm:leading-[34px]">That’s the set</h3>
              <p className="mt-1.5 text-[15px] leading-[22px] text-pretty text-ink-2">
                {again.length === 0
                  ? 'All right first time. These come back in a week.'
                  : `${words[again.length] ?? again.length} took a second look. ${again.length === 1 ? 'It comes' : 'They come'} back tomorrow, the rest in a week.`}
              </p>
              <ul className="mt-7 mr-[-6px] ml-[-24px] space-y-2.5 max-sm:mr-[-2px] max-sm:ml-[-16px]">
                {questions.map((x) => {
                  const second = again.includes(x.id)
                  return (
                    <li key={x.id} className="flex items-center gap-3 rounded-xl bg-sunken px-4 py-3">
                      <span aria-hidden className={cn('grid size-4 shrink-0 place-items-center rounded-full', second ? 'bg-[var(--marker)]' : 'bg-ok-soft text-ok')}>
                        {!second && <Check className="size-2.5" strokeWidth={3.5} />}
                      </span>
                      <span className="min-w-0 flex-1 text-[16px] leading-6 text-pretty">
                        {x.before}<span className="font-semibold">{x.options[x.answer].text}</span>{x.after}
                      </span>
                      <span className="shrink-0 text-[13px] text-ink-3">{second ? 'Tomorrow' : 'In a week'}</span>
                    </li>
                  )
                })}
              </ul>
              <div className="mt-5 flex justify-end">
                <Button variant="ghost" onClick={restart}><RotateCcw className="size-3.5" aria-hidden />Go again</Button>
              </div>
            </motion.div>
          ) : (
            <motion.div key={q.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: enter }} exit={{ opacity: 0, transition: exit }}>
              <LayoutGroup id={q.id}>
                <div className="m-2.5 mb-0 rounded-[14px] bg-[radial-gradient(120%_90%_at_30%_0%,var(--paper),var(--paper-2))] px-6 pt-24 pb-9 shadow-[inset_0_0_0_1px_oklch(0.45_0.03_70/0.06)] max-sm:px-4 max-sm:pt-20 max-sm:pb-7">
                  <p className="text-[13px] text-ink-3">Fill the gap</p>
                  <p className="isolate mt-2 text-[40px] leading-[52px] font-medium tracking-[-0.025em] text-balance max-sm:text-[28px] max-sm:leading-[38px]">
                    <Marked text={q.before} clue={clue} ok={right} still={still} />
                    <span className="relative mx-[0.06em] inline-grid justify-items-center align-baseline">
                      {/* Sized for the longest choice, so the sentence never moves when a word goes in. */}
                      {q.options.map((o) => <span key={o.text} aria-hidden className="invisible px-[0.12em] [grid-area:1/1]">{o.text}</span>)}
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-x-0 -bottom-[3px] h-[3px] rounded-full transition-[background-color,opacity] duration-300',
                          picked === null ? 'bg-live' : right ? 'bg-ok opacity-70' : 'bg-[var(--marker)]',
                        )}
                      />
                      {picked !== null && (
                        <motion.span key={picked} layoutId={`w${picked}`} transition={flight} className={cn('px-[0.12em] [grid-area:1/1] transition-colors duration-300', right ? 'text-ok' : 'text-ink')}>
                          {q.options[picked].text}
                        </motion.span>
                      )}
                      <span className="sr-only">{picked === null ? 'blank' : q.options[picked].text}</span>
                    </span>
                    <Marked text={q.after} clue={clue} ok={right} still={still} />
                  </p>
                  <p className="mt-2 text-[15px] leading-[22px] text-ink-2">{q.meaning}</p>
                </div>

                <div role="group" aria-label="Choices" className="mt-2.5 grid grid-cols-4 gap-2.5 px-2.5 max-sm:grid-cols-2">
                  {q.options.map((o, i) => {
                    const used = tried.includes(i)
                    const here = picked === i
                    const off = used || right
                    return (
                      <button
                        key={o.text}
                        ref={i === 0 ? first : undefined}
                        type="button"
                        aria-keyshortcuts={String(i + 1)}
                        aria-disabled={off || undefined}
                        aria-pressed={here}
                        aria-label={used ? `${o.text}, tried` : o.text}
                        onClick={() => pick(i)}
                        className={cn(
                          'press relative grid h-14 place-items-center rounded-[14px] text-[18px] font-medium transition-[background-color,box-shadow,color] duration-200',
                          here ? 'cursor-default bg-sunken [--press-to:1]' : used ? 'cursor-default bg-sunken text-ink-3 [--press-to:1]' : right ? 'cursor-default bg-raised text-ink-3 shadow-1 [--press-to:1]' : 'bg-raised shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]',
                        )}
                      >
                        {here ? <span aria-hidden className="text-ink-3 opacity-40">{o.text}</span> : <motion.span layoutId={`w${i}`} transition={flight} className={cn(used && 'line-through decoration-ink-3/50 decoration-[1.5px]')}>{o.text}</motion.span>}
                      </button>
                    )
                  })}
                </div>
              </LayoutGroup>

              <AnimatePresence initial={false}>
                {picked !== null && (
                  <motion.div key="note" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...enter, delay: 0.1 } } }} exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: exit } }} className="overflow-hidden">
                    <div className="px-2.5 pt-2.5">
                      <div className={cn('rounded-[14px] px-6 py-4.5 transition-colors duration-300 max-sm:px-4', right ? 'bg-ok-soft' : 'bg-sunken')}>
                        <AnimatePresence mode="popLayout" initial={false}>
                          <motion.div key={picked} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.05 } }} exit={{ opacity: 0, transition: exit }}>
                            <p className={cn('flex items-center gap-1.5 text-[13px] font-medium', right ? 'text-ok' : 'text-ink-2')}>
                              {right && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                              {right ? `Why ${q.options[q.answer].text}` : `Why not ${shown?.text}`}
                            </p>
                            <p className="mt-1 text-[15px] leading-[23px] text-pretty text-ink">{right ? q.right : shown?.why}</p>
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <footer className="flex min-h-[72px] items-center justify-between gap-4 py-4 pr-4 pl-[34px] max-sm:pl-[26px] max-sm:pr-3">
                <p className="text-[13px] leading-[18px] text-pretty text-ink-3">
                  <span key={wrong ? 'w' : right ? 'r' : 'i'} className="animate-appear">
                    {wrong ? 'Nothing’s lost. Try another.' : right ? (again.includes(q.id) ? 'This one comes back tomorrow.' : 'Right first time.') : 'Pick the word that fits.'}
                  </span>
                </p>
                <Button ref={next} variant="solid" disabled={!right} aria-hidden={!right || undefined} tabIndex={right ? 0 : -1} onClick={advance} className={cn('h-9 px-4 text-[14px] transition-[opacity,translate,background-color] duration-300 ease-[var(--ease-out)]', !right && 'pointer-events-none translate-x-1 opacity-0 disabled:opacity-0')}>
                  {at === questions.length - 1 ? 'Finish' : 'Next'}<ArrowRight className="size-3.5" aria-hidden />
                </Button>
              </footer>
            </motion.div>
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}

/** Plain text, with the words that give the answer away swept with a highlighter. */
function Marked({ text, clue, ok, still }: { text: string; clue: string | null; ok: boolean; still: boolean }) {
  const at = clue ? text.indexOf(clue) : -1
  if (!clue || at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <span className="relative inline-block">
        <motion.span
          key={`${clue}-${ok}`}
          aria-hidden
          initial={still ? false : { clipPath: 'inset(0 100% 0 0)' }}
          animate={{ clipPath: 'inset(0 0% 0 0)' }}
          transition={{ duration: 0.42, ease: [0.55, 0.1, 0.25, 1], delay: 0.18 }}
          className={cn('absolute -right-[0.06em] -left-[0.12em] top-[0.2em] bottom-[0.08em] -z-10 -rotate-[0.6deg] rounded-[0.16em_0.3em_0.2em_0.34em]', ok ? 'bg-[var(--marker-ok)]' : 'bg-[var(--marker)]')}
        />
        {clue}
      </span>
      {text.slice(at + clue.length)}
    </>
  )
}
