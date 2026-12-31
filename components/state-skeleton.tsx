'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AudioLines, Pause, Play } from 'lucide-react'
import { motion } from 'motion/react'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { useStill } from './lib/still'

/* One light for the whole card: every bone knows where it sits, so their sheens line up into a single sweep. */
const Light = createContext<RefObject<HTMLElement | null> | null>(null)
const BAND = 320
const CYCLE = 2300

function useSheen(el: RefObject<HTMLElement | null>, on: boolean) {
  const card = useContext(Light)
  const still = useStill()
  useLayoutEffect(() => {
    const me = el.current, box = card?.current
    if (!on || still || !me || !box) return
    const c = box.getBoundingClientRect(), r = me.getBoundingClientRect()
    /* Leaning a little, like light through a window. */
    const at = r.left - c.left - (r.top - c.top) * 0.35
    const a = me.animate(
      [
        { backgroundPosition: `${-BAND - at - c.height * 0.35}px 0` },
        { backgroundPosition: `${c.width + BAND - at}px 0`, offset: 0.68 },
        { backgroundPosition: `${c.width + BAND - at}px 0` },
      ],
      { duration: CYCLE, iterations: Infinity, easing: 'cubic-bezier(0.45, 0, 0.4, 1)' },
    )
    /* Same clock for everyone, whenever they started. */
    a.startTime = 0
    return () => a.cancel()
  }, [on, still, card, el])
}

const sheen = 'bg-(--bone) bg-no-repeat [background-image:linear-gradient(100deg,transparent,var(--bone-lit)_50%,transparent)] [background-size:320px_100%]'

/**
 * A line of text that is a bar until its words arrive. The bar sits on the
 * same line box the words will, so nothing above or below can move. When they
 * come, the bar stretches to their exact width, then the words come into focus
 * where it was.
 */
export function Bone({ text, w, end, className, title }: {
  /** Leave undefined while it’s loading. */
  text?: ReactNode
  /** How wide the bar is before the words arrive, in px or any CSS length. Aim for a typical value. */
  w: number | string
  /** Lines up from the right, for figures in a column. */
  end?: boolean
  className?: string
  title?: string
}) {
  const ready = text !== undefined && text !== null
  const bar = useRef<HTMLSpanElement>(null)
  const words = useRef<HTMLSpanElement>(null)
  const was = useRef(ready)
  const fade = useRef<Animation | null>(null)
  const still = useStill()
  useLayoutEffect(() => {
    if (was.current === ready) return
    was.current = ready
    /* Loading again: the bar from last time must come back, not stay faded out. */
    fade.current?.cancel(); fade.current = null
    const b = bar.current, t = words.current
    if (!ready || !b || !t || still) return
    const from = b.offsetWidth, to = Math.min(t.offsetWidth, (b.parentElement?.clientWidth ?? 1e4))
    fade.current = b.animate([{ width: `${from}px`, opacity: 1 }, { width: `${to}px`, opacity: 1, offset: 0.45 }, { width: `${to}px`, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' })
    t.animate([{ opacity: 0, filter: 'blur(5px)' }, { opacity: 0, filter: 'blur(5px)', offset: 0.28 }, { opacity: 1, filter: 'blur(0px)' }], { duration: 560, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
  }, [ready, still])
  useSheen(bar, !ready)
  return (
    <span data-bone={end ? 'end' : 'start'} className={cn('relative block max-w-full', end && 'ml-auto', className)} style={{ width: ready ? 'fit-content' : w }}>
      {/* Holds the line’s height while there are no words yet. */}
      {ready ? <span ref={words} title={title} className="block truncate">{text}</span> : '\u200b'}
      <span
        ref={bar}
        aria-hidden
        className={cn('pointer-events-none absolute top-1/2 h-[0.62em] -translate-y-1/2 rounded-full', sheen, end ? 'right-0' : 'left-0', ready && 'opacity-0')}
        style={{ width: ready ? undefined : '100%' }}
      />
    </span>
  )
}

/** A bone for a picture: a face, a logo, a cover. The real one comes into focus inside the same shape. */
export function BoneDot({ size, radius = 999, children }: { size: number; /** Corner radius in px. Round by default. */ radius?: number; children?: ReactNode }) {
  const dot = useRef<HTMLSpanElement>(null)
  const ready = children !== undefined && children !== null
  const still = useStill()
  useSheen(dot, !ready)
  return (
    <span className="relative grid shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: radius }}>
      <span ref={dot} aria-hidden className={cn('absolute inset-0 transition-opacity duration-500', sheen, ready && 'opacity-0')} />
      {ready && (
        <motion.span
          className="grid [grid-area:1/1]"
          initial={still ? false : { opacity: 0, filter: 'blur(10px)', scale: 1.04 }}
          animate={{ opacity: 1, filter: 'blur(0px)', scale: 1 }}
          transition={{ duration: 0.6, ease }}
        >
          {children}
        </motion.span>
      )}
    </span>
  )
}

export type Song = { title: string; artist: string; length: string; /** Two colors for the little cover. */ art: [string, string] }
export type Playlist = {
  info?: { title: string; by: string; summary: string }
  /** Two or three colors the big cover is made of. */
  cover?: string[]
  songs?: Song[]
  /** The first song’s loudness, 0 to 1, one value per bar. */
  wave?: number[]
}

const BARS = 46
/* Before the sound arrives: a low, even murmur with the same number of bars, so each can rise into its real height. */
const murmur = Array.from({ length: BARS }, (_, i) => 0.14 + Math.sin(i / 2.6) * 0.03)
const art = (c: string[]) => ({
  backgroundColor: c[0],
  backgroundImage: `radial-gradient(120% 90% at 18% 12%, ${c[1]} 0%, transparent 60%), radial-gradient(90% 110% at 92% 88%, ${c[2] ?? c[1]} 0%, transparent 62%)`,
})

/**
 * A playlist drawn exactly as it will look before any of it has arrived. Each
 * part fills in as its own data lands, in any order, and nothing on the card
 * moves when it does: the words come into focus on the lines that were
 * waiting for them, the cover sharpens in its square, and the first song’s
 * sound rises out of a quiet murmur.
 */
export function StateSkeleton({ data }: { data: Playlist }) {
  const card = useRef<HTMLElement>(null)
  const still = useStill()
  const { info, cover, songs, wave } = data
  const loading = !info || !cover || !songs || !wave
  const rows = songs ?? Array.from({ length: 4 }, () => undefined)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  useEffect(() => {
    if (!playing) return
    const t = setInterval(() => setAt((a) => (a + 1) % BARS), still ? 1000 : 420)
    return () => clearInterval(t)
  }, [playing, still])
  useEffect(() => { if (loading) { setPlaying(false); setAt(0) } }, [loading])
  const heights = wave ?? murmur

  return (
    <Kit>
      <Light.Provider value={card}>
        <section
          ref={card}
          aria-label={info ? `Playlist: ${info.title}` : 'Playlist'}
          aria-busy={loading}
          className={cn(
            'relative w-full max-w-[440px] overflow-hidden rounded-[22px] bg-surface p-5 shadow-1 sm:p-6',
            '[--bone-lit:oklch(0.975_0.022_188)] [--bone:oklch(0.938_0.011_215)] [--tide:oklch(0.64_0.09_190)]',
            '[[data-theme=dark]_&]:[--bone-lit:oklch(0.335_0.03_195)] [[data-theme=dark]_&]:[--bone:oklch(0.265_0.012_220)] [[data-theme=dark]_&]:[--tide:oklch(0.78_0.09_185)]',
          )}
        >
          <header className="flex items-end gap-4 sm:gap-5">
            <span className={cn('rounded-[18px] transition-shadow duration-700', cover && 'shadow-[0_14px_30px_-14px_oklch(0.3_0.05_220/0.45)]')}>
              <BoneDot size={112} radius={18}>{cover && <span aria-hidden className="block size-28" style={art(cover)} />}</BoneDot>
            </span>
            <div className="min-w-0 flex-1 pb-0.5">
              <p className="text-[13px] text-ink-3">Playlist</p>
              <Bone text={info?.title} w={150} className="mt-0.5 text-[28px] leading-[34px] font-semibold tracking-[-0.03em]" />
              <Bone text={info?.by} w={92} className="mt-1 text-[13px] leading-[18px] text-ink-2" />
              <Bone text={info?.summary} w={132} className="text-[13px] leading-[18px] text-ink-3" />
            </div>
          </header>

          <div className="mt-6 flex items-center gap-4">
            <button
              type="button"
              aria-label={playing ? 'Pause' : `Play ${songs?.[0]?.title ?? ''}`.trim()}
              aria-disabled={!songs || undefined}
              onClick={() => songs && setPlaying((p) => !p)}
              className={cn('press grid size-11 shrink-0 place-items-center rounded-full bg-ink text-surface transition-opacity duration-500 hover:bg-ink/88', !songs && 'cursor-default opacity-30')}
            >
              {playing ? <Pause className="size-[18px]" fill="currentColor" strokeWidth={0} /> : <Play className="ml-0.5 size-[18px]" fill="currentColor" strokeWidth={0} />}
            </button>
            <svg viewBox={`0 0 ${BARS * 6} 44`} preserveAspectRatio="none" className="block h-11 min-w-0 flex-1" aria-hidden>
              {heights.map((v, i) => {
                const h = Math.max(3, v * 44)
                return (
                  <motion.rect
                    key={i}
                    x={i * 6 + 1}
                    width={3.2}
                    rx={1.6}
                    initial={false}
                    animate={{ height: h, y: 22 - h / 2 }}
                    transition={{ duration: still ? 0 : 0.7, ease, delay: still || !wave ? 0 : i * 0.012 }}
                    style={{ fill: !wave ? 'var(--bone)' : at > 0 && i <= at ? 'var(--ink)' : 'var(--tide)' }}
                    className="transition-[fill] duration-500"
                  />
                )
              })}
            </svg>
          </div>

          <ol className="mt-5" aria-label="Songs">
            {rows.map((s, i) => (
              <li key={i} className={cn('flex items-center gap-3 py-2.5', i > 0 && 'shadow-[inset_0_1px_0_var(--line)]')}>
                <span className="nums grid w-4 shrink-0 place-items-center text-[13px] text-ink-3">
                  {playing && i === 0 ? <AudioLines aria-label="Playing" className="size-4 text-(--tide)" /> : i + 1}
                </span>
                <BoneDot size={40} radius={9}>{s && <span aria-hidden className="block size-10" style={art(s.art)} />}</BoneDot>
                <div className="min-w-0 flex-1">
                  <Bone text={s?.title} w={[124, 104, 138, 112][i % 4]} className="font-medium" title={s?.title} />
                  <Bone text={s?.artist} w={[84, 96, 74, 90][i % 4]} className="text-[13px] leading-[18px] text-ink-3" />
                </div>
                <Bone end text={s?.length} w={30} className="nums text-[13px] text-ink-3" />
              </li>
            ))}
          </ol>
        </section>
      </Light.Provider>
    </Kit>
  )
}
