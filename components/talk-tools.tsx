'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronDown, FileCode2, FlaskConical, PencilLine, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useInView } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Md, pace, plain, useReveal, wait } from './ui/chat-text'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter } from './lib/motion'
import { useStill } from './lib/still'

export type Line = { type: ' ' | '+' | '-'; n: number; text: string }
export type Tool =
  | { kind: 'read'; files: { path: string; lines: string }[] }
  | { kind: 'test'; total: number; /** Which tests fail, by position in the run. */ failed: number[]; output: string; /** Tests that failed last time, so they can be seen to pass now. */ fixes?: number[] }
  | { kind: 'edit'; path: string; diff: Line[] }
export type Step = {
  id: string
  /** What it's doing, while it does it: "Running the tests". */
  doing: string
  /** What it did: "Ran the tests". */
  did: string
  /** How long it takes, in milliseconds. */
  ms: number
  tool: Tool
}
type Props = {
  title: string
  ask: string
  /** The first thing the assistant says, before it starts. */
  plan: string
  steps: Step[]
  /** What it says when it's done. */
  summary: string
  height?: number
}

type State = { at: number; /** 0 to 1 through the step at `at`. */ progress: number; summary: string; done: boolean }

/**
 * An assistant fixing a failing test, with every tool call shown as a quiet card: one line for what it did and a
 * small picture of the result, like a row of test dots or a count of lines changed. Open a card to see exactly
 * what happened: the files it read, the test output, the diff. Most chats either hide tool calls or dump raw logs
 * into the thread; this keeps the story readable and the evidence one tap away.
 */
export function TalkTools({ title, ask, plan, steps, summary, height = 580 }: Props) {
  const root = useRef<HTMLElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const seen = useInView(root, { amount: 0.35, once: true })
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [run, setRun] = useState(0)
  const [s, setS] = useState<State>({ at: -1, progress: 0, summary: '', done: false })
  const [open, setOpen] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!seen) return
    const control = new AbortController()
    const { signal } = control
    ;(async () => {
      setS({ at: -1, progress: 0, summary: '', done: false })
      await wait(still ? 0 : 700, signal)
      for (let i = 0; i < steps.length; i++) {
        if (signal.aborted) return
        say(`${steps[i].doing}`)
        const t0 = performance.now(), ms = still ? 0 : steps[i].ms
        /* Progress is time-based, so the test dots fill at an even pace and land exactly when the step ends. */
        while (!signal.aborted) {
          const p = ms ? Math.min(1, (performance.now() - t0) / ms) : 1
          setS((x) => ({ ...x, at: i, progress: p }))
          if (p >= 1) break
          await new Promise((r) => requestAnimationFrame(r))
        }
        say(result(steps[i]))
        await wait(still ? 0 : 260, signal)
      }
      if (signal.aborted) return
      setS((x) => ({ ...x, at: steps.length }))
      let all = ''
      for await (const piece of pace(summary, { seed: 9, signal, speed: still ? 50 : 1 })) { all += piece; setS((x) => ({ ...x, summary: all })) }
      if (signal.aborted) return
      setS((x) => ({ ...x, done: true }))
      say(plain(summary))
    })()
    return () => control.abort()
  }, [seen, run, steps, summary, still, say])

  useLayoutEffect(() => {
    const el = log.current
    if (el && !s.done) el.scrollTop = el.scrollHeight
  }, [s.at, s.summary, s.done])

  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const again = () => { setOpen(new Set()); setRun((r) => r + 1); say('Running it again') }

  return (
    <Kit>
      <section ref={root} aria-label={title} className="flex w-full max-w-[680px] flex-col overflow-hidden rounded-[24px] bg-surface shadow-1" style={{ height }}>
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 pr-3 pl-5">
          <p className="truncate font-mono text-[12.5px] text-ink-2">{title}</p>
          <AnimatePresence initial={false}>
            {s.done && (
              <motion.button key="again" type="button" onClick={again} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} className="press flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 hover:bg-hover hover:text-ink">
                <RotateCcw className="size-3.5" />Replay
              </motion.button>
            )}
          </AnimatePresence>
        </header>
        <div ref={log} role="log" aria-label="Conversation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 [mask-image:linear-gradient(to_bottom,transparent,black_12px,black_calc(100%-16px),transparent)] [scrollbar-width:thin] max-sm:px-4">
          <p className="mt-2 mb-6 ml-auto w-fit max-w-[85%] rounded-[18px] rounded-br-md bg-press px-3.5 py-2 text-[14.5px] leading-[22px] text-pretty">{ask}</p>
          <p className="mb-4 max-w-[60ch] text-[14.5px] leading-[23px] text-pretty">{plan}</p>
          <ol className="flex flex-col gap-2">
            {steps.map((st, i) => i <= s.at && (
              <motion.li key={`${run}-${st.id}`} initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...enter, duration: 0.3 }}>
                <Card step={st} live={i === s.at} progress={i === s.at ? s.progress : 1} open={open.has(st.id)} onToggle={() => toggle(st.id)} />
              </motion.li>
            ))}
          </ol>
          {s.at >= steps.length && <Summary text={s.summary} live={!s.done} />}
        </div>
        {region}
      </section>
    </Kit>
  )
}

const result = (st: Step) => {
  const t = st.tool
  if (t.kind === 'test') return t.failed.length ? `${t.total - t.failed.length} of ${t.total} tests passed, ${t.failed.length} failed` : `All ${t.total} tests passed`
  if (t.kind === 'edit') return `${st.did}: ${t.diff.filter((l) => l.type === '+').length} lines added, ${t.diff.filter((l) => l.type === '-').length} removed`
  return `${st.did}`
}
const icons = { read: FileCode2, test: FlaskConical, edit: PencilLine }

function Card({ step, live, progress, open, onToggle }: { step: Step; live: boolean; progress: number; open: boolean; onToggle: () => void }) {
  const id = useId()
  const t = step.tool
  const Icon = icons[t.kind]
  const busy = live && progress < 1
  const bad = t.kind === 'test' && !busy && t.failed.length > 0
  const good = t.kind === 'test' && !busy && t.failed.length === 0
  return (
    <div className={cn('overflow-hidden rounded-[16px] bg-raised shadow-1 transition-shadow duration-200', open && 'shadow-2')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={onToggle}
        className="group/card flex min-h-[52px] w-full items-center gap-3 py-2 pr-3 pl-3 text-left hover:bg-hover"
      >
        <span className={cn('grid size-8 shrink-0 place-items-center rounded-[10px] transition-colors duration-300', bad ? 'bg-bad-soft text-bad' : good ? 'bg-ok-soft text-ok' : busy ? 'bg-info-soft text-info' : 'bg-sunken text-ink-2')}>
          <Icon className="size-4" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block truncate text-[14px] leading-5 font-medium', busy && 'thinking')}>
            <Swap id={busy ? 'doing' : 'did'}>{busy ? step.doing : step.did}</Swap>
          </span>
          <span className="block truncate text-[12.5px] leading-[18px] text-ink-3"><Swap id={busy ? 'b' : 'd'}>{busy ? 'Working' : sub(step)}</Swap></span>
        </span>
        <Glance tool={t} progress={progress} busy={busy} />
        <ChevronDown aria-hidden className={cn('size-4 shrink-0 text-ink-3 transition-transform duration-200 group-hover/card:text-ink-2', open && 'rotate-180')} />
      </button>
      {/* On a phone the dots get their own row under the title, so the title never has to be cut short. */}
      {t.kind === 'test' && <div className="-mt-1 pb-3 pl-[56px] sm:hidden"><Dots tool={t} progress={progress} small /></div>}
      <AnimatePresence initial={false}>
        {open && (
          <Fold key="body">
            <div id={`${id}-body`} className="px-3 pb-3">
              <Body tool={t} progress={progress} />
            </div>
          </Fold>
        )}
      </AnimatePresence>
    </div>
  )
}

const sub = (st: Step) => {
  const t = st.tool
  if (t.kind === 'read') return t.files.map((f) => f.path.split('/').pop()).join(', ')
  if (t.kind === 'test') return t.failed.length ? `${t.failed.length} failed, ${t.total - t.failed.length} passed` : `All ${t.total} passed`
  return t.path
}

/** The result at a glance, on the right of each card. */
function Glance({ tool: t, progress, busy }: { tool: Tool; progress: number; busy: boolean }) {
  if (t.kind === 'test') return <span className="max-sm:hidden"><Dots tool={t} progress={progress} /></span>
  if (t.kind === 'edit') {
    const add = t.diff.filter((l) => l.type === '+').length, del = t.diff.filter((l) => l.type === '-').length
    return (
      <span aria-hidden className={cn('flex shrink-0 items-center gap-2 transition-opacity duration-300 max-sm:hidden', busy ? 'opacity-0' : 'opacity-100')}>
        <span className="nums font-mono text-[12px] text-ok">+{add}</span>
        <span className="nums font-mono text-[12px] text-bad">−{del}</span>
        {/* The change as a strip of lines, like a scrollbar map: green added, red removed. */}
        <span className="flex h-4 items-stretch gap-[2px]">
          {t.diff.map((l, i) => <span key={i} className={cn('w-[3px] rounded-full', l.type === '+' ? 'bg-ok/70' : l.type === '-' ? 'bg-bad/70' : 'bg-line-2')} />)}
        </span>
      </span>
    )
  }
  /* Reading has no result worth a picture: the file names below the title say it all. */
  return null
}

/**
 * One dot per test, lit as each one finishes. The ones that failed last time stay gray until the very end, then
 * turn green with a small ring, so you can see the fix land on exactly the tests that were broken.
 */
function Dots({ tool: t, progress, small }: { tool: Extract<Tool, { kind: 'test' }>; progress: number; small?: boolean }) {
  const still = useStill()
  const order = [...Array(t.total).keys()].filter((i) => !t.fixes?.includes(i)).concat(t.fixes ?? [])
  const lit = Math.floor(progress * t.total + 1e-6)
  const doneAt = new Map(order.map((i, k) => [i, k]))
  return (
    <span aria-hidden className={cn('flex shrink-0', small ? 'gap-[2px]' : 'gap-[3px]')}>
      {[...Array(t.total).keys()].map((i) => {
        const on = doneAt.get(i)! < lit
        const fail = on && t.failed.includes(i)
        const fixed = on && t.fixes?.includes(i)
        return (
          <span key={i} className={cn('relative', small ? 'size-[7px]' : 'size-2')}>
            <span className={cn('absolute inset-0 rounded-full transition-colors duration-200', !on ? 'bg-line-2' : fail ? 'bg-bad' : 'bg-ok')} />
            {/* A touch of gloss once a test has run, so a finished row reads as lit rather than printed. */}
            <span className={cn('absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_30%,oklch(1_0_0/0.55),transparent_55%)] transition-opacity duration-200', on ? 'opacity-100' : 'opacity-0')} />
            {fixed && !still && <motion.span className="absolute -inset-[3px] rounded-full border-[1.5px] border-ok" initial={{ opacity: 0.9, scale: 0.6 }} animate={{ opacity: 0, scale: 1.9 }} transition={{ duration: 0.9, ease: [0.2, 0.7, 0.3, 1] }} />}
          </span>
        )
      })}
    </span>
  )
}

function Body({ tool: t, progress }: { tool: Tool; progress: number }) {
  if (t.kind === 'read') {
    return (
      <ul className="overflow-hidden rounded-[12px] bg-sunken shadow-[inset_0_0_0_1px_var(--line)]">
        {t.files.map((f) => (
          <li key={f.path} className="flex items-center justify-between gap-3 px-3 py-2 not-last:shadow-[0_1px_0_var(--line)]">
            <span className="min-w-0 truncate font-mono text-[12.5px]">{f.path}</span>
            <span className="nums shrink-0 text-[12px] text-ink-3">{f.lines}</span>
          </li>
        ))}
      </ul>
    )
  }
  if (t.kind === 'test') {
    const rows = t.output.split('\n')
    const show = progress >= 1 ? rows : rows.slice(0, Math.max(1, Math.floor(progress * rows.length)))
    return <Term>{show.map((r, i) => <span key={i} className={cn('block min-h-[18px] whitespace-pre-wrap', /^\s*(FAIL|×)/.test(r) ? 'text-bad' : /^\s*(PASS|✓)/.test(r) ? 'text-ok' : /Tests:/.test(r) ? 'text-ink' : 'text-ink-2')}>{r}</span>)}</Term>
  }
  return (
    <div className="overflow-hidden rounded-[12px] bg-sunken shadow-[inset_0_0_0_1px_var(--line)]">
      <div className="overflow-x-auto py-1.5 font-mono text-[12px] leading-[19px] [scrollbar-width:thin]">
        {t.diff.map((l, i) => (
          <div key={i} className={cn('flex min-w-max pr-3', l.type === '+' && 'bg-ok-soft', l.type === '-' && 'bg-bad-soft')}>
            <span className="nums w-9 shrink-0 pr-2 text-right text-ink-3 select-none">{l.n}</span>
            <span className={cn('w-4 shrink-0 select-none', l.type === '+' ? 'text-ok' : l.type === '-' ? 'text-bad' : 'text-ink-3')}>{l.type}</span>
            <span className={cn('whitespace-pre', l.type === ' ' ? 'text-ink-2' : 'text-ink')}>{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Term({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-[12px] bg-sunken px-3 py-2.5 font-mono text-[12px] leading-[18px] shadow-[inset_0_0_0_1px_var(--line)] [scrollbar-width:thin]">{children}</div>
}

function Summary({ text, live }: { text: string; live: boolean }) {
  const shown = useReveal(text, live)
  return <div className="mt-5 max-w-[60ch] text-[14.5px]">{!text ? <span className="thinking text-[13.5px]">Writing it up</span> : <Md text={shown} live={live} />}</div>
}
