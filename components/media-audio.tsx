'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Pause, Play, Repeat1, RotateCcw, RotateCw, SkipBack, SkipForward } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { enter, exit } from './lib/motion'
import { useStill } from './lib/still'
import { clockTime } from './lib/voice'

export type Sound = { sampleRate: number; channels: Float32Array[] }
export type AudioChapter = { title: string; start: number; icon?: ReactNode }
type Props = {
  title: string
  show: string
  meta?: string
  art?: ReactNode
  chapters: AudioChapter[]
  /** Hands over the audio as plain samples. The waveform is drawn from exactly these, so what you see is what you hear. */
  load: () => Promise<Sound>
}

const BAR = 3, GAP = 2
const WATER = 0.72
const peakOver = (p: Float32Array, a: number, b: number) => { let m = 0; for (let k = Math.floor(a * p.length); k < Math.max(Math.floor(a * p.length) + 1, Math.floor(b * p.length)); k++) m = Math.max(m, p[Math.min(p.length - 1, k)]); return m }

/**
 * A chapter player whose waveform is the sound itself, drawn from the samples. Bars swell under your finger
 * like water lifting, and while you drag you hear the spot you're passing, so you can find the chimes or the
 * birds by ear instead of guessing from a timestamp.
 */
export function MediaAudio({ title, show, meta, art, chapters, load }: Props) {
  const wave = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const [sound, setSound] = useState<Sound | null>(null)
  const [peaks, setPeaks] = useState<Float32Array | null>(null)
  const [now, setNow] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const [held, setHeld] = useState(false)
  const [failed, setFailed] = useState(false)

  const total = sound ? sound.channels[0].length / sound.sampleRate : 0
  const ends = chapters.map((_, i) => chapters[i + 1]?.start ?? total)
  const chapterAt = useCallback((t: number) => { let i = 0; while (i < chapters.length - 1 && t >= chapters[i + 1].start) i++; return i }, [chapters])
  const at = chapterAt(now)

  /* ------------------------------------------------------------ loading */
  useEffect(() => {
    let live = true
    load().then((s) => {
      if (!live) return
      setSound(s)
      /* Loudness per slice, from the samples. Square root so quiet passages still read. */
      const n = 1600, ch = s.channels, len = ch[0].length, step = len / n
      const out = new Float32Array(n)
      let top = 0
      for (let i = 0; i < n; i++) {
        let sum = 0, peak = 0
        const a = Math.floor(i * step), b = Math.floor((i + 1) * step)
        for (let k = a; k < b; k += 2) for (const c of ch) { sum += c[k] * c[k]; peak = Math.max(peak, Math.abs(c[k])) }
        /* Half loudness, half peak: loudness alone draws rain as a flat wall, peaks alone as spikes. */
        out[i] = Math.sqrt(sum / (((b - a) / 2) * ch.length)) * 0.5 + peak * 0.5
        top = Math.max(top, out[i])
      }
      for (let i = 0; i < n; i++) out[i] = Math.pow(out[i] / (top || 1), 1.15)
      setPeaks(out)
    }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [load])

  /* ------------------------------------------------------------ the audio graph */
  const ctx = useRef<AudioContext | null>(null)
  const buffer = useRef<AudioBuffer | null>(null)
  const voice = useRef<{ src: AudioBufferSourceNode; gain: GainNode; zero: number; from: number } | null>(null)
  const pos = useRef(0)

  const wake = () => {
    if (!sound) return null
    if (!ctx.current) ctx.current = new AudioContext()
    if (ctx.current.state === 'suspended') void ctx.current.resume()
    if (!buffer.current) {
      const b = ctx.current.createBuffer(sound.channels.length, sound.channels[0].length, sound.sampleRate)
      sound.channels.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i))
      buffer.current = b
    }
    return ctx.current
  }
  const quiet = () => {
    const v = voice.current
    if (!v || !ctx.current) return
    voice.current = null
    const t = ctx.current.currentTime
    /* A few milliseconds of fade, or stopping mid-wave clicks. */
    v.gain.gain.setTargetAtTime(0, t, 0.012)
    v.src.stop(t + 0.06)
  }
  const sing = (from: number, loop: boolean) => {
    const a = wake()
    if (!a || !buffer.current) return
    quiet()
    const src = a.createBufferSource()
    src.buffer = buffer.current
    const i = chapterAt(from)
    if (loop) { src.loop = true; src.loopStart = chapters[i].start; src.loopEnd = ends[i] }
    const gain = a.createGain()
    gain.gain.setValueAtTime(0, a.currentTime)
    gain.gain.setTargetAtTime(1, a.currentTime, 0.015)
    src.connect(gain).connect(a.destination)
    src.start(0, from)
    src.onended = () => { if (voice.current?.src === src) { voice.current = null; setPlaying(false); pos.current = total; setNow(total); say('Finished') } }
    voice.current = { src, gain, zero: a.currentTime, from }
  }
  /* Where the audio is right now, counting the loop if it's repeating a chapter. */
  const where = () => {
    const v = voice.current
    if (!v || !ctx.current) return pos.current
    let p = v.from + (ctx.current.currentTime - v.zero)
    if (v.src.loop && p >= v.src.loopEnd) p = v.src.loopStart + ((p - v.src.loopStart) % (v.src.loopEnd - v.src.loopStart))
    return Math.min(p, total)
  }
  useEffect(() => () => { quiet(); void ctx.current?.close() }, [])

  const toggle = () => {
    if (!sound) return
    if (playing) {
      pos.current = where()
      quiet()
      setPlaying(false)
      say(`Paused at ${clockTime(pos.current)}`)
    } else {
      if (pos.current >= total - 0.05) pos.current = 0
      sing(pos.current, repeat)
      setPlaying(true)
      say(`Playing ${chapters[chapterAt(pos.current)].title}`)
    }
  }
  const seek = (t: number, tell = true) => {
    pos.current = clamp(t, 0, total - 0.01)
    setNow(pos.current)
    if (playing && !held) sing(pos.current, repeat)
    if (tell) say(`${clockTime(pos.current)}, ${chapters[chapterAt(pos.current)].title}`)
  }
  const flipRepeat = () => {
    const next = !repeat
    setRepeat(next)
    if (playing) { pos.current = where(); sing(pos.current, next) }
    say(next ? `Repeating ${chapters[chapterAt(where())].title}` : 'Not repeating')
  }

  /* While you drag, short slices of sound at the spot you're passing, like moving a needle by hand. */
  const lastGrain = useRef(0)
  const grain = (t: number) => {
    const a = ctx.current, b = buffer.current
    if (!a || !b) return
    const nowMs = performance.now()
    if (nowMs - lastGrain.current < 55) return
    lastGrain.current = nowMs
    const src = a.createBufferSource(), g = a.createGain()
    src.buffer = b
    const s = a.currentTime
    g.gain.setValueAtTime(0, s)
    g.gain.linearRampToValueAtTime(0.85, s + 0.012)
    g.gain.setTargetAtTime(0, s + 0.07, 0.025)
    src.connect(g).connect(a.destination)
    src.start(s, clamp(t, 0, total - 0.2), 0.16)
  }

  /* ------------------------------------------------------------ drawing */
  const swell = useRef<Float32Array>(new Float32Array(0))
  const rise = useRef(0)
  const hoverRef = useRef<number | null>(null)
  hoverRef.current = held ? now : hover
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const c = wave.current
    if (!c || !width) return
    const dpr = Math.min(2, devicePixelRatio || 1)
    const H = c.clientHeight
    c.width = Math.round(width * dpr)
    c.height = Math.round(H * dpr)
    const g = c.getContext('2d')!
    const count = Math.floor((width + GAP) / (BAR + GAP))
    if (swell.current.length !== count) swell.current = new Float32Array(count).fill(1)
    let raf = 0, last = performance.now()
    const css = getComputedStyle(c)
    const color = (v: string) => css.getPropertyValue(v).trim()

    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000)
      last = t
      if (playing && !held) { const p = where(); if (Math.abs(p - pos.current) > 0.001) { pos.current = p; setNow(p) } }
      const ink = color('--wave-rest'), lit = color('--wave-lit'), near = color('--wave-near')
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, width, H)
      const line = H * WATER
      const unit = (width + GAP) / count
      const played = total ? (pos.current / total) * width : 0
      const ghost = hoverRef.current
      const gx = ghost === null || !total ? null : (ghost / total) * width
      if (peaks) rise.current = still ? 1 : Math.min(1, rise.current + dt / 1.1)
      let moving = playing || rise.current < 1
      /* A little water under the line, for the reflections to sit in. */
      const pond = g.createLinearGradient(0, line, 0, H)
      pond.addColorStop(0, color('--wave-pond'))
      pond.addColorStop(1, 'transparent')
      g.fillStyle = pond
      g.fillRect(0, line + 1, width, H - line - 1)
      for (let i = 0; i < count; i++) {
        const x = i * unit
        const mid = x + BAR / 2
        /* A one-bar gap where each chapter begins. */
        const tt = total ? ((mid) / width) * total : 0
        if (chapters.some((ch, k) => k > 0 && Math.abs(ch.start - tt) < (unit / width) * total * 0.6)) continue
        const target = still || gx === null ? 1 : 1 + 0.6 * Math.exp(-(((mid - gx) / 30) ** 2))
        const s = swell.current[i] + (target - swell.current[i]) * Math.min(1, dt * 16)
        if (Math.abs(s - swell.current[i]) > 0.002) moving = true
        swell.current[i] = s
        const v = peaks ? peakOver(peaks, i / count, (i + 1) / count) : 0
        /* The bars come up from the waterline left to right, like a tide. */
        const k = clamp(rise.current * 1.6 - (i / count) * 0.6, 0, 1)
        /* Resting bars stop short of the top so the swell under a finger has room to lift. */
        const up = Math.max(2, (v * 0.7 * (line - 4) + 2) * (1 - (1 - k) ** 3) * Math.min(s, (line - 2) / Math.max(2, v * 0.7 * (line - 4) + 2)))
        const isPlayed = mid <= played
        const isNear = gx !== null && ((mid > played && mid <= gx) || (mid < played && mid >= gx))
        g.fillStyle = isPlayed ? lit : isNear ? near : ink
        g.beginPath()
        g.roundRect(x, line - up, BAR, up, 1.5)
        g.fill()
        /* The reflection: shorter, fainter, and stirring while it plays. */
        const stir = playing && !still ? Math.sin(t / 380 + i * 0.55) * 0.12 : 0
        const down = up * (0.42 + stir)
        g.globalAlpha = 0.3
        g.beginPath()
        g.roundRect(x, line + 2, BAR, Math.max(1, down), 1.5)
        g.fill()
        g.globalAlpha = 1
      }
      if (moving || gx !== null) raf = requestAnimationFrame(frame)
      else raf = 0
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, peaks, playing, held, hover, now, still, total])

  /* ------------------------------------------------------------ the scrubber */
  const timeAt = (x: number) => {
    const r = box.current!.getBoundingClientRect()
    return clamp((x - r.left) / r.width, 0, 1) * total
  }
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || !sound) return
    e.currentTarget.setPointerCapture(e.pointerId)
    wake()
    if (playing) { quiet() }
    setHeld(true)
    const t = timeAt(e.clientX)
    pos.current = t
    setNow(t)
    grain(t)
  }
  const drag = (e: React.PointerEvent) => {
    if (!sound) return
    const t = timeAt(e.clientX)
    if (!held) { if (e.pointerType !== 'touch') setHover(t); return }
    pos.current = t
    setNow(t)
    grain(t)
  }
  const drop = () => {
    if (!held) return
    setHeld(false)
    if (playing) sing(pos.current, repeat)
    say(`${clockTime(pos.current)}, ${chapters[chapterAt(pos.current)].title}`)
  }
  const keys = (e: React.KeyboardEvent) => {
    const by: Record<string, number> = { ArrowLeft: -5, ArrowRight: 5 }
    if (e.key in by) { e.preventDefault(); seek(where() + by[e.key]) }
    else if (e.key === 'PageDown') { e.preventDefault(); seek(chapters[Math.min(chapters.length - 1, at + 1)].start) }
    else if (e.key === 'PageUp') { e.preventDefault(); seek(chapters[where() - chapters[at].start > 2 ? at : Math.max(0, at - 1)].start) }
    else if (e.key === 'Home') { e.preventDefault(); seek(0) }
    else if (e.key === 'End') { e.preventDefault(); seek(total - 0.5) }
  }

  const left = total - now
  const ghostT = held ? now : hover

  return (
    <Kit>
      <section
        aria-label={`${show}: ${title}`}
        onKeyDown={(e) => { if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); toggle() } }}
        className="w-full max-w-[600px] overflow-hidden rounded-[22px] bg-surface shadow-2 [--wave-lit:oklch(0.6_0.1_196)] [--wave-pond:oklch(0.7_0.08_196/0.09)] in-data-[theme=dark]:[--wave-pond:oklch(0.75_0.08_196/0.08)] [--wave-near:oklch(0.6_0.1_196/0.4)] [--wave-rest:oklch(0.62_0.07_200/0.3)] in-data-[theme=dark]:[--wave-lit:oklch(0.82_0.1_190)] in-data-[theme=dark]:[--wave-near:oklch(0.82_0.1_190/0.4)] in-data-[theme=dark]:[--wave-rest:oklch(0.8_0.06_195/0.24)]"
      >
        <div className="flex items-center gap-4 p-5 pb-0 sm:gap-5 sm:p-6 sm:pb-0">
          {art && <div className="relative size-[84px] shrink-0 overflow-hidden rounded-[14px] bg-sunken shadow-2 sm:size-[104px]">{art}</div>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-ink-3">{show}</p>
            <h3 className="mt-0.5 text-[19px] leading-[25px] font-semibold text-balance sm:text-[22px] sm:leading-7">{title}</h3>
            {meta && <p className="mt-1 line-clamp-2 text-[13px] text-pretty text-ink-2">{meta}</p>}
          </div>
        </div>

        <div className="px-5 pt-6 sm:px-6">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="nums text-[34px] leading-none font-semibold tracking-[-0.02em] sm:text-[40px]">{clockTime(now)}</p>
              <p className="mt-2 truncate text-[13px] text-ink-2"><Swap id={String(at)}>{chapters[at].title}</Swap></p>
            </div>
            <p className="nums shrink-0 pb-px text-[13px] text-ink-3">{sound ? `−${clockTime(left)}` : '\u00a0'}</p>
          </div>

          <div className="relative mt-6">
            {/* What you're pointing at, before you go there. */}
            <AnimatePresence>
              {ghostT !== null && sound && (
                <motion.span
                  key="tip"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  className="nums pointer-events-none absolute -top-[26px] z-10 -translate-x-1/2 rounded-full bg-ink px-2 py-0.5 text-[12px] font-medium whitespace-nowrap text-surface shadow-2"
                  style={{ left: clamp((ghostT / total) * width, 22, width - 22) }}
                >
                  {clockTime(ghostT)}
                </motion.span>
              )}
            </AnimatePresence>
            <div
              ref={box}
              role="slider"
              tabIndex={0}
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={Math.round(total)}
              aria-valuenow={Math.round(now)}
              aria-valuetext={sound ? `${clockTime(now)} of ${clockTime(total)}, ${chapters[at].title}` : 'Loading'}
              aria-busy={!sound || undefined}
              onPointerDown={down}
              onPointerMove={drag}
              onPointerUp={drop}
              onPointerCancel={drop}
              onPointerLeave={() => setHover(null)}
              onKeyDown={keys}
              className={cn('relative h-[92px] touch-none rounded-md select-none', sound ? (held ? 'cursor-grabbing' : 'cursor-pointer') : 'cursor-progress')}
            >
              <canvas ref={wave} aria-hidden className="absolute inset-0 size-full" />
              {failed && <p className="absolute inset-0 grid place-items-center text-[13px] text-ink-2">Couldn’t load this recording</p>}
            </div>
          </div>

        </div>

        <div className="flex items-center justify-between gap-2 px-4 pt-2 pb-4 sm:px-5">
          <button type="button" aria-label="Previous chapter" onClick={() => seek(chapters[where() - chapters[at].start > 2 ? at : Math.max(0, at - 1)].start)} disabled={!sound} className="press hit grid size-10 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink">
            <SkipBack className="size-[18px] fill-current" strokeWidth={1.5} />
          </button>
          <div className="flex items-center gap-3 sm:gap-5">
            <button type="button" aria-label="Back 10 seconds" onClick={() => seek(where() - 10)} disabled={!sound} className="press hit relative grid size-11 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink">
              <RotateCcw className="size-[22px]" strokeWidth={1.75} />
              <span className="nums absolute text-[8.5px] font-semibold">10</span>
            </button>
            <button type="button" onClick={toggle} disabled={!sound} aria-label={playing ? 'Pause' : 'Play'} className="press grid size-[60px] place-items-center rounded-full bg-ink text-surface shadow-2 transition-[background-color,opacity] hover:bg-ink/88 disabled:opacity-40">
              <Swap id={playing ? 'pause' : 'play'} align="center">
                {playing ? <Pause className="size-6 fill-current" strokeWidth={0} /> : <Play className="size-6 translate-x-0.5 fill-current" strokeWidth={0} />}
              </Swap>
            </button>
            <button type="button" aria-label="Forward 10 seconds" onClick={() => seek(where() + 10)} disabled={!sound} className="press hit relative grid size-11 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink">
              <RotateCw className="size-[22px]" strokeWidth={1.75} />
              <span className="nums absolute text-[8.5px] font-semibold">10</span>
            </button>
          </div>
          <button type="button" aria-label="Next chapter" onClick={() => seek(chapters[Math.min(chapters.length - 1, at + 1)].start)} disabled={!sound || at === chapters.length - 1} className="press hit grid size-10 place-items-center rounded-full text-ink-2 hover:bg-hover hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent">
            <SkipForward className="size-[18px] fill-current" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex h-12 items-center justify-between gap-3 border-t border-line pr-3 pl-5 sm:pl-6">
          <h4 className="text-[13px] font-medium text-ink-2">Chapters</h4>
          <button type="button" aria-pressed={repeat} onClick={flipRepeat} disabled={!sound} className={cn('press flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium transition-colors', repeat ? 'bg-[oklch(0.6_0.1_196/0.13)] text-[oklch(0.45_0.1_200)] in-data-[theme=dark]:bg-[oklch(0.82_0.1_190/0.14)] in-data-[theme=dark]:text-[oklch(0.84_0.1_190)]' : 'text-ink-2 hover:bg-hover hover:text-ink')}>
            <Repeat1 className="size-3.5" />
            Repeat chapter
          </button>
        </div>
        <ol className="px-2 pb-2">
          {chapters.map((c, i) => {
            const on = i === at && !!sound
            const part = on ? clamp((now - c.start) / (ends[i] - c.start), 0, 1) : 0
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={on || undefined}
                  disabled={!sound}
                  onClick={() => { seek(c.start); if (!playing) { pos.current = c.start; sing(c.start, repeat); setPlaying(true) } }}
                  className={cn('press group/ch relative flex h-12 w-full items-center gap-3 overflow-hidden rounded-xl px-3 text-left [--press-to:0.99]', on ? 'bg-sunken' : 'hover:bg-hover')}
                >
                  {/* How far into this chapter, as a soft tide behind the row. */}
                  <span aria-hidden className="absolute inset-y-0 left-0 bg-[oklch(0.6_0.1_196/0.08)] in-data-[theme=dark]:bg-[oklch(0.82_0.1_190/0.08)]" style={{ width: `${part * 100}%` }} />
                  <span className={cn('relative grid size-7 shrink-0 place-items-center rounded-lg transition-colors [&_svg]:size-[15px]', on ? 'bg-surface text-[oklch(0.5_0.1_200)] shadow-1 in-data-[theme=dark]:text-[oklch(0.82_0.1_190)]' : 'text-ink-3 group-hover/ch:text-ink-2')}>
                    {on && playing ? <Bars /> : c.icon ?? <span className="nums text-[12px]">{i + 1}</span>}
                  </span>
                  <span className={cn('relative min-w-0 flex-1 truncate', on ? 'font-medium text-ink' : 'text-ink-2 group-hover/ch:text-ink')}>{c.title}</span>
                  <span className="nums relative shrink-0 text-[13px] text-ink-3">{sound ? clockTime(c.start) : ''}</span>
                </button>
              </li>
            )
          })}
        </ol>
        {region}
      </section>
    </Kit>
  )
}

/** Three small bars that breathe while a chapter plays. Still when asked for less motion. */
function Bars() {
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-[2px]">
      {[0, 1, 2].map((i) => (
        <span key={i} className="w-[3px] origin-bottom rounded-full bg-current motion-safe:animate-[media-audio-bar_900ms_ease-in-out_infinite]" style={{ height: '100%', animationDelay: `${i * -280}ms`, transform: `scaleY(${[0.55, 1, 0.7][i]})` }} />
      ))}
      <style>{'@keyframes media-audio-bar{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}'}</style>
    </span>
  )
}
