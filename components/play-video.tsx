'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Captions, Maximize, Minimize, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { camAt, fitCanvas, glide, useFootage, useFrames, type Move, type Scene } from './lib/footage'
import { clamp } from './lib/format'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'
import { clockTime } from './lib/voice'

export type Shot = { scene: Scene; move: Move; seconds: number; seed: number }
export type Caption = { start: number; end: number; text: string }
type Props = { title: string; meta: string; shots: Shot[]; captions: Caption[] }

/* How long the controls stay after the pointer stops: longer when it rests near them, because that's a reach. */
const IDLE = 1600, IDLE_NEAR = 3400
const BLEND = 0.8

/**
 * A video player whose controls keep out of the way. They come up when you move, stay while you're near them,
 * paused, scrubbing or using the keyboard, and leave with the cursor when you settle in to watch. Captions rise
 * to make room for the controls instead of hiding behind them, then settle back down.
 */
export function PlayVideo({ title, meta, shots, captions }: Props) {
  const still = useStill()
  const [say, region] = useAnnouncer()
  const engine = useFootage()
  const root = useRef<HTMLElement>(null)
  const screen = useRef<HTMLCanvasElement>(null)
  const starts = shots.map((_, i) => shots.slice(0, i).reduce((n, s) => n + s.seconds, 0))
  const total = starts[starts.length - 1] + shots[shots.length - 1].seconds

  const [now, setNow] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [cc, setCc] = useState(true)
  const [full, setFull] = useState(false)
  const [awake, setAwake] = useState(true)
  const [near, setNear] = useState(false)
  const [focused, setFocused] = useState(false)
  const [held, setHeld] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)

  const show = !playing || awake || near || focused || held

  /* On a small screen the controls are shorter, so captions rise less and sit smaller. */
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const el = root.current!
    const ro = new ResizeObserver(() => setCompact(el.clientWidth < 560))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /* ---------------------------------------------------------- waking the controls */
  const sleepAt = useRef(0)
  const wake = useCallback((ms = IDLE) => {
    setAwake(true)
    clearTimeout(sleepAt.current)
    sleepAt.current = window.setTimeout(() => setAwake(false), ms)
  }, [])
  useEffect(() => () => clearTimeout(sleepAt.current), [])
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = root.current!.getBoundingClientRect()
    const low = e.clientY > r.bottom - Math.max(96, r.height * 0.28)
    setNear(low && e.clientY > r.bottom - 64)
    wake(low ? IDLE_NEAR : IDLE)
  }

  const say2 = (text: string) => { setToast({ id: Date.now(), text }); say(text) }
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 900); return () => clearTimeout(t) }, [toast])

  /* ---------------------------------------------------------- the picture */
  const dirty = useRef(true)
  const time = useRef(0)
  const draw = useCallback(() => {
    const e = engine.current, c = screen.current
    if (!e || !c) return
    const t = time.current
    let i = 0
    while (i < shots.length - 1 && t >= starts[i + 1]) i++
    const frame = (k: number, at: number) => { const s = shots[k], into = clamp((at - starts[k]) / s.seconds, 0, 1); return { scene: s.scene, seed: s.seed, t: at, cam: camAt(s.scene, s.move, into) } }
    e.draw(c, frame(i, t), 0.75)
    const end = starts[i] + shots[i].seconds
    if (i < shots.length - 1 && end - t < BLEND) e.draw(c, frame(i + 1, t), 0.75, glide(1 - (end - t) / BLEND))
  }, [engine, shots, starts])

  useFrames(root, (dt) => {
    if (fitCanvas(screen.current, 1.5)) dirty.current = true
    if (playing) {
      time.current = Math.min(total, time.current + dt)
      setNow(time.current); dirty.current = true
      if (time.current >= total) { setPlaying(false); setAwake(true) }
    }
    if (dirty.current) { draw(); dirty.current = false }
  })

  const seek = (t: number) => { time.current = clamp(t, 0, total - 0.05); setNow(time.current); dirty.current = true }
  const toggle = () => {
    /* Keep the keys working after the big play button goes away. */
    if (!root.current?.contains(document.activeElement) || document.activeElement?.getAttribute('aria-label') === 'Play' || document.activeElement?.getAttribute('aria-label') === 'Resume') root.current?.focus({ preventScroll: true })
    if (!playing && time.current >= total - 0.1) seek(0)
    setPlaying((p) => !p); say(playing ? 'Paused' : 'Playing')
    if (!playing) wake(900)
  }
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    else root.current?.requestFullscreen?.().catch(() => {})
  }
  useEffect(() => { const f = () => setFull(document.fullscreenElement === root.current); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).getAttribute('role') === 'slider' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    if (e.key === ' ' || e.key === 'k') { if ((e.target as HTMLElement).tagName === 'BUTTON' && e.key === ' ') return; e.preventDefault(); toggle() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); seek(time.current + 5); say2('+5 s') }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); seek(time.current - 5); say2('−5 s') }
    else if (e.key === 'c') { setCc((c) => !c); say2(cc ? 'Captions off' : 'Captions on') }
    else if (e.key === 'm') { setMuted((m) => !m); say2(muted ? 'Sound on' : 'Muted') }
    else if (e.key === 'f') fullscreen()
  }

  /* ---------------------------------------------------------- the timeline */
  const bar = useRef<HTMLDivElement>(null)
  const timeAt = (x: number) => { const r = bar.current!.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1) * total }

  /* A tap on a touch screen shows or hides the controls; a click with a mouse plays or pauses. */
  const onSurface = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') { if (e.button === 0) toggle() }
    else if (show && playing) { clearTimeout(sleepAt.current); setAwake(false); setNear(false) }
    else wake(2600)
  }

  const line = captions.find((c) => now >= c.start && now < c.end)
  return (
    <Kit>
      <section ref={root} aria-label={`${title}, video`} onKeyDown={onKey} onPointerMove={onPointerMove} onPointerLeave={() => { setNear(false); if (playing) { clearTimeout(sleepAt.current); setAwake(false) } }}
        tabIndex={-1} onFocus={(e) => setFocused(e.target !== e.currentTarget && e.target.matches(':focus-visible'))} onBlur={() => setFocused(false)}
        className={cn('relative mx-auto aspect-video w-full outline-none max-w-[920px] overflow-hidden bg-[oklch(0.14_0.01_250)] shadow-2 select-none', full ? 'max-w-none rounded-none' : 'rounded-[20px]', !show && 'cursor-none')}>
        <canvas ref={screen} aria-hidden className="absolute inset-0 size-full" onPointerUp={onSurface} />

        {/* the top and bottom shade only exist while the controls do, so the picture is clean when you watch */}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0" initial={false} animate={{ opacity: show ? 1 : 0 }} transition={{ duration: show ? 0.2 : 0.6, ease: 'easeOut' }}
          style={{ background: 'linear-gradient(to bottom, oklch(0.1 0.01 250 / 0.55), transparent 26%, transparent 62%, oklch(0.1 0.01 250 / 0.7))' }} />

        <motion.div className="pointer-events-none absolute inset-x-0 top-0 p-4 text-white sm:p-5" initial={false} animate={{ opacity: show ? 1 : 0, y: show ? 0 : -4 }} transition={show ? enter : { duration: 0.5, ease: 'easeOut' }}>
          <p className="truncate text-[14px] leading-5 font-medium">{title}</p>
          <p className="truncate text-[12.5px] text-white/70">{meta}</p>
        </motion.div>

        {/* the big play, only when stopped */}
        <AnimatePresence>
          {!playing && (
            <motion.button key="big" onClick={toggle} aria-label={now > 0 ? 'Resume' : 'Play'} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, transition: enter }} exit={{ opacity: 0, scale: 1.08, transition: { duration: 0.22, ease: 'easeOut' } }}
              className="press absolute top-1/2 left-1/2 flex size-16 -translate-1/2 items-center justify-center rounded-full bg-white/20 text-white shadow-[inset_0_0_0_1px_oklch(1_0_0/0.25),0_10px_30px_oklch(0_0_0/0.25)] backdrop-blur-xl hover:bg-white/28 sm:size-[76px]">
              <Play className="ml-1 size-7 fill-current" strokeWidth={0} />
            </motion.button>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div key={toast.id} aria-hidden initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0, transition: enter }} exit={{ opacity: 0, transition: exit }}
              className="nums pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-black/45 px-3 py-1 text-[13px] font-medium text-white backdrop-blur-md sm:top-5">{toast.text}</motion.div>
          )}
        </AnimatePresence>

        {/* captions rise above the controls rather than sit under them */}
        <motion.div aria-live="off" className={cn('pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-6', compact ? 'pb-3' : 'pb-6')} initial={false} animate={{ y: show ? (full ? -84 : compact ? -58 : -64) : 0 }} transition={still ? { duration: 0 } : { type: 'spring', visualDuration: 0.42, bounce: 0 }}>
          <AnimatePresence mode="wait">
            {cc && line && (
              <motion.p key={line.start} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.15 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className={cn('rounded-lg bg-black/55 text-center text-white backdrop-blur-sm', compact ? 'max-w-[36ch] px-2 py-0.5 text-[12.5px] leading-[18px]' : 'max-w-[46ch] px-3 py-1.5 text-[17px] leading-[24px]')}>{line.text}</motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ------------------------------------------------ the controls */}
        <motion.div className="absolute inset-x-0 bottom-0 px-3 pb-2.5 sm:px-4 sm:pb-3" initial={false} animate={{ opacity: show ? 1 : 0, y: show ? 0 : 6 }} transition={show ? enter : { duration: 0.45, ease: 'easeOut' }}
          style={{ pointerEvents: show ? 'auto' : 'none' }} onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(true)}>
          <div ref={bar} role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(now)} aria-valuetext={`${clockTime(now)} of ${clockTime(total)}`}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); seek(timeAt(e.clientX)) }}
            onPointerMove={(e) => { const t = timeAt(e.clientX); if (e.pointerType === 'mouse') setHover(t); if (held) seek(t) }}
            onPointerUp={() => setHeld(false)} onPointerCancel={() => setHeld(false)} onPointerLeave={() => setHover(null)}
            onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0; if (d) { e.preventDefault(); seek(time.current + d) } }}
            className="group relative mx-1 flex h-5 cursor-pointer touch-none items-center rounded-md focus-visible:outline-white">
            <div className={cn('relative h-[3px] w-full overflow-hidden rounded-full bg-white/25 transition-[height] duration-200 ease-[var(--ease-out)] group-hover:h-[5px]', held && 'h-[5px]')}>
              {hover != null && <div className="absolute inset-0 origin-left bg-white/25" style={{ transform: `scaleX(${hover / total})` }} />}
              <div className="absolute inset-0 origin-left rounded-full bg-white" style={{ transform: `scaleX(${now / total})` }} />
            </div>
            {starts.slice(1).map((s) => <span key={s} aria-hidden className="absolute top-1/2 h-[7px] w-[2px] -translate-y-1/2 bg-black/40" style={{ left: `${(s / total) * 100}%` }} />)}
            <span aria-hidden className={cn('pointer-events-none absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_4px_oklch(0_0_0/0.4)] transition-transform duration-150', held ? 'scale-110' : 'scale-0 group-hover:scale-100 group-focus-visible:scale-100')} style={{ left: `${(now / total) * 100}%` }} />
            <AnimatePresence>
              {hover != null && !held && (
                <motion.span key="tip" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}
                  className="nums pointer-events-none absolute bottom-full mb-1.5 -translate-x-1/2 rounded-md bg-black/60 px-1.5 py-0.5 text-[12px] text-white backdrop-blur-md" style={{ left: `clamp(20px, ${(hover / total) * 100}%, calc(100% - 20px))` }}>{clockTime(hover)}</motion.span>
              )}
            </AnimatePresence>
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-white">
            <Ctrl label={playing ? 'Pause' : 'Play'} onClick={toggle} tab={show}>
              <Swap id={playing ? 'pause' : 'play'} align="center">{playing ? <Pause className="size-[18px] fill-current" strokeWidth={0} /> : <Play className="size-[18px] fill-current" strokeWidth={0} />}</Swap>
            </Ctrl>
            <Ctrl label={muted ? 'Unmute' : 'Mute'} onClick={() => { setMuted((m) => !m); say(muted ? 'Sound on' : 'Muted') }} tab={show}>
              <Swap id={muted ? 'm' : 's'} align="center">{muted ? <VolumeX className="size-[18px]" strokeWidth={1.75} /> : <Volume2 className="size-[18px]" strokeWidth={1.75} />}</Swap>
            </Ctrl>
            <span className="nums ml-1 text-[12.5px] text-white/85">{clockTime(now)}<span className="text-white/50"> / {clockTime(total)}</span></span>
            <span className="flex-1" />
            <Ctrl label={cc ? 'Hide captions' : 'Show captions'} onClick={() => { setCc((c) => !c); say(cc ? 'Captions off' : 'Captions on') }} tab={show} on={cc}>
              <Captions className="size-[18px]" strokeWidth={1.75} />
            </Ctrl>
            <Ctrl label={full ? 'Exit full screen' : 'Full screen'} onClick={fullscreen} tab={show}>
              {full ? <Minimize className="size-[17px]" strokeWidth={1.75} /> : <Maximize className="size-[17px]" strokeWidth={1.75} />}
            </Ctrl>
          </div>
        </motion.div>
        {region}
      </section>
    </Kit>
  )
}

function Ctrl({ label, onClick, on, children }: { label: string; onClick: () => void; tab?: boolean; on?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={on}
      className={cn('press relative flex size-9 items-center justify-center rounded-full text-white/90 hover:bg-white/15 hover:text-white focus-visible:outline-white', on && 'after:absolute after:bottom-[5px] after:h-[2px] after:w-3 after:rounded-full after:bg-white')}>
      {children}
    </button>
  )
}
