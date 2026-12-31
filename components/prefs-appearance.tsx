'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Search } from 'lucide-react'
import { animate } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

export type Look = {
  id: string
  name: string
  /** One plain line about who it's for. */
  note: string
  /** The room the preview sits in. */
  room: string
  bg: string
  side: string
  ink: string
  ink2: string
  line: string
  accent: string
  accentInk: string
  /** The photo in the note, through this look: a CSS filter. */
  photo?: string
  /** Body text weight, for looks that need firmer type. */
  weight?: number
  /** Edges drawn as real lines rather than soft shadows. */
  edges?: boolean
  /** Links underlined, not only colored. */
  underline?: boolean
}
export type SampleNote = {
  notebooks: { name: string; count: number }[]
  title: string
  meta: string
  tasks: { text: string; done?: boolean }[]
  body: string
  photo: string
  tags: string[]
}
type Props = {
  looks: Look[]
  value?: string
  onChange?: (id: string) => void
  note: SampleNote
}
type Layer = { key: number; look: Look; x: number; y: number }

/**
 * The whole app, small, sitting in a room. Pick a look and it washes over the preview in a circle that starts at
 * the button you pressed, room light and all, so you see light, dark, calm and high contrast on the screens you
 * actually use rather than on four gray squares. Picking again mid-wash just starts another circle on top.
 */
export function PrefsAppearance({ looks, value, onChange, note }: Props) {
  const [pick, setPick] = useState(() => Math.max(0, looks.findIndex((l) => l.id === value)))
  const [layers, setLayers] = useState<Layer[]>(() => [{ key: 0, look: looks[pick], x: 0, y: 0 }])
  const stage = useRef<HTMLDivElement>(null)
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const seq = useRef(1)
  const id = useId()
  const [say, region] = useAnnouncer()
  const look = looks[pick]

  const choose = (i: number, focus = false) => {
    if (focus) tiles.current[i]?.focus()
    if (i === pick) return
    setPick(i)
    onChange?.(looks[i].id)
    say(`${looks[i].name}. ${looks[i].note}`)
    /* The circle starts where the tile is, which sits below the preview, so it rises into it. */
    const s = stage.current?.getBoundingClientRect(), t = tiles.current[i]?.getBoundingClientRect()
    const x = s && t ? t.left + t.width / 2 - s.left : 0, y = s && t ? t.top + t.height / 2 - s.top : 0
    setLayers((all) => [...all, { key: seq.current++, look: looks[i], x, y }])
  }
  /* Once a circle has covered everything, the ones under it go. */
  const covered = (key: number) => setLayers((all) => all.filter((l) => l.key >= key))

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="w-full max-w-[920px] rounded-[28px] bg-surface p-2.5 shadow-1">
        <div ref={stage} className="relative isolate h-[440px] overflow-hidden rounded-[20px] max-sm:h-[400px]" aria-hidden>
          {layers.map((l, i) => <Wash key={l.key} layer={l} first={i === 0} onDone={() => covered(l.key)}><Scene look={l.look} note={note} /></Wash>)}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 px-4 pt-6 pb-1 sm:px-5">
          <div className="min-w-0">
            <h2 id={`${id}-h`} className="text-[22px] leading-7 font-semibold tracking-[-0.02em]">Appearance</h2>
            <p className="mt-1 text-[13.5px] text-pretty text-ink-2">Changes apply as you pick, everywhere you use the app.</p>
          </div>
        </div>

        <div role="radiogroup" aria-labelledby={`${id}-h`} className="grid grid-cols-2 gap-2 px-2 pt-4 pb-2 sm:grid-cols-4 sm:px-3">
          {looks.map((l, i) => (
            <button
              key={l.id}
              ref={(el) => { tiles.current[i] = el }}
              type="button"
              role="radio"
              aria-checked={i === pick}
              aria-describedby={`${id}-${l.id}`}
              tabIndex={i === pick ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                if (!by) return
                e.preventDefault()
                choose((pick + by + looks.length) % looks.length, true)
              }}
              className={cn(
                'press group/tile flex min-w-0 flex-col gap-2.5 rounded-[16px] p-2 pb-2.5 text-left [--press-to:0.98]',
                i !== pick && "hover:bg-hover",
              )}
            >
              <Thumb look={l} on={i === pick} />
              <span className="flex items-center gap-1.5 px-1 text-[13.5px] font-medium">
                {l.name}
                <Check aria-hidden className={cn('size-3.5 transition-opacity duration-200', i === pick ? 'opacity-100' : 'opacity-0')} strokeWidth={2.5} />
              </span>
              <span id={`${id}-${l.id}`} className="sr-only">{l.note}</span>
            </button>
          ))}
        </div>
        <p className="min-h-10 px-4 pt-1 pb-3 text-[13px] leading-5 text-pretty text-ink-3 sm:px-5"><Swap id={look.id}>{look.note}</Swap></p>
        {region}
      </section>
    </Kit>
  )
}

/* ---------- One look, washing in from a point. ---------- */

function Wash({ layer, first, onDone, children }: { layer: Layer; first: boolean; onDone: () => void; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null)
  const still = useStill()
  const done = useRef(onDone)
  useEffect(() => { done.current = onDone })

  useLayoutEffect(() => {
    const box = el.current!
    if (first) return
    const w = box.offsetWidth, h = box.offsetHeight, { x, y } = layer
    /* Far enough to reach the furthest corner, plus the soft edge. */
    const far = Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) + 60
    if (still) {
      const a = animate(box, { opacity: [0, 1] }, { duration: 0.18, ease, onComplete: () => done.current() })
      return () => a.stop()
    }
    /* A feathered edge, like light coming in, not a hard cut. */
    const at = (r: number) => { box.style.maskImage = `radial-gradient(circle at ${x}px ${y}px, #000 ${Math.max(0, r - 36)}px, transparent ${r}px)` }
    at(0)
    const a = animate(0, far, {
      duration: 0.95,
      ease: [0.4, 0.1, 0.2, 1],
      onUpdate: at,
      onComplete: () => { box.style.maskImage = ''; done.current() },
    })
    return () => a.stop()
    // A layer washes in once, from where it was made.
  }, [])

  return <div ref={el} className="absolute inset-0 will-change-[mask-image]">{children}</div>
}

/* ---------- The app itself, drawn in a look. ---------- */

const vars = (l: Look) => ({
  '--a-room': l.room, '--a-bg': l.bg, '--a-side': l.side, '--a-ink': l.ink, '--a-ink2': l.ink2, '--a-line': l.line,
  '--a-accent': l.accent, '--a-accent-ink': l.accentInk, '--a-photo': l.photo ?? 'none', '--a-w': l.weight ?? 400,
  '--a-edge': l.edges ? `0 0 0 1.5px ${l.ink}` : `0 0 0 1px ${l.line}`,
}) as CSSProperties

function Scene({ look, note }: { look: Look; note: SampleNote }) {
  const u = look.underline ? 'underline decoration-[1.5px] underline-offset-2' : ''
  return (
    <div className="@container absolute inset-0 text-(--a-ink)" style={{ ...vars(look), background: look.room }}>
      {/* Soft window light falling into the room from the top left. */}
      <div className="absolute inset-0 bg-[radial-gradient(80%_70%_at_20%_0%,oklch(1_0_0/0.4),transparent_70%)] mix-blend-soft-light" />
      <div
        className="absolute inset-x-5 top-6 -bottom-8 flex flex-col overflow-hidden rounded-[14px] bg-(--a-bg) @[560px]:inset-x-14 @[560px]:top-12"
        style={{ boxShadow: `var(--a-edge), 0 2px 6px -2px oklch(0 0 0 / 0.12), 0 30px 60px -24px oklch(0 0 0 / 0.35)` }}
      >
        <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-(--a-line) px-4">
          {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-(--a-line) shadow-[inset_0_0_0_1px_var(--a-line)]" />)}
          <span className="mx-auto flex h-6 w-[min(260px,60%)] max-@[560px]:mr-0 items-center gap-1.5 rounded-md bg-(--a-side) px-2.5 text-[11.5px] text-(--a-ink2) shadow-(--a-edge)">
            <Search className="size-3" strokeWidth={2} />Search notes
          </span>
          <span className="w-[38px] max-@[560px]:hidden" />
        </div>
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-[176px] shrink-0 flex-col gap-0.5 border-r border-(--a-line) bg-(--a-side) p-3 @[560px]:flex">
            <p className="px-2 pt-1 pb-1.5 text-[11px] font-medium text-(--a-ink2)">Notebooks</p>
            {note.notebooks.map((n, i) => (
              <span key={n.name} className={cn('flex h-7 items-center justify-between rounded-md px-2 text-[12.5px]', i === 0 && 'bg-(--a-bg) shadow-(--a-edge)')} style={{ fontWeight: i === 0 ? 560 : 'var(--a-w)' }}>
                {n.name}<span className="nums text-[11px] text-(--a-ink2)">{n.count}</span>
              </span>
            ))}
          </aside>
          <article className="min-w-0 flex-1 px-6 pt-6 @[560px]:px-9 @[560px]:pt-8" style={{ fontWeight: 'var(--a-w)' }}>
            <p className="text-[11.5px] text-(--a-ink2)">{note.notebooks[0].name}</p>
            <h3 className="mt-1 text-[21px] leading-7 font-semibold tracking-[-0.02em] @[560px]:text-[24px] @[560px]:leading-8">{note.title}</h3>
            <p className="mt-1 text-[12px] text-(--a-ink2)">{note.meta}</p>
            <ul className="mt-4 space-y-2">
              {note.tasks.map((t) => (
                <li key={t.text} className="flex items-center gap-2.5 text-[13px]">
                  <span className={cn('grid size-4 shrink-0 place-items-center rounded-[5px]', t.done ? 'bg-(--a-accent) text-(--a-accent-ink)' : 'shadow-[inset_0_0_0_1.5px_var(--a-ink2)]')}>
                    {t.done && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span className={cn(t.done && 'text-(--a-ink2) line-through decoration-(--a-ink2)')}>{t.text}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 max-w-[52ch] text-[13px] leading-[21px] text-(--a-ink2)">
              {note.body} <span className={cn('text-(--a-accent)', u)} style={{ fontWeight: 560 }}>See last year's plan</span>
            </p>
            <figure className="mt-4">
              <div className="h-[92px] max-w-[440px] rounded-[10px] shadow-(--a-edge) @[560px]:h-[104px]" style={{ filter: 'var(--a-photo)', background: POND }} />
              <figcaption className="mt-1.5 text-[11px] text-(--a-ink2)">{note.photo}</figcaption>
            </figure>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {note.tags.map((t) => <span key={t} className="rounded-full bg-(--a-side) px-2 py-0.5 text-[11px] text-(--a-ink2) shadow-(--a-edge)">{t}</span>)}
            </div>
          </article>
        </div>
      </div>
    </div>
  )
}

/* A pond on a still morning, out of soft light alone: sky at the top, reeds at the edge, the water darker below. */
const POND = [
  'radial-gradient(60% 50% at 72% 30%, oklch(0.97 0.03 80 / 0.9), transparent 70%)',
  'radial-gradient(40% 60% at 8% 100%, oklch(0.55 0.08 150 / 0.85), transparent 70%)',
  'radial-gradient(30% 50% at 96% 96%, oklch(0.5 0.07 155 / 0.8), transparent 70%)',
  'linear-gradient(to bottom, oklch(0.88 0.04 220) 0%, oklch(0.9 0.035 200) 42%, oklch(0.74 0.06 195) 48%, oklch(0.6 0.07 200) 100%)',
].join(', ')

/* ---------- A tiny version of the look, for the tile. ---------- */

function Thumb({ look: l, on }: { look: Look; on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative block aspect-[16/10] w-full overflow-hidden rounded-[11px] transition-shadow duration-200',
        on ? 'shadow-[0_0_0_2px_var(--surface),0_0_0_3.5px_var(--ink)]' : 'shadow-[0_0_0_1px_var(--line)] group-hover/tile:shadow-[0_0_0_1px_var(--line-2)]',
      )}
      style={{ background: l.room }}
    >
      <span className="absolute inset-x-[12%] top-[16%] -bottom-[10%] flex overflow-hidden rounded-[6px]" style={{ background: l.bg, boxShadow: l.edges ? `0 0 0 1.5px ${l.ink}` : `0 0 0 1px ${l.line}, 0 6px 14px -6px oklch(0 0 0 / 0.3)` }}>
        <span className="w-[30%] shrink-0" style={{ background: l.side, boxShadow: `1px 0 0 ${l.line}` }} />
        <span className="flex flex-1 flex-col gap-[5px] p-[9%]">
          <span className="h-[5px] w-[70%] rounded-full" style={{ background: l.ink }} />
          <span className="h-[3px] w-[90%] rounded-full" style={{ background: l.ink2, opacity: 0.6 }} />
          <span className="h-[3px] w-[60%] rounded-full" style={{ background: l.ink2, opacity: 0.6 }} />
          <span className="mt-auto mb-[6%] h-[7px] w-[34%] rounded-full" style={{ background: l.accent }} />
        </span>
      </span>
    </span>
  )
}
