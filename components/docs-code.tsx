'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Copy } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { highlight, type Lang } from './lib/docs-tokens'
import { move } from './lib/motion'
import { useStill } from './lib/still'

export type Sample = {
  /** Also what's remembered, so use the same id for the same language on every page. */
  lang: Lang
  label: string
  code: string
  /** For each step, the first and last line it explains (1-based, inclusive), in this language. */
  lines: [number, number][]
}
export type CodeStep = { title: string; body: string }
type Props = { eyebrow?: string; title: string; about?: string; steps: CodeStep[]; samples: Sample[] }

/*
  One language for the whole site, and for next time. Choose Python here and every sample on the page
  follows, and so does a tab in another window.
*/
const KEY = 'isle:code-language'
const heard = new Set<() => void>()
const read = () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } }
const choose = (lang: string) => {
  try { localStorage.setItem(KEY, lang) } catch { /* private mode: it still works for this page */ }
  mem = lang
  heard.forEach((tell) => tell())
}
let mem = ''
const listen = (tell: () => void) => {
  heard.add(tell)
  const other = (e: StorageEvent) => { if (e.key === KEY) { mem = ''; tell() } }
  addEventListener('storage', other)
  return () => { heard.delete(tell); removeEventListener('storage', other) }
}
const useLang = () => useSyncExternalStore(listen, () => mem || read(), () => '')

const LINE = 22
const PAD = 16

/**
 * A code sample that explains itself one step at a time. Point at a step and its lines light up while the rest
 * steps back. The part the usual tabs leave out: switch language and the light stays on the same idea, gliding to
 * wherever that step lives in the new language, so you never lose your place while comparing.
 */
export function DocsCode({ eyebrow, title, about, steps, samples }: Props) {
  const stored = useLang()
  const sample = samples.find((s) => s.lang === stored) ?? samples[0]
  const [step, setStep] = useState(0)
  const [copied, setCopied] = useState(false)
  const [told, setTold] = useState(false)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const stepRefs = useRef<(HTMLButtonElement | null)[]>([])
  const codeLines = sample.code.split('\n')
  const tallest = Math.max(...samples.map((s) => s.code.split('\n').length))
  const [from, to] = sample.lines[step] ?? [1, 1]

  const pickStep = (i: number, focus = false) => {
    setStep(i)
    if (focus) stepRefs.current[i]?.focus()
  }
  const pickLang = (i: number, focus = false) => {
    const s = samples[i]
    choose(s.lang)
    setTold(true)
    if (focus) tabs.current[i]?.focus()
    const [a, b] = s.lines[step] ?? [1, 1]
    say(`${s.label}. ${steps[step].title}: ${a === b ? `line ${a}` : `lines ${a} to ${b}`}.`)
  }
  const tabKeys = (e: KeyboardEvent) => {
    const at = samples.indexOf(sample)
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (by) { e.preventDefault(); pickLang((at + by + samples.length) % samples.length, true) }
    if (e.key === 'Home') { e.preventDefault(); pickLang(0, true) }
    if (e.key === 'End') { e.preventDefault(); pickLang(samples.length - 1, true) }
  }
  const stepKeys = (e: KeyboardEvent, i: number) => {
    const by = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (by) { e.preventDefault(); pickStep(Math.min(steps.length - 1, Math.max(0, i + by)), true) }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(sample.code) } catch { /* the button still says what happened below */ }
    setCopied(true)
    say(`${sample.label} sample copied`)
    setTimeout(() => setCopied(false), 1600)
  }
  const stepOfLine = (n: number) => sample.lines.findIndex(([a, b]) => n >= a && n <= b)

  return (
    <Kit>
      <section aria-labelledby={`${id}-t`} className="grid w-full max-w-[1000px] grid-cols-1 gap-2 rounded-[28px] bg-surface p-2.5 shadow-1 md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] md:grid-rows-[auto_1fr] md:gap-x-3 md:gap-y-0 [grid-template-areas:'head'_'code'_'steps'] md:[grid-template-areas:'head_code'_'steps_code']">
        {/* On a phone the code comes before the steps, so the lines a step lights are on screen when you tap it. */}
        <div className="min-w-0 px-4 pt-5 pb-3 [grid-area:head] sm:px-5 md:pt-7 md:pr-2 md:pb-0">
          {eyebrow && <p className="text-[13px] text-ink-3">{eyebrow}</p>}
          <h2 id={`${id}-t`} className="mt-1.5 text-[clamp(26px,3vw,32px)] leading-[1.1] font-semibold tracking-[-0.025em]">{title}</h2>
          {about && <p className="mt-2.5 max-w-[40ch] text-[14.5px] leading-[22px] text-pretty text-ink-2">{about}</p>}
        </div>

        <div className="min-w-0 px-1.5 pb-2 [grid-area:steps] sm:px-2.5 md:pt-6 md:pr-0 md:pb-4 md:pl-2.5">
          <ol className="flex flex-col gap-1" aria-label="Steps">
            {steps.map((s, i) => {
              const on = i === step
              return (
                <li key={s.title}>
                  <button
                    ref={(el) => { stepRefs.current[i] = el }}
                    type="button"
                    aria-current={on ? 'step' : undefined}
                    aria-controls={`${id}-code`}
                    onClick={() => pickStep(i)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && pickStep(i)}
                    onKeyDown={(e) => stepKeys(e, i)}
                    className={cn('press group/step relative flex w-full gap-3.5 rounded-2xl px-3 py-3 text-left transition-colors duration-200 [--press-to:0.99]', on ? 'bg-sunken' : 'hover:bg-hover')}
                  >
                    <span className={cn('nums mt-px grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-medium transition-[background-color,color,box-shadow] duration-200', on ? 'bg-ink text-surface' : 'text-ink-3 shadow-[inset_0_0_0_1px_var(--line-2)]')}>{i + 1}</span>
                    <span className="min-w-0">
                      <span className={cn('block text-[14.5px] leading-6 font-medium transition-colors duration-200', on ? 'text-ink' : 'text-ink-2')}>{s.title}</span>
                      <span className={cn('mt-0.5 block text-[13.5px] leading-5 text-pretty transition-colors duration-200', on ? 'text-ink-2' : 'text-ink-3')}>{s.body}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
        </div>

        <div className="flex min-w-0 flex-col overflow-hidden rounded-[20px] bg-sunken shadow-[inset_0_0_0_1px_var(--line)] [grid-area:code]">
          <div className="flex items-center gap-2 px-2.5 pt-2.5">
            <div role="tablist" aria-label="Language" className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]">
              {samples.map((s, i) => {
                const on = s === sample
                return (
                  <button
                    key={s.lang}
                    ref={(el) => { tabs.current[i] = el }}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    aria-controls={`${id}-code`}
                    tabIndex={on ? 0 : -1}
                    onClick={() => pickLang(i)}
                    onKeyDown={tabKeys}
                    className={cn('press relative h-8 shrink-0 rounded-[10px] px-3 text-[13px] font-medium transition-colors duration-150', on ? 'text-ink' : 'text-ink-3 hover:text-ink-2')}
                  >
                    {on && <motion.span layoutId={`${id}-pill`} transition={still ? { duration: 0 } : move} className="absolute inset-0 rounded-[10px] bg-raised shadow-1" />}
                    <span className="relative">{s.label}</span>
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              onClick={copy}
              aria-label={`Copy ${sample.label} sample`}
              className="press hit ml-auto grid size-8 shrink-0 place-items-center rounded-[10px] text-ink-3 transition-colors hover:bg-hover hover:text-ink"
            >
              <Swap id={copied ? 'y' : 'n'} align="center">{copied ? <Check className="size-4 text-ok" strokeWidth={2.25} /> : <Copy className="size-4" />}</Swap>
            </button>
          </div>

          <div
            id={`${id}-code`}
            role="tabpanel"
            tabIndex={0}
            aria-label={`${sample.label} sample. ${steps[step].title}: lines ${from} to ${to}.`}
            className="relative mt-1.5 min-w-0 flex-1 overflow-x-auto outline-offset-[-2px] [scrollbar-width:thin]"
            style={{ minHeight: tallest * LINE + PAD * 2 }}
          >
            <div className="relative w-max min-w-full" style={{ paddingBlock: PAD }}>
              {/* The light on the lines being explained. It moves; the code never does. */}
              <motion.div
                aria-hidden
                className="absolute inset-x-2 rounded-[10px] bg-[linear-gradient(90deg,color-mix(in_oklab,var(--info)_15%,transparent),color-mix(in_oklab,var(--info)_7%,transparent)_60%,color-mix(in_oklab,var(--info)_3%,transparent))]"
                initial={false}
                animate={{ y: PAD + (from - 1) * LINE - 3, height: (to - from + 1) * LINE + 6 }}
                transition={still ? { duration: 0 } : move}
                style={{ top: 0 }}
              >
                <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-info" />
              </motion.div>
              <Swap id={sample.lang}>
                <pre className="relative font-mono text-[13px]" style={{ lineHeight: `${LINE}px` }}>
                  {codeLines.map((l, i) => {
                    const n = i + 1, lit = n >= from && n <= to, owner = stepOfLine(n)
                    return (
                      <div
                        key={i}
                        onClick={() => owner >= 0 && pickStep(owner)}
                        className={cn('flex pr-6 pl-2 transition-opacity duration-300', lit ? 'opacity-100' : 'opacity-50', owner >= 0 && !lit && 'cursor-pointer hover:opacity-80')}
                      >
                        <span aria-hidden className={cn('nums w-11 shrink-0 pr-4 text-right select-none transition-colors duration-300', lit ? 'text-info' : 'text-ink-3')}>{n}</span>
                        <code className="whitespace-pre">{l ? highlight(l, sample.lang) : ' '}</code>
                      </div>
                    )
                  })}
                </pre>
              </Swap>
            </div>
          </div>

          <div className="flex h-10 items-center justify-between gap-3 border-t border-line px-4 text-[12.5px] text-ink-3">
            <Swap id={`${step}-${sample.lang}`} className="min-w-0"><span className="nums truncate">{steps[step].title} · {from === to ? `line ${from}` : `lines ${from}–${to}`}</span></Swap>
            <Swap id={told ? 'told' : 'quiet'} align="end" className={told ? 'min-w-0' : 'hidden min-w-0 sm:grid'}><span className="truncate">{told ? `${sample.label} on every page now` : 'Your language is remembered'}</span></Swap>
          </div>
        </div>
        {region}
      </section>
    </Kit>
  )
}
