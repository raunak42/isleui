'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Copy } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease, enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type Manager = 'npm' | 'pnpm' | 'yarn' | 'bun'
const MANAGERS: Manager[] = ['npm', 'pnpm', 'yarn', 'bun']

/**
 * `add` installs packages, `run` runs a package's command once without installing it.
 * Give `commands` instead when a step doesn't fit either, one line per manager.
 */
export type Step = { title: string; note?: string } & ({ add: string; dev?: boolean } | { run: string } | { commands: Record<Manager, string> })
type Props = { name: string; about?: string; version?: string; steps: Step[] }

const line = (s: Step, m: Manager) => {
  if ('commands' in s) return s.commands[m]
  if ('run' in s) return `${{ npm: 'npx', pnpm: 'pnpm dlx', yarn: 'yarn dlx', bun: 'bunx' }[m]} ${s.run}`
  const dev = s.dev ? { npm: ' -D', pnpm: ' -D', yarn: ' -D', bun: ' -d' }[m] : ''
  return `${m === 'npm' ? 'npm install' : `${m} add`}${dev} ${s.add}`
}

/*
  One choice for the whole page, and for next time. Pick pnpm in one block and every other block
  on the page changes with it, and so does a tab in another window.
*/
const KEY = 'isle:package-manager'
const heard = new Set<() => void>()
let chosen: Manager | null = null
const read = (): Manager => {
  if (chosen) return chosen
  try { const v = localStorage.getItem(KEY) as Manager | null; if (v && MANAGERS.includes(v)) return (chosen = v) } catch { /* private mode */ }
  return 'npm'
}
const choose = (m: Manager) => {
  chosen = m
  try { localStorage.setItem(KEY, m) } catch { /* private mode */ }
  heard.forEach((tell) => tell())
}
const listen = (tell: () => void) => {
  heard.add(tell)
  const other = (e: StorageEvent) => { if (e.key === KEY) { chosen = null; tell() } }
  addEventListener('storage', other)
  return () => { heard.delete(tell); removeEventListener('storage', other) }
}
const useManager = () => useSyncExternalStore(listen, read, () => 'npm' as Manager)

/*
  Each word keeps who it is across a change: a word both commands share glides to its new place,
  and only the words that differ fade into each other. Letter by letter looked clever and read as noise.
*/
type Glyph = { id: number; ch: string }
let ids = 0
function carry(was: Glyph[], text: string): Glyph[] {
  const old: Glyph[][] = [[]]
  for (const g of was) g.ch === ' ' ? old.push([]) : old.at(-1)!.push(g)
  const a = old.map((w) => w.map((g) => g.ch).join('')), b = text.split(' '), n = a.length, m = b.length
  const lcs = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  const out: Glyph[] = []
  let i = 0, j = 0
  while (j < m) {
    if (j > 0) out.push({ id: ++ids, ch: ' ' })
    if (i < n && a[i] === b[j]) { out.push(...old[i]); i++; j++ }
    else if (i < n && lcs[i + 1][j] >= lcs[i][j + 1]) { i++; j > 0 && out.pop(); continue }
    else out.push(...fresh(b[j++]))
  }
  return out
}
const fresh = (text: string) => [...text].map((ch) => ({ id: ++ids, ch }))

/** Package-manager tabs whose commands rearrange themselves instead of being swapped, and a copy that shows you exactly what it took. */
export function OpsInstall({ name, about, version, steps }: Props) {
  const manager = useManager()
  const still = useStill()
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const [say, region] = useAnnouncer()
  const pill = useId()

  const key = (e: KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: MANAGERS.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const m = MANAGERS[(to + MANAGERS.length) % MANAGERS.length]
    choose(m)
    tabs.current[MANAGERS.indexOf(m)]?.focus()
  }

  return (
    <Kit>
      <section aria-label={`Install ${name}`} className="w-full max-w-[600px] rounded-[20px] bg-surface p-5 shadow-2 sm:p-7">
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[22px] leading-7 font-semibold tracking-[-0.015em] text-pretty">{name}</h3>
            {about && <p className="mt-1 text-[14px] text-pretty text-ink-2">{about}</p>}
          </div>
          {version && <span className="nums mt-1 shrink-0 rounded-full bg-sunken px-2.5 py-0.5 font-mono text-[12px] leading-5 text-ink-2">{version}</span>}
        </header>

        <div role="tablist" aria-label="Package manager" className="mt-6 inline-flex rounded-[11px] bg-sunken p-[3px]">
          {MANAGERS.map((m, i) => {
            const on = m === manager
            return (
              <button
                key={m}
                ref={(el) => { tabs.current[i] = el }}
                type="button"
                role="tab"
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => { if (!on) { choose(m); say(`Showing ${m} commands`) } }}
                onKeyDown={(e) => key(e, i)}
                className={cn('relative h-8 rounded-lg px-3.5 font-mono text-[13px] transition-colors duration-150 sm:px-4', on ? 'cursor-default text-ink' : 'text-ink-3 hover:text-ink')}
              >
                {on && <motion.span layoutId={pill} transition={still ? { duration: 0 } : move} className="absolute inset-0 rounded-lg bg-raised shadow-1" />}
                <span className="relative">{m}</span>
              </button>
            )
          })}
        </div>

        <ol className="mt-4 space-y-5">
          {steps.map((s, i) => (
            <li key={s.title}>
              {steps.length > 1 && (
                <p className="mb-2 flex items-baseline gap-2 text-[13px] font-medium text-ink-2">
                  <span className="nums text-ink-3">{i + 1}</span>
                  {s.title}
                </p>
              )}
              <Command text={line(s, manager)} still={still} say={say} />
              {s.note && <p className="mt-2 text-[13px] text-pretty text-ink-3">{s.note}</p>}
            </li>
          ))}
        </ol>
        {region}
      </section>
    </Kit>
  )
}

function Command({ text, still, say }: { text: string; still: boolean; say: (s: string) => void }) {
  const [state, setState] = useState(() => ({ text, glyphs: fresh(text) }))
  if (state.text !== text) setState({ text, glyphs: carry(state.glyphs, text) })
  const [copied, setCopied] = useState<{ n: number; how: 'done' | 'keys' } | null>(null)
  const real = useRef<HTMLSpanElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  /* A different command is a different thing to copy. */
  useEffect(() => { clearTimeout(timer.current); setCopied(null) }, [text])

  const copy = async () => {
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(text)
      setCopied((c) => ({ n: (c?.n ?? 0) + 1, how: 'done' }))
      say(`Copied ${text}`)
      timer.current = setTimeout(() => setCopied(null), 2000)
    } catch {
      /* The browser said no. Select it so one keypress finishes the job, and say which one. */
      const sel = getSelection(), r = document.createRange()
      if (real.current && sel) { r.selectNodeContents(real.current); sel.removeAllRanges(); sel.addRange(r) }
      const keys = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C'
      setCopied((c) => ({ n: (c?.n ?? 0) + 1, how: 'keys' }))
      say(`Couldn’t copy by itself. It’s selected, press ${keys}`)
      timer.current = setTimeout(() => setCopied(null), 4000)
    }
  }
  const tone = tones(text)
  const keys = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C'
  const done = copied?.how === 'done'

  return (
    <div className={cn('relative flex items-center gap-3 overflow-hidden rounded-[14px] bg-sunken pr-2 pl-4 shadow-[inset_0_0_0_1px_var(--line)] sm:pl-5', 'h-14')}>
      {/* The light that runs along what you copied, so you can see it was all of it. */}
      <AnimatePresence>
        {done && !still && (
          <motion.span
            key={copied.n}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-[radial-gradient(closest-side,oklch(0.84_0.1_186/0.7),transparent)] dark:bg-[radial-gradient(closest-side,oklch(0.6_0.1_186/0.45),transparent)]"
            initial={{ x: '-100%', opacity: 1 }}
            animate={{ x: '260%', opacity: 1, transition: { duration: 0.7, ease } }}
            exit={{ opacity: 0, transition: exit }}
          />
        )}
      </AnimatePresence>
      <span aria-hidden className={cn('relative shrink-0 font-mono text-ink-3 select-none', 'text-[15px] sm:text-[18px]')}>$</span>
      <div className={cn('relative min-w-0 flex-1 overflow-x-auto overflow-y-hidden py-2 font-mono [scrollbar-width:none]', 'text-[15px] sm:text-[18px]')}>
        <span className="relative block h-[1.4em] leading-[1.4em]" style={{ width: `${text.length}ch` }}>
          {/* The words you select and copy by hand. They sit under the moving letters, exactly in line with them. */}
          <span ref={real} className="absolute inset-0 whitespace-pre text-transparent selection:bg-[oklch(0.86_0.09_186/0.45)] dark:selection:bg-[oklch(0.55_0.09_186/0.5)]">{text}</span>
          <span aria-hidden className="pointer-events-none absolute inset-0">
            <AnimatePresence initial={false}>
              {state.glyphs.map((g, i) => g.ch !== ' ' && (
                <motion.span
                  key={g.id}
                  className={cn('absolute top-0 left-0', tone[i])}
                  initial={{ x: `${i}ch`, opacity: 0, y: '0.35em', filter: 'blur(3px)' }}
                  animate={{ x: `${i}ch`, opacity: 1, y: done && !still ? ['0em', '-0.12em', '0em'] : '0em', filter: 'blur(0px)', transition: still ? { duration: 0 } : { x: move, opacity: { ...enter, delay: 0.06 }, filter: { ...enter, delay: 0.06 }, y: done ? { duration: 0.42, ease, delay: 0.05 + i * 0.013 } : { ...enter, delay: 0.06 } } }}
                  exit={{ opacity: 0, y: '-0.35em', filter: 'blur(3px)', transition: still ? { duration: 0 } : exit }}
                >{g.ch}</motion.span>
              ))}
            </AnimatePresence>
          </span>
        </span>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={done ? 'Copied' : `Copy ${text}`}
        className={cn('press relative flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200', done ? 'bg-surface text-ok shadow-1' : 'text-ink-2 hover:bg-surface hover:text-ink hover:shadow-1')}
      >
        <span className="relative grid size-4 place-items-center">
          <AnimatePresence initial={false}>
            <motion.span
              key={done ? 'check' : 'copy'}
              className="absolute inset-0 grid place-items-center"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1, transition: still ? { duration: 0 } : enter }}
              exit={{ opacity: 0, scale: 0.6, transition: still ? { duration: 0 } : exit }}
            >
              {done ? <Check className="size-4" strokeWidth={2.4} /> : <Copy className="size-[15px]" strokeWidth={2} />}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="hidden sm:inline"><Swap id={copied ? copied.how : 'idle'} align="start">{copied?.how === 'keys' ? `Press ${keys}` : done ? 'Copied' : 'Copy'}</Swap></span>
      </button>
    </div>
  )
}

/* The tool and its verb in ink, flags quieter, and what you're installing in the sea color, so the eye finds the name first. */
const SEA = 'text-[oklch(0.46_0.085_200)] dark:text-[oklch(0.85_0.075_188)]'
function tones(text: string) {
  const words = text.split(' '), head = ['npx', 'bunx'].includes(words[0]) ? 1 : 2
  return words.flatMap((w, n) => [...Array(w.length).fill(n < head ? 'text-ink' : w.startsWith('-') ? 'text-ink-3' : SEA), ''])
}
