// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check } from 'lucide-react'
import { animate, useAnimate } from 'motion/react'
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { useAnnouncer } from './announcer'
import { Button } from './button'
import { Swap } from './swap'
import { cn } from '../lib/cn'
import { useStill } from '../lib/still'

export type CodeState = 'typing' | 'checking' | 'wrong' | 'right'
export type CodeBoxes = {
  /** Slides the boxes together into one round spot, and says where that is on the screen. */
  gather: () => Promise<{ x: number; y: number }>
  /** Takes the boxes away, once something else is standing where they were. */
  hide: () => void
}
type Props = {
  length?: number
  /** Return why it’s wrong, or nothing if it’s right. */
  verify: (code: string) => Promise<string | undefined>
  /** Return why it couldn’t be sent, or nothing. */
  resend: () => Promise<string | void>
  waitSeconds?: number
  /** What it says before anything has happened, such as how long the code lasts. */
  note?: string
  autoFocus?: boolean
  onState?: (state: CodeState) => void
  ref?: Ref<CodeBoxes>
}

/**
 * The boxes and the line under them. One real text field sits on top of the boxes, so paste, autofill from
 * a text message and screen readers all work the way they do everywhere else.
 */
export function CodeEntry({ length = 6, verify, resend, waitSeconds = 30, note = 'It works for 10 minutes', autoFocus, onState, ref }: Props) {
  const [code, setCode] = useState('')
  const [caret, setCaret] = useState<[number, number]>([0, 0])
  const [focused, setFocused] = useState(false)
  const [state, setState] = useState<CodeState>('typing')
  const [why, setWhy] = useState('')
  const [left, setLeft] = useState(waitSeconds)
  const [resent, setResent] = useState<'' | 'sent' | 'failed'>('')
  const field = useRef<HTMLInputElement>(null)
  const [boxes, play] = useAnimate<HTMLDivElement>()
  const tried = useRef(0)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft(left - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  const tell = useRef(onState)
  useEffect(() => { tell.current = onState })
  useEffect(() => { tell.current?.(state) }, [state])
  useImperativeHandle(ref, () => ({
    async gather() {
      const all = [...boxes.current.querySelectorAll<HTMLElement>('[data-box]')], r = boxes.current.getBoundingClientRect(), mid = r.left + r.width / 2
      await Promise.all(all.flatMap((b) => {
        const own = b.getBoundingClientRect(), digit = b.firstElementChild
        return [animate(b, { x: mid - own.left - own.width / 2, scaleX: own.height / own.width, borderRadius: ['12px / 12px', `${own.width / 2}px / ${own.height / 2}px`] }, { duration: 0.36, ease: [0.45, 0, 0.15, 1] }), ...(digit ? [animate(digit, { opacity: 0 }, { duration: 0.12 })] : [])]
      }))
      return { x: mid, y: r.top + r.height / 2 }
    },
    hide() { if (boxes.current) boxes.current.style.visibility = 'hidden' },
  }), [boxes])

  const track = () => { const el = field.current; if (el) setCaret([el.selectionStart ?? 0, el.selectionEnd ?? 0]) }
  const check = async (full: string) => {
    const turn = ++tried.current
    setState('checking')
    const wrong = await verify(full).catch(() => 'We couldn’t check it. Try again')
    if (turn !== tried.current) return
    if (!wrong) {
      setState('right')
      say('Code accepted')
      field.current?.blur()
      return
    }
    setState('wrong')
    setWhy(wrong)
    if (!still) void play(boxes.current, { x: [0, -7, 6, -4, 2, 0] }, { duration: 0.34, ease: 'easeOut' })
    /* Keep what they typed and select it all: fix one digit, or type over the lot. */
    field.current?.focus()
    field.current?.select()
    track()
  }
  const change = (raw: string) => {
    /* "Your code is 407-192" pastes as 407192. */
    const next = raw.replace(/\D/g, '').slice(0, length)
    setCode(next)
    setState('typing')
    tried.current++
    requestAnimationFrame(track)
    if (next.length === length && next !== code) void check(next)
  }
  const done = state === 'right'
  const failed = state === 'typing' && resent === 'failed'

  return (
    <>
      <div ref={boxes} className="relative">
        <input
          ref={field}
          aria-label={`${length}-digit code`}
          aria-describedby={`${id}-note`}
          aria-invalid={state === 'wrong' || undefined}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          value={code}
          readOnly={state === 'checking' || done}
          onChange={(e) => change(e.target.value)}
          onFocus={() => { setFocused(true); requestAnimationFrame(track) }}
          onBlur={() => setFocused(false)}
          onSelect={track}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && code.length === length && state !== 'checking') { e.preventDefault(); void check(code) }
            /* Typing over a digit in the middle replaces it instead of pushing the rest along. */
            const el = e.currentTarget
            if (/^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && el.selectionStart === el.selectionEnd && code.length) { const i = Math.min(el.selectionStart!, length - 1); if (i < code.length) el.setSelectionRange(i, i + 1) }
          }}
          onPointerDown={(e) => {
            /* Clicking a box selects that digit. */
            if (e.button !== 0 || done) return
            e.preventDefault()
            const el = e.currentTarget
            const r = el.getBoundingClientRect()
            const i = Math.min(Math.floor(((e.clientX - r.left) / r.width) * length), code.length)
            el.focus()
            el.setSelectionRange(i, Math.min(i + 1, code.length))
            track()
          }}
          className="absolute inset-0 z-10 w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none selection:bg-transparent"
        />
        <div aria-hidden className="flex gap-2">
          {Array.from({ length }, (_, i) => {
            const char = code[i]
            const on = focused && !done && (caret[0] === caret[1] ? i === Math.min(caret[0], length - 1) : i >= caret[0] && i < caret[1])
            return (
              <span
                key={i}
                data-box
                className={cn(
                  'nums relative grid h-14 min-w-0 flex-1 place-items-center rounded-xl text-[22px] font-semibold transition-[background-color,box-shadow,color] duration-150',
                  i === length / 2 && 'ml-2',
                  done ? 'bg-ok-soft text-ok' : state === 'wrong' && !on ? 'shadow-[inset_0_0_0_1.5px_var(--bad)]' : on ? 'bg-live-soft shadow-[inset_0_0_0_2px_var(--live-line)]' : char ? 'shadow-[inset_0_0_0_1px_var(--line-2)]' : 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]',
                  state === 'checking' && 'code-wait',
                )}
                style={{ transitionDelay: done ? `${i * 35}ms` : undefined, animationDelay: state === 'checking' ? `${i * 70}ms` : undefined }}
              >
                {char !== undefined && <span key={char + i} className="code-digit">{char}</span>}
                {on && !char && <span className="code-caret h-6 w-0.5 rounded-full bg-live-line" />}
              </span>
            )
          })}
        </div>
      </div>

      <div id={`${id}-note`} className="mt-4 flex h-8 items-center justify-between gap-3 text-[13px]">
        <Swap id={state === 'typing' && resent ? resent : state} className="min-w-0">
          <span role={state === 'wrong' || failed ? 'alert' : undefined} className={cn('flex items-center gap-1.5', state === 'wrong' || failed ? 'text-bad' : done ? 'text-ok' : 'text-ink-2')}>
            {state === 'wrong' ? why : state === 'checking' ? 'Checking' : done ? <><Check className="size-3.5" strokeWidth={3} /> Code accepted</> : resent === 'sent' ? 'New code sent' : resent === 'failed' ? why : note}
          </span>
        </Swap>
        {!done && (
          <Button
            size="sm"
            variant="ghost"
            aria-disabled={left > 0 || undefined}
            className={cn('nums -mr-2', left > 0 && 'pointer-events-none text-ink-3')}
            onClick={async () => {
              if (left > 0) return
              setLeft(waitSeconds)
              const no = await resend().catch(() => 'We couldn’t send it. Try again')
              /* If a new one never left, the old one still works, so keep what they typed. */
              if (no) { setLeft(0); setWhy(no); setResent('failed'); setState('typing'); field.current?.focus(); return }
              change('')
              setResent('sent')
              say('New code sent')
              field.current?.focus()
            }}
          >
            {left > 0 ? `Resend in 0:${String(left).padStart(2, '0')}` : 'Send a new code'}
          </Button>
        )}
      </div>
      {region}
    </>
  )
}
