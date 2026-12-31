'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Maximize, Minimize, Pause, Play, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { camAt, fitCanvas, glide, useFootage, useFrames, type Engine, type Frame, type Move, type Scene } from './lib/footage'
import { clamp } from './lib/format'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'
import { clockTime } from './lib/voice'

export type Chapter = { title: string; scene: Scene; seconds: number; move: Move; seed?: number }
type Props = { title: string; meta?: string; chapters: Chapter[] }

const SPEEDS = [1, 1.5, 2, 0.5]
/* How far up from the bar a finger or pointer goes before scrubbing slows, and to what. */
const FINE = [
  { from: 0, rate: 1, say: '', short: '' },
  { from: 48, rate: 0.5, say: 'Half speed scrubbing', short: '½ speed' },
  { from: 110, rate: 0.25, say: 'Quarter speed scrubbing', short: '¼ speed' },
  { from: 170, rate: 0.1, say: 'Fine scrubbing', short: 'Fine' },
]
const DISSOLVE = 0.9

/**
 * A video player whose timeline opens into the film itself when you reach for it, so you can see where to go
 * before you go. While you hold the playhead the picture follows you frame for frame, chapter starts pull it in
 * gently, and sliding up away from the bar slows the scrub down for the exact frame you want.
 */
export function MediaVideo({ title, meta, chapters }: Props) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const screen = useRef<HTMLCanvasElement>(null)
  const peek = useRef<HTMLCanvasElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const engine = useFootage()
  const still = useStill()
  const [say, region] = useAnnouncer()

  const starts = useMemo(() => chapters.reduce<number[]>((a, _, i) => [...a, i ? a[i - 1] + chapters[i - 1].seconds : 0], []), [chapters])
  const total = starts[starts.length - 1] + chapters[chapters.length - 1].seconds
  const chapterAt = useCallback((t: number) => { let i = 0; while (i < starts.length - 1 && t >= starts[i + 1]) i++; return i }, [starts])

  const [now, setNow] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [hover, setHover] = useState<number | null>(null)
  const [held, setHeld] = useState<{ rate: number } | null>(null)
  const [awake, setAwake] = useState(true)
  const [full, setFull] = useState(false)
  const [barW, setBarW] = useState(800)
  const [flash, setFlash] = useState<{ id: number; play: boolean } | null>(null)
  const T = useRef(0)
  const dirty = useRef(true)
  const scrub = useRef<{ x: number; id: number; snapped: number | null } | null>(null)

  /* The card riding over the bar leans the way it's moving, the way a card held in the hand would. */
  const lean = useMotionValue(0)
  const tilt = useSpring(lean, { stiffness: 320, damping: 26 })
  const lastX = useRef<number | null>(null)
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined)

  /* ------------------------------------------------------------ frames */
  const frameOf = useCallback((i: number, t: number): Frame => {
    const c = chapters[i]
    const k = clamp((t - starts[i]) / c.seconds, 0, 1)
    /* Half linear, half eased: each shot drifts like a real slow move but doesn't lurch at its ends. */
    return { scene: c.scene, seed: c.seed ?? 11 + i * 17, t: 4 + (t - starts[i]), cam: camAt(c.scene, c.move, k * 0.5 + glide(k) * 0.5) }
  }, [chapters, starts])

  const paint = useCallback((e: Engine, target: HTMLCanvasElement, t: number, scale: number) => {
    const i = chapterAt(t)
    e.draw(target, frameOf(i, t), scale)
    /* The last moments of a chapter dissolve into the first frame of the next. */
    const end = starts[i] + chapters[i].seconds
    if (i < chapters.length - 1 && end - t < DISSOLVE) e.draw(target, frameOf(i + 1, starts[i + 1]), scale, glide(1 - (end - t) / DISSOLVE))
  }, [chapterAt, frameOf, starts, chapters])

  useFrames(root, (dt) => {
    const e = engine.current, c = screen.current
    if (!e || !c) return
    if (fitCanvas(c, 1.5)) dirty.current = true
    if (playing && !scrub.current) {
      T.current = Math.min(total, T.current + dt * speed)
      dirty.current = true
      if (T.current >= total) { setPlaying(false); say('Finished') }
      setNow(T.current)
    }
    if (!dirty.current) return
    dirty.current = false
    paint(e, c, T.current, playing ? 0.72 : 1)
  })

  const seek = useCallback((t: number) => {
    T.current = clamp(t, 0, total)
    dirty.current = true
    setNow(T.current)
  }, [total])

  /* The small preview over the bar. */
  const peekAt = held ? now : hover
  useEffect(() => {
    const e = engine.current, c = peek.current
    if (!e || !c || peekAt === null) return
    fitCanvas(c, 2)
    paint(e, c, peekAt, 0.8)
  }, [peekAt, engine, paint])

  /* ------------------------------------------------------------ playing */
  const toggle = useCallback((by: 'click' | 'key' = 'key') => {
    setPlaying((p) => {
      const next = !p
      if (next && T.current >= total - 0.05) seek(0)
      say(next ? `Playing from ${clockTime(T.current)}` : `Paused at ${clockTime(T.current)}`)
      if (by === 'click') setFlash({ id: performance.now(), play: next })
      return next
    })
  }, [seek, say, total])
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 520); return () => clearTimeout(t) }, [flash])

  const jump = (i: number) => {
    seek(starts[i])
    say(`${chapters[i].title}, ${clockTime(starts[i])}`)
  }

  /* Controls step aside while it plays and nothing is moving. */
  const nap = useRef<ReturnType<typeof setTimeout>>(undefined)
  const poke = useCallback(() => {
    setAwake(true)
    clearTimeout(nap.current)
    nap.current = setTimeout(() => setAwake(false), 2400)
  }, [])
  useEffect(() => () => { clearTimeout(nap.current); clearTimeout(settle.current) }, [])
  const resting = playing && !awake && hover === null && !held && !stage.current?.matches(':focus-within:has(:focus-visible)')

  useEffect(() => {
    const el = track.current
    if (!el) return
    const ro = new ResizeObserver(() => setBarW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const on = () => { setFull(document.fullscreenElement === stage.current); dirty.current = true }
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void stage.current?.requestFullscreen?.().catch(() => {})
  }

  /* ------------------------------------------------------------ the bar */
  const timeAtX = (x: number) => {
    const r = track.current!.getBoundingClientRect()
    return clamp((x - r.left) / r.width, 0, 1) * total
  }
  const leanTo = (x: number) => {
    if (still) return
    if (lastX.current !== null) lean.set(clamp((x - lastX.current) * 0.7, -7, 7))
    lastX.current = x
    clearTimeout(settle.current)
    settle.current = setTimeout(() => lean.set(0), 70)
  }
  /* Chapter starts hold on to the playhead for a moment as it passes. */
  const magnet = (t: number) => {
    const reach = total * 0.008
    const near = starts.find((s, i) => i > 0 && Math.abs(s - t) < reach)
    return near ?? null
  }
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const t = timeAtX(e.clientX)
    scrub.current = { x: e.clientX, id: e.pointerId, snapped: null }
    lastX.current = e.clientX
    setHeld({ rate: 1 })
    seek(t)
  }
  const moveOver = (e: React.PointerEvent) => {
    poke()
    leanTo(e.clientX)
    const s = scrub.current
    if (!s) { if (e.pointerType !== 'touch') setHover(timeAtX(e.clientX)); return }
    const r = track.current!.getBoundingClientRect()
    const up = r.bottom - e.clientY
    const band = [...FINE].reverse().find((f) => up >= f.from)!
    if (band.rate !== held?.rate) { setHeld({ rate: band.rate }); if (band.say) say(band.say) }
    let t = band.rate === 1 && Math.abs(timeAtX(e.clientX) - T.current) < total * 0.02 ? timeAtX(e.clientX) : T.current + ((e.clientX - s.x) / r.width) * total * band.rate
    s.x = e.clientX
    if (band.rate === 1) {
      const m = magnet(t)
      if (m !== null && s.snapped !== m) navigator.vibrate?.(6)
      s.snapped = m
      if (m !== null) t = m
    }
    seek(t)
  }
  const up = () => {
    if (!scrub.current) return
    scrub.current = null
    lastX.current = null
    setHeld(null)
    say(`${clockTime(T.current)}, ${chapters[chapterAt(T.current)].title}`)
  }
  const keys = (e: React.KeyboardEvent) => {
    const frame = 1 / 24
    const by: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5, j: -10, l: 10, ',': -frame, '.': frame, PageUp: -30, PageDown: 30 }
    if (e.key in by) { e.preventDefault(); seek(T.current + by[e.key]); setPlaying((p) => (e.key === ',' || e.key === '.' ? false : p)) }
    else if (e.key === 'Home') { e.preventDefault(); seek(0) }
    else if (e.key === 'End') { e.preventDefault(); seek(total) }
    else if (/^[0-9]$/.test(e.key)) { e.preventDefault(); seek((Number(e.key) / 10) * total) }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const i = chapterAt(T.current)
      const to = e.key === 'ArrowDown' ? Math.min(chapters.length - 1, i + 1) : T.current - starts[i] > 2 ? i : Math.max(0, i - 1)
      jump(to)
    }
  }
  const anywhere = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('[role="slider"]') && e.key !== 'k' && e.key !== ' ') return
    if (e.key === 'k' || (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON')) { e.preventDefault(); toggle() }
    else if (e.key === 'f') { e.preventDefault(); fullscreen() }
    else if (e.key === 'j' || e.key === 'l' || e.key === ',' || e.key === '.') keys(e)
  }

  const open = hover !== null || !!held
  const at = chapterAt(now)
  const shownAt = peekAt ?? now
  const peekChapter = chapterAt(shownAt)
  /* Smaller on a phone, where the picture is short. */
  const PREVIEW_W = Math.round(clamp(barW * 0.4, 132, 184))
  const compact = barW < 480
  const fine = held && held.rate < 1 ? FINE.find((f) => f.rate === held.rate) : undefined
  const peekLeft = clamp((shownAt / total) * barW, PREVIEW_W / 2 - 4, barW - PREVIEW_W / 2 + 4)
  const done = now >= total - 0.05 && !playing

  return (
    <Kit>
      <section ref={root} aria-label={title} onKeyDown={anywhere} className="w-full max-w-[880px] rounded-[22px] bg-surface p-2 shadow-2 sm:p-2.5">
        <div
          ref={stage}
          onPointerMove={(e) => e.pointerType !== 'touch' && poke()}
          onPointerLeave={() => setAwake(false)}
          className={cn('group/stage relative aspect-video w-full overflow-hidden rounded-[14px] bg-[oklch(0.16_0.01_240)] select-none', full && 'rounded-none', resting && 'cursor-none')}
        >
          <canvas
            ref={screen}
            aria-hidden
            onClick={(e) => { if (e.detail === 1) toggle('click') }}
            onDoubleClick={fullscreen}
            className="absolute inset-0 size-full"
          />

          {/* Paused: the name of the film and one clear way in. */}
          <AnimatePresence>
            {!playing && !held && (
              <motion.div key="cover" data-open={hover !== null || undefined} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.05 } }} exit={{ opacity: 0, transition: exit }} className="pointer-events-none absolute inset-0">
                <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[oklch(0.15_0.02_240/0.45)] to-transparent" />
                <div className="absolute top-4 left-4 right-4 sm:top-5 sm:left-5">
                  <p className="truncate text-[15px] font-semibold text-white [text-shadow:0_1px_12px_oklch(0_0_0/0.35)] sm:text-[17px]">{title}</p>
                  {meta && <p className="mt-0.5 truncate text-[13px] text-white/80 [text-shadow:0_1px_10px_oklch(0_0_0/0.35)]">{meta}</p>}
                </div>
                <button
                  type="button"
                  aria-label={done ? 'Play again' : now > 0 ? `Resume from ${clockTime(now)}` : 'Play'}
                  onClick={() => toggle('click')}
                  className="press pointer-events-auto absolute top-1/2 left-1/2 grid size-14 in-data-open:pointer-events-none in-data-open:opacity-0 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/22 text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.28),0_10px_30px_-8px_oklch(0_0_0/0.4)] backdrop-blur-xl transition-[background-color,scale,opacity] duration-200 hover:bg-white/30 sm:size-[72px]"
                >
                  {done ? <RotateCcw className="size-6" /> : <Play className="size-6 translate-x-[2px] fill-current sm:size-7" />}
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* A quiet echo of a click on the picture. */}
          <AnimatePresence>
            {flash && playing === flash.play && !still && (
              <motion.span key={flash.id} aria-hidden initial={{ opacity: 0.9, scale: 0.8 }} animate={{ opacity: 0, scale: 1.25 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className="pointer-events-none absolute top-1/2 left-1/2 -mt-7 -ml-7 grid size-14 place-items-center rounded-full bg-black/30 text-white backdrop-blur-md">
                <Pause className="size-5 fill-current" />
              </motion.span>
            )}
          </AnimatePresence>

          {/* Controls */}
          <div className={cn('absolute inset-x-0 bottom-0 transition-opacity duration-300', resting ? 'pointer-events-none opacity-0' : 'opacity-100')}>
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[oklch(0.14_0.02_240/0.62)] via-[oklch(0.14_0.02_240/0.22)] to-transparent" />
            <div className="relative px-3 pb-2.5 sm:px-4 sm:pb-3">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={Math.round(total)}
                aria-valuenow={Math.round(now)}
                aria-valuetext={`${clockTime(now)} of ${clockTime(total)}, ${chapters[at].title}`}
                onPointerDown={down}
                onPointerMove={moveOver}
                onPointerUp={up}
                onPointerCancel={up}
                onPointerLeave={() => { if (!scrub.current) { setHover(null); lastX.current = null } }}
                onKeyDown={keys}
                className={cn('group/bar relative -mx-1 touch-none rounded-lg px-1 pt-3 outline-none focus-visible:outline-none', held ? 'cursor-grabbing' : 'cursor-pointer')}
              >
                {/* The preview, riding above wherever you are. */}
                <AnimatePresence>
                  {open && (
                    <motion.div
                      key="peek"
                      aria-hidden
                      initial={{ opacity: 0, y: 8, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', visualDuration: 0.22, bounce: 0 } }}
                      exit={{ opacity: 0, y: 6, scale: 0.96, transition: exit }}
                      style={{ left: peekLeft + 4, rotate: tilt, width: PREVIEW_W, marginLeft: -PREVIEW_W / 2 }}
                      className="pointer-events-none absolute bottom-[calc(100%+6px)] z-10 origin-bottom rounded-[13px] bg-[oklch(0.2_0.012_240/0.62)] p-1 text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.14),0_16px_36px_-10px_oklch(0_0_0/0.55)] backdrop-blur-xl"
                    >
                      <canvas ref={peek} className="block aspect-video w-full rounded-[9px]" />
                      {/* On a phone the picture is short, so the words sit on the frame instead of under it. */}
                      <div className={cn('flex items-baseline justify-between gap-2 text-[12px]', compact ? 'absolute inset-x-1 bottom-1 rounded-b-[9px] bg-gradient-to-t from-black/55 to-transparent px-2 pt-4 pb-1' : 'px-1.5 pt-1.5 pb-0.5')}>
                        <span className="min-w-0 truncate text-white/85">
                          <Swap id={fine ? `r${held!.rate}` : String(peekChapter)}>
                            {fine ? <span className="font-medium text-white">{compact ? fine.short : fine.say}</span> : chapters[peekChapter].title}
                          </Swap>
                        </span>
                        <span className="nums shrink-0 font-medium">{clockTime(shownAt)}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div ref={track} className="relative flex h-8 items-end gap-[3px]">
                  {chapters.map((c, i) => (
                    <Segment key={i} chapter={c} index={i} from={starts[i]} played={clamp((now - starts[i]) / c.seconds, 0, 1)} hovered={hover !== null && chapterAt(hover) === i} open={open} paint={paint} engine={engine} />
                  ))}
                  {/* Playhead */}
                  <span
                    aria-hidden
                    className={cn('pointer-events-none absolute bottom-0 -ml-px w-0.5 rounded-full bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.12),0_0_8px_oklch(0_0_0/0.3)] transition-[height,opacity] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)]', open ? 'h-8 opacity-100' : 'h-1 opacity-0')}
                    style={{ left: `${(now / total) * 100}%` }}
                  />
                  <span
                    aria-hidden
                    className={cn('pointer-events-none absolute bottom-0.5 -ml-1.5 size-3 translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_oklch(0_0_0/0.35)] transition-[scale,opacity] duration-200 group-focus-visible/bar:scale-100 group-focus-visible/bar:opacity-100', open ? 'scale-50 opacity-0' : 'scale-0 opacity-0 group-hover/stage:scale-100 group-hover/stage:opacity-100')}
                    style={{ left: `${(now / total) * 100}%` }}
                  />
                  {hover !== null && !held && (
                    <span aria-hidden className="pointer-events-none absolute bottom-0 h-8 w-px bg-white/70" style={{ left: `${(hover / total) * 100}%` }} />
                  )}
                </div>
                <span aria-hidden className="pointer-events-none absolute -inset-x-0.5 -top-0.5 -bottom-1 rounded-[10px] opacity-0 shadow-[0_0_0_2px_white] transition-opacity group-focus-visible/bar:opacity-100" />
              </div>

              <div className="mt-1.5 flex h-9 items-center gap-1 text-white sm:gap-2">
                <button type="button" onClick={() => toggle()} aria-label={playing ? 'Pause' : done ? 'Play again' : 'Play'} className="press hit grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/14 focus-visible:outline-white">
                  <Swap id={playing ? 'pause' : done ? 'again' : 'play'} align="center">
                    {playing ? <Pause className="size-[18px] fill-current" /> : done ? <RotateCcw className="size-[18px]" /> : <Play className="size-[18px] translate-x-px fill-current" />}
                  </Swap>
                </button>
                <span className="nums shrink-0 text-[13px] font-medium">
                  {clockTime(now)} <span className="text-white/60">/ {clockTime(total)}</span>
                </span>
                <span aria-hidden className="mx-1 hidden h-3.5 w-px shrink-0 bg-white/25 sm:block" />
                <span className="hidden min-w-0 flex-1 truncate text-[13px] text-white/85 sm:block"><Swap id={String(at)}>{chapters[at].title}</Swap></span>
                <span className="flex-1 sm:hidden" />
                <button
                  type="button"
                  onClick={() => setSpeed((s) => { const n = SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]; say(`Speed ${n}×`); return n })}
                  aria-label={`Speed ${speed}×. Press to change`}
                  className="press hit h-7 shrink-0 rounded-full px-2.5 text-[13px] font-medium hover:bg-white/14 focus-visible:outline-white"
                >
                  <RollingNumber value={`${speed}×`} />
                </button>
                <button type="button" onClick={fullscreen} aria-label={full ? 'Exit full screen' : 'Full screen'} className="press hit grid size-9 shrink-0 place-items-center rounded-full hover:bg-white/14 focus-visible:outline-white">
                  {full ? <Minimize className="size-[17px]" /> : <Maximize className="size-[17px]" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="px-1.5 pt-3.5 pb-1.5 sm:px-2">
          <div className="flex items-baseline justify-between gap-3 px-0.5">
            <h3 className="text-[14px] font-semibold">Chapters</h3>
            <p className="nums text-[13px] text-ink-3">{chapters.length} chapters · {clockTime(total)}</p>
          </div>
          <ol className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
            {chapters.map((c, i) => (
              <li key={i} className="min-w-0">
                <ChapterCard chapter={c} index={i} from={starts[i]} current={i === at} played={clamp((now - starts[i]) / c.seconds, 0, 1)} frame={frameOf(i, starts[i] + c.seconds * 0.4)} engine={engine} onPick={() => { jump(i); if (!playing) toggle() }} />
              </li>
            ))}
          </ol>
        </div>
        {region}
      </section>
    </Kit>
  )
}

type SegmentProps = {
  chapter: Chapter; index: number; from: number; played: number; hovered: boolean; open: boolean
  paint: (e: Engine, c: HTMLCanvasElement, t: number, scale: number) => void
  engine: React.RefObject<Engine | null>
}

/** One chapter of the bar. At rest a thin line; reached for, a strip of its own frames. */
const Segment = memo(function Segment({ chapter, from, played, hovered, open, paint, engine }: SegmentProps) {
  const strip = useRef<HTMLCanvasElement>(null)
  const drawn = useRef('')
  /* The frames are drawn once per size, the first time the bar opens. */
  useLayoutEffect(() => {
    const c = strip.current, e = engine.current
    if (!open || !c || !e) return
    fitCanvas(c, 2)
    const key = `${c.width}x${c.height}`
    if (drawn.current === key) return
    drawn.current = key
    const tile = document.createElement('canvas')
    const th = c.height, tw = Math.round(th * (16 / 9))
    tile.width = tw; tile.height = th
    const ctx = c.getContext('2d')!
    const n = Math.max(1, Math.ceil(c.width / tw))
    for (let k = 0; k < n; k++) {
      paint(e, tile, from + ((k + 0.5) / n) * chapter.seconds, 1)
      ctx.drawImage(tile, Math.round((k * c.width) / n + ((c.width / n) - tw) / 2), 0)
    }
  }, [open, engine, paint, from, chapter.seconds])

  return (
    <div className="relative h-full min-w-0" style={{ flex: chapter.seconds }}>
      <div
        className="absolute inset-x-0 bottom-0 h-full overflow-hidden transition-[clip-path] duration-[260ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
        style={{ clipPath: open ? 'inset(0 0 0 0 round 6px)' : `inset(calc(100% - ${hovered ? 6 : 4}px) 0 0 0 round 3px)` }}
      >
        <canvas ref={strip} className={cn('absolute inset-0 size-full transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')} />
        <div className={cn('absolute inset-0 bg-white/30 transition-opacity duration-200', open ? 'opacity-0' : 'opacity-100')} />
        <div className={cn('absolute inset-y-0 right-0 bg-[oklch(0.15_0.02_240/0.42)] transition-opacity duration-200', open ? 'opacity-100' : 'opacity-0')} style={{ left: `${played * 100}%` }} />
        <div className={cn('absolute inset-y-0 left-0 bg-white transition-opacity duration-200', open ? 'opacity-0' : 'opacity-100')} style={{ width: `${played * 100}%` }} />
      </div>
    </div>
  )
})

type CardProps = { chapter: Chapter; index: number; from: number; current: boolean; played: number; frame: Frame; engine: React.RefObject<Engine | null>; onPick: () => void }

const ChapterCard = memo(function ChapterCard({ chapter, index, from, current, played, frame, engine, onPick }: CardProps) {
  const thumb = useRef<HTMLCanvasElement>(null)
  const key = `${frame.scene}${frame.t}`
  useEffect(() => {
    let raf = 0
    /* The engine arrives a frame after mount. */
    const go = () => { const c = thumb.current, e = engine.current; if (!c || !e) { raf = requestAnimationFrame(go); return } fitCanvas(c, 2); e.draw(c, frame) }
    go()
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, engine])
  return (
    <button type="button" onClick={onPick} aria-current={current || undefined} aria-label={`Chapter ${index + 1}, ${chapter.title}, from ${clockTime(from)}`} className="group/card block w-full min-w-0 rounded-[12px] text-left outline-offset-4">
      <span className={cn('relative block aspect-video overflow-hidden rounded-[10px] bg-sunken shadow-1 transition-[box-shadow,scale] duration-200 ease-out group-hover/card:shadow-2 group-active/card:scale-[0.98]', current && 'shadow-[0_0_0_2px_var(--surface),0_0_0_3.5px_var(--ink)] group-hover/card:shadow-[0_0_0_2px_var(--surface),0_0_0_3.5px_var(--ink)]')}>
        <canvas ref={thumb} className="absolute inset-0 size-full transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover/card:scale-[1.04]" />
        <span className="nums absolute right-1.5 bottom-1.5 rounded-md bg-black/40 px-1.5 py-px text-[11.5px] font-medium text-white backdrop-blur-md">{clockTime(chapter.seconds)}</span>
        <span aria-hidden className={cn('absolute inset-x-0 bottom-0 h-[3px] bg-white/25 transition-opacity', current ? 'opacity-100' : 'opacity-0')}>
          <span className="block h-full bg-white" style={{ width: `${played * 100}%` }} />
        </span>
      </span>
      <span className="mt-2 flex items-baseline gap-2 px-0.5">
        <span className="nums shrink-0 text-[12px] text-ink-3">{clockTime(from)}</span>
        <span className={cn('min-w-0 truncate text-[13px] transition-colors', current ? 'font-medium text-ink' : 'text-ink-2 group-hover/card:text-ink')}>{chapter.title}</span>
      </span>
    </button>
  )
})
