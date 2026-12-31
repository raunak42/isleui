'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Switch } from './ui/switch'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { useStill } from './lib/still'

export type AccessPrefs = { size: number; bold: boolean; spacing: boolean; contrast: boolean; underline: boolean; calm: boolean }
export type SampleNote = { book: string; title: string; meta: string; body: string[]; link: string; saved: string }
type Props = {
  note: SampleNote
  value?: Partial<AccessPrefs>
  onChange?: (prefs: AccessPrefs) => void
}

const SIZES = [{ px: 14, name: 'Small' }, { px: 16, name: 'Default' }, { px: 18, name: 'Large' }, { px: 20.5, name: 'Larger' }, { px: 23.5, name: 'Largest' }]
const BASE: AccessPrefs = { size: 1, bold: false, spacing: false, contrast: false, underline: false, calm: false }
const TOGGLES: { k: Exclude<keyof AccessPrefs, 'size'>; label: string; hint: string }[] = [
  { k: 'bold', label: 'Bolder text', hint: 'Heavier strokes on every letter' },
  { k: 'spacing', label: 'Easier spacing', hint: 'More room between letters, words and lines' },
  { k: 'contrast', label: 'Higher contrast', hint: 'Darker text and firmer edges' },
  { k: 'underline', label: 'Underline links', hint: 'So links never rely on color alone' },
  { k: 'calm', label: 'Reduce motion', hint: 'Things fade in place instead of moving' },
]

/**
 * Accessibility settings that show their effect the moment you touch them, on a real note. The letters themselves
 * grow, thicken and loosen as you go, because the font can change smoothly rather than jumping between sizes, so
 * you can stop exactly where reading feels easy. Turn on reduce motion and even the preview stops easing.
 */
export function PrefsAccess({ note, value, onChange }: Props) {
  const [p, setP] = useState<AccessPrefs>({ ...BASE, ...value })
  const id = useId()
  const [say, region] = useAnnouncer()
  const still = useStill()
  const changed = (Object.keys(BASE) as (keyof AccessPrefs)[]).some((k) => p[k] !== BASE[k])

  const set = (next: AccessPrefs, what: string) => { setP(next); onChange?.(next); say(what) }
  const calm = p.calm || still

  const vars = {
    '--fs': `${SIZES[p.size].px}px`,
    '--fw': p.bold ? 560 : 400,
    '--ls': p.spacing ? '0.03em' : '0em',
    '--ws': p.spacing ? '0.1em' : '0em',
    '--lh': p.spacing ? 1.85 : 1.55,
  } as CSSProperties

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="grid w-full max-w-[920px] gap-2 rounded-[24px] bg-surface p-2 shadow-1 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* The note, set the way you've asked for. */}
        <div aria-hidden className="relative h-[400px] overflow-hidden rounded-[18px] p-6 [background:radial-gradient(110%_80%_at_0%_0%,oklch(0.95_0.035_190),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.95_0.04_60),transparent_65%),var(--sunken)] max-sm:p-3 md:h-auto md:min-h-[460px] dark:[background:radial-gradient(110%_80%_at_0%_0%,oklch(0.28_0.035_200),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.26_0.035_60),transparent_65%),var(--sunken)]">
          <div
            className={cn(
              'h-full overflow-hidden rounded-[14px] bg-raised px-7 pt-7 transition-shadow duration-300 max-sm:px-5 max-sm:pt-5',
              p.contrast ? 'shadow-[0_0_0_1.5px_var(--ink)]' : 'shadow-1',
            )}
          >
            <div
              className={cn('text-ink', calm ? 'transition-none' : 'transition-[font-size,font-weight,letter-spacing,word-spacing,line-height] duration-[420ms] ease-[var(--ease-out)]')}
              style={{ ...vars, fontSize: 'var(--fs)', fontWeight: 'var(--fw)', letterSpacing: 'var(--ls)', wordSpacing: 'var(--ws)', lineHeight: 'var(--lh)' } as CSSProperties}
            >
              <p className={cn('text-[0.78em] transition-colors duration-300', p.contrast ? 'text-ink-2' : 'text-ink-3')}>{note.book}</p>
              <p className="mt-[0.2em] text-[1.55em] leading-[1.2] font-semibold tracking-[-0.015em]" style={{ fontWeight: p.bold ? 680 : 600 }}>{note.title}</p>
              <p className={cn('mt-[0.35em] text-[0.8em] transition-colors duration-300', p.contrast ? 'text-ink-2' : 'text-ink-3')}>{note.meta}</p>
              {note.body.map((t, i) => (
                <p key={i} className={cn('mt-[0.8em] text-pretty transition-colors duration-300', p.contrast ? 'text-ink' : 'text-ink-2')}>
                  {t}
                  {i === note.body.length - 1 && <> <span className={cn('text-info decoration-[0.08em] underline-offset-[0.18em] transition-[text-decoration-color] duration-300', p.underline ? 'underline decoration-current' : 'underline decoration-transparent')} style={{ fontWeight: p.bold ? 640 : 520 }}>{note.link}</span></>}
                </p>
              ))}
            </div>
          </div>
          {/* Where the page goes on below the fold. */}
          <div className="pointer-events-none absolute inset-x-6 bottom-6 h-16 rounded-b-[12px] bg-gradient-to-t from-raised to-transparent max-sm:inset-x-3 max-sm:bottom-3" />
          <Saved text={note.saved} calm={calm} contrast={p.contrast} />
        </div>

        <div className="flex min-w-0 flex-col px-4 pt-5 pb-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-h`} className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">Accessibility</h2>
            <button
              type="button"
              onClick={() => set({ ...BASE }, 'Back to the defaults')}
              tabIndex={changed ? 0 : -1}
              aria-hidden={!changed}
              className={cn('press -my-1 -mr-1.5 flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 transition-opacity duration-200 hover:bg-hover hover:text-ink', !changed && 'pointer-events-none opacity-0')}
            >
              <RotateCcw className="size-3.5" strokeWidth={2.25} />Reset
            </button>
          </div>
          <p className="mt-0.5 text-[13.5px] text-pretty text-ink-2">Every change shows on the note as you make it.</p>

          <Size value={p.size} onChange={(i) => set({ ...p, size: i }, `Text size ${SIZES[i].name}`)} />

          <ul className="mt-2 divide-y divide-line">
            {TOGGLES.map((t) => (
              <li key={t.k} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p id={`${id}-${t.k}`} className="text-[14px] font-medium">{t.label}</p>
                  <p className="text-[12.5px] text-pretty text-ink-3">{t.hint}</p>
                </div>
                <Switch on={p[t.k]} onChange={(on) => set({ ...p, [t.k]: on }, `${t.label} ${on ? 'on' : 'off'}`)} label={t.label} />
              </li>
            ))}
          </ul>
        </div>
        {region}
      </section>
    </Kit>
  )
}

/* ---------- Text size: five stops, dragged or stepped. ---------- */

function Size({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const [held, setHeld] = useState(false)
  const at = (x: number) => { const r = track.current!.getBoundingClientRect(); return clamp(Math.round(((x - r.left) / r.width) * (SIZES.length - 1)), 0, SIZES.length - 1) }
  const go = (i: number) => { if (i !== value) onChange(i) }
  const pct = (i: number) => `${(i / (SIZES.length - 1)) * 100}%`

  return (
    <div className="mt-6">
      <div className="flex items-baseline justify-between text-[14px]">
        <span className="font-medium">Text size</span>
        <span className="text-[13px] text-ink-2"><Swap id={SIZES[value].name} align="end">{SIZES[value].name}</Swap></span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span aria-hidden className="w-3 text-center text-[12px] font-medium text-ink-3">A</span>
        <div
          ref={track}
          role="slider"
          tabIndex={0}
          aria-label="Text size"
          aria-valuemin={0}
          aria-valuemax={SIZES.length - 1}
          aria-valuenow={value}
          aria-valuetext={SIZES[value].name}
          onKeyDown={(e) => {
            const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
            if (by) { e.preventDefault(); go(clamp(value + by, 0, SIZES.length - 1)) }
            if (e.key === 'Home') { e.preventDefault(); go(0) }
            if (e.key === 'End') { e.preventDefault(); go(SIZES.length - 1) }
          }}
          onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); go(at(e.clientX)) }}
          onPointerMove={(e) => { if (held) go(at(e.clientX)) }}
          onPointerUp={() => setHeld(false)}
          onPointerCancel={() => setHeld(false)}
          className={cn('relative h-9 flex-1 touch-none rounded-full outline-offset-4 select-none', held ? 'cursor-grabbing' : 'cursor-pointer')}
        >
          <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line-2" />
          <span className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-ink transition-[width] duration-300 ease-[var(--ease-out)]" style={{ width: pct(value) }} />
          {SIZES.map((s, i) => i > 0 && i < SIZES.length - 1 && (
            <span key={s.name} className={cn('absolute top-1/2 size-1.5 -translate-1/2 rounded-full transition-colors duration-300', i <= value ? 'bg-surface/70' : 'bg-ink-3/50')} style={{ left: pct(i) }} />
          ))}
          <span
            className={cn('absolute top-1/2 grid size-6 -translate-1/2 place-items-center rounded-full bg-raised shadow-[0_0_0_1px_var(--line-2),0_2px_6px_oklch(0_0_0/0.18)] transition-[left,scale] duration-300 ease-[var(--ease-out)]', held && 'scale-110')}
            style={{ left: pct(value) }}
          />
        </div>
        <span aria-hidden className="w-4 text-center text-[19px] leading-none font-medium text-ink-3">A</span>
      </div>
    </div>
  )
}

/* ---------- Something that moves, so reduce motion has something to calm. ---------- */

function Saved({ text, calm, contrast }: { text: string; calm: boolean; contrast: boolean }) {
  const [show, setShow] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let seen = false, t = 0
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting })
    if (box.current) io.observe(box.current)
    const loop = (on: boolean) => { t = window.setTimeout(() => { if (seen && !document.hidden) setShow(on); loop(!on) }, on ? 2200 : 1900) }
    loop(true)
    return () => { clearTimeout(t); io.disconnect() }
  }, [])
  return (
    <div ref={box} className="pointer-events-none absolute inset-x-0 bottom-11 flex justify-center max-sm:bottom-7">
      <AnimatePresence>
        {show && (
          <motion.span
            key="saved"
            className={cn('flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[13px] font-medium text-surface shadow-2', contrast && 'shadow-[0_0_0_2px_var(--surface),0_0_0_3.5px_var(--ink)]')}
            initial={calm ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: calm ? { duration: 0.25 } : { type: 'spring', visualDuration: 0.4, bounce: 0.2 } }}
            exit={calm ? { opacity: 0, transition: { duration: 0.2 } } : { opacity: 0, y: 10, transition: { duration: 0.2 } }}
          >
            <Check className="size-3.5" strokeWidth={2.75} />{text}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  )
}
