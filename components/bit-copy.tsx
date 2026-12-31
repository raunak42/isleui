'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { Copy, Eye, EyeOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

type Props = {
  /** Exactly what goes on the clipboard. */
  value: string
  /** What it's called, for the button's name: "Copy install command". */
  name: string
  /**
   * `code` for a command (monospace, icon button), `link` for something to send
   * (a worded button), `secret` for a key (hidden until revealed, copies either way).
   */
  kind?: 'code' | 'link' | 'secret'
  /** Shown before code, like "$". Not copied. */
  prompt?: string
  className?: string
}

const BACK_AFTER = 1600
const dots = (v: string) => '•'.repeat(Math.max(6, Math.min(12, v.length - 12)))

/**
 * On copy, the text that went to the clipboard lights up in the selection color
 * for a moment, left to right, so you see exactly what you're now holding. If the
 * browser won't allow it, the text is selected for you and the button says which
 * keys to press, instead of pretending it worked.
 */
export function BitCopy({ value, name, kind = 'code', prompt, className }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle')
  const [round, setRound] = useState(0)
  const [shown, setShown] = useState(false)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const text = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (state === 'idle') return
    const t = setTimeout(() => setState('idle'), state === 'manual' ? 4000 : BACK_AFTER)
    return () => clearTimeout(t)
  }, [state, round])

  const keys = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘C' : 'Ctrl+C'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setState('copied')
      setRound((r) => r + 1)
      say(kind === 'secret' ? 'Key copied' : 'Copied')
    } catch {
      /* Hidden keys can't be selected as text, so show them first. */
      setShown(true)
      requestAnimationFrame(() => text.current && getSelection()?.selectAllChildren(text.current))
      setState('manual')
      say(`Couldn’t copy. The text is selected, press ${keys}`)
    }
  }

  const masked = kind === 'secret' && !shown
  const visible = kind === 'link' ? value.replace(/^https?:\/\//, '') : value
  const mono = kind !== 'link'
  const face = cn(mono ? 'font-mono text-[13px] tracking-[-0.01em]' : 'text-[14px]', masked && 'tracking-[0.02em]')
  /* A hidden key keeps its first and last few characters in view at any width. Only the dots give way. */
  const body = masked ? (
    <>
      <span className="shrink-0">{value.slice(0, 8)}</span>
      {/* If they have to be cut, the cut fades rather than leaving half a dot. */}
      <span className="min-w-0 overflow-hidden whitespace-nowrap [mask-image:linear-gradient(to_left,transparent,black_4px)]">{dots(value)}</span>
      <span className="ml-[0.2em] shrink-0">{value.slice(-4)}</span>
    </>
  ) : visible

  return (
    <Kit>
      <div className={cn('flex h-11 w-full min-w-0 items-center gap-1 rounded-xl bg-sunken pr-1 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)]', className)}>
        {prompt && <span aria-hidden className="mr-1 shrink-0 font-mono text-[13px] text-ink-3 select-none">{prompt}</span>}
        <span className="relative min-w-0 flex-1">
          {masked && <span className="sr-only">Hidden key ending {value.slice(-4)}</span>}
          <span ref={text} aria-hidden={masked || undefined} className={cn(masked ? 'flex' : 'block truncate', face)}>
            {body}
          </span>
          {/* The same text again on top, in the selection colors, wiped on from the left then let go. */}
          {state === 'copied' && !still && (
            <motion.span
              key={round}
              aria-hidden
              className={cn('pointer-events-none absolute top-[-3px] left-[-3px] w-max max-w-[calc(100%+6px)] rounded-[5px] bg-live px-[3px] py-[3px] text-live-ink', masked ? 'flex' : 'block truncate', face)}
              initial={{ clipPath: 'inset(0 100% 0 0 round 5px)', opacity: 1 }}
              animate={{ clipPath: 'inset(0 0% 0 0 round 5px)', opacity: [1, 1, 0] }}
              transition={{ clipPath: { duration: 0.32, ease }, opacity: { duration: 1.1, times: [0, 0.45, 1], ease: 'easeOut' } }}
            >
              {body}
            </motion.span>
          )}
        </span>

        {kind === 'secret' && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? 'Hide key' : 'Show key'}
            aria-pressed={shown}
            className="press grid size-9 shrink-0 place-items-center rounded-[9px] text-ink-3 hover:bg-hover hover:text-ink"
          >
            <Flip id={shown ? 'hide' : 'show'}>{shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Flip>
          </button>
        )}

        {kind === 'link' ? (
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={state === 'copied' ? `${name}: copied` : name}
            className="press inline-grid h-9 shrink-0 place-items-center rounded-[9px] bg-raised px-3.5 text-[13.5px] font-medium shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]"
          >
            {/* Both labels share one cell, so the button keeps its width. */}
            {(['idle', 'copied', 'manual'] as const).map((s) => (
              <motion.span
                key={s}
                aria-hidden
                initial={false}
                className="inline-flex items-center gap-1.5 [grid-area:1/1]"
                animate={state === s ? { opacity: 1, y: still ? 0 : [4, 0] } : { opacity: 0, y: still ? 0 : -4 }}
                transition={state === s ? { ...enter, delay: 0.03 } : exit}
              >
                {s === 'copied' && <Tick on={state === 'copied'} still={still} />}
                {s === 'idle' ? 'Copy link' : s === 'copied' ? 'Copied' : `Press ${keys}`}
              </motion.span>
            ))}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void copy()}
            aria-label={state === 'copied' ? `${name}: copied` : name}
            title={state === 'manual' ? `Press ${keys}` : undefined}
            className={cn('press grid size-9 shrink-0 place-items-center rounded-[9px] hover:bg-hover hover:text-ink', state === 'copied' ? 'text-ok' : 'text-ink-2')}
          >
            <Flip id={state}>
              {state === 'copied' ? <Tick on still={still} big /> : state === 'manual' ? <span className="text-[11px] font-semibold tracking-tight">{keys}</span> : <Copy className="size-4" />}
            </Flip>
          </button>
        )}
        {region}
      </div>
    </Kit>
  )
}

/* Icons trade places with a small scale and blur, which reads as one thing turning into another. */
function Flip({ id, children }: { id: string; children: React.ReactNode }) {
  const still = useStill()
  return (
    <span className="grid place-items-center">
      <AnimatePresence initial={false}>
        <motion.span
          key={id}
          className="grid place-items-center [grid-area:1/1]"
          initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.5, filter: 'blur(3px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transition: { duration: 0.22, ease } }}
          exit={still ? { opacity: 0, transition: exit } : { opacity: 0, scale: 0.5, filter: 'blur(3px)', transition: exit }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

function Tick({ on, still, big }: { on: boolean; still: boolean; big?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className={cn(big ? 'size-[17px]' : 'size-3.5', 'text-ok')} aria-hidden>
      <motion.path
        d="M3.4 8.6 6.5 11.5 12.6 4.8"
        fill="none"
        stroke="currentColor"
        strokeWidth={big ? 1.9 : 2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: still ? 1 : 0 }}
        animate={{ pathLength: on || still ? 1 : 0 }}
        transition={{ duration: still ? 0 : 0.3, ease, delay: 0.06 }}
      />
    </svg>
  )
}
