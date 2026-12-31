'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Bird, CloudRain, Waves, Wind } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { type AudioChapter, MediaAudio, type Sound } from '../components/media-audio'
import { borrow, pixels } from '../components/lib/image-gen'

/* Sample content. The people and companies are made up. */
const PARTS = [
  { title: 'Rain on the roof', sound: 'rain', seconds: 22, icon: <CloudRain /> },
  { title: 'Wind chimes on the porch', sound: 'chimes', seconds: 24, icon: <Wind /> },
  { title: 'The stream fills up', sound: 'stream', seconds: 20, icon: <Waves /> },
  { title: 'Birds come back', sound: 'birds', seconds: 22, icon: <Bird /> },
] as const

const chapters: AudioChapter[] = PARTS.map((p, i) => ({ title: p.title, icon: p.icon, start: PARTS.slice(0, i).reduce((n, q) => n + q.seconds, 0) }))

let made: Promise<Sound> | null = null

const load = () => (made ??= synth())

async function synth(): Promise<Sound> {
  const sr = 24000
  const total = PARTS.reduce((n, p) => n + p.seconds, 0)
  const N = total * sr
  const L = new Float32Array(N), R = new Float32Array(N)
  let seed = 7
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) % 100000) / 100000 }
  const pink = () => { let b0 = 0, b1 = 0, b2 = 0; return () => { const w = rnd() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; return (b0 + b1 + b2 + w * 0.1848) * 0.2 } }
  const pl = pink(), pr = pink()
  const at = (t: number) => Math.floor(t * sr)

  /* One short sound dropped in at time t. */
  const add = (t: number, len: number, pan: number, fn: (s: number, i: number) => number) => {
    const a = at(t), n = at(len), gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4)
    for (let i = 0; i < n && a + i < N; i++) { const v = fn(i / sr, i); L[a + i] += v * gl; R[a + i] += v * gr }
  }
  const drop = (t: number, amp: number) => {
    const f = 1800 + rnd() * 4200, w = (2 * Math.PI * f) / sr, r = 0.985, c = 2 * r * Math.cos(w)
    let y1 = 0, y2 = 0
    add(t, 0.03, rnd() * 1.6 - 0.8, (s) => { const x = (rnd() * 2 - 1) * Math.exp(-s / 0.004); const y = c * y1 - r * r * y2 + x; y2 = y1; y1 = y; return y * amp * 0.05 })
  }
  const plink = (t: number, amp: number) => {
    const f = 900 + rnd() * 1000
    let ph = 0
    add(t, 0.12, rnd() * 1.2 - 0.6, (s) => { ph += (2 * Math.PI * f * (1 - s * 2.2)) / sr; return Math.sin(ph) * Math.exp(-s / 0.025) * amp })
  }
  const bell = (t: number, f: number, amp: number) => {
    const parts = [[1, 1, 3.2], [2.76, 0.45, 1.6], [5.4, 0.22, 0.8], [8.93, 0.1, 0.4]].filter(([m]) => f * m < 10500)
    add(t, 4, rnd() * 1.4 - 0.7, (s) => { let v = 0; for (const [m, a, d] of parts) v += Math.sin(2 * Math.PI * f * m * s) * a * Math.exp(-s / d); return v * amp * Math.min(1, s / 0.002) })
  }
  const bubble = (t: number, amp: number) => {
    const f = 280 + rnd() * 420, len = 0.03 + rnd() * 0.04
    let ph = 0
    add(t, len, rnd() * 1.2 - 0.6, (s) => { ph += (2 * Math.PI * f * Math.pow(2.2, s / len)) / sr; return Math.sin(ph) * Math.sin((Math.PI * s) / len) * amp })
  }
  const chirp = (t: number, f: number, dir: number, len: number, amp: number, pan: number) => {
    let ph = 0
    add(t, len, pan, (s) => { const k = s / len; ph += (2 * Math.PI * f * (1 + dir * 0.4 * k) * (1 + 0.02 * Math.sin(2 * Math.PI * 30 * s))) / sr; return Math.sin(ph) * Math.sin(Math.PI * k) ** 2 * amp })
  }
  /* How loud a part is at t: it fades in and out over the seams. */
  const fade = (t: number, a: number, b: number, first: boolean, last: boolean) => {
    const i = first ? Math.min(1, t / 0.4) : Math.min(1, Math.max(0, (t - (a - 0.8)) / 1.6))
    const o = last ? Math.min(1, Math.max(0, (b - t) / 2.5)) : Math.min(1, Math.max(0, (b + 0.8 - t) / 1.6))
    return i * o
  }

  let start = 0
  for (let p = 0; p < PARTS.length; p++) {
    const { sound, seconds } = PARTS[p]
    const a = start, b = start + seconds, first = p === 0, last = p === PARTS.length - 1
    const from = Math.max(0, a - 0.8), to = Math.min(total, b + 0.8)
    /* Weather comes and goes: rain in gusts, chimes when the wind picks up. */
    const swell = (t: number) => sound === 'rain' ? 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 0.83 + 0.6) * Math.sin(t * 0.31 + 1.3)) : sound === 'chimes' ? 0.18 + 0.82 * Math.max(0, Math.sin(t * 0.52 + 0.2)) ** 2 : sound === 'stream' ? 0.7 + 0.3 * Math.sin(t * 0.4) * Math.sin(t * 1.1) : 1
    const level = (t: number) => fade(t, a, b, first, last)
    /* Beds: noise shaped with one-pole filters. */
    let l1 = 0, r1 = 0, l2 = 0, r2 = 0, bl = 0, br = 0
    const bed = sound === 'rain' ? { lp: 0.45, hp: 0.04, amp: 0.55 } : sound === 'chimes' ? { lp: 0.3, hp: 0.04, amp: 0.26 } : sound === 'stream' ? { lp: 0.5, hp: 0.06, amp: 0.12 } : { lp: 0.09, hp: 0.01, amp: 0.16 }
    for (let i = at(from); i < at(to) && i < N; i++) {
      const t = i / sr, g = level(t) * bed.amp * swell(t)
      const xl = pl(), xr = pr()
      l1 += bed.lp * (xl - l1); r1 += bed.lp * (xr - r1); l2 += bed.hp * (l1 - l2); r2 += bed.hp * (r1 - r2)
      let vl = (l1 - l2) * g, vr = (r1 - r2) * g
      if (sound === 'stream') {
        /* Brown noise with a slow wobble: water over stones. */
        bl = (bl + 0.02 * xl) / 1.02; br = (br + 0.02 * xr) / 1.02
        const wob = 0.75 + 0.25 * Math.sin(t * 1.7) * Math.sin(t * 0.43)
        vl += bl * 1.1 * level(t) * wob * swell(t); vr += br * 1.1 * level(t) * (1.5 - wob) * swell(t)
      }
      L[i] += vl; R[i] += vr
    }
    /* What happens on top. */
    for (let t = from; t < to; t += 0.001) {
      const g = level(t) * swell(t)
      if (g < 0.02) continue
      if (sound === 'rain') { if (rnd() < 0.022 * g) drop(t, g * (0.4 + rnd())); if (rnd() < 0.0011) plink(t, g * 0.1) }
      if (sound === 'chimes') { if (rnd() < 0.005) drop(t, g * 0.4) }
      if (sound === 'stream') { if (rnd() < 0.007) bubble(t, g * (0.05 + rnd() * 0.08)) }
      if (sound === 'birds') { if (rnd() < 0.002) drop(t, g * 0.35) }
    }
    if (sound === 'chimes') {
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]
      for (let t = a + 0.4; t < b - 1; t += 0.18 + rnd() * 0.5) {
        const w = swell(t)
        if (rnd() > w) continue
        const n = 1 + Math.floor(rnd() * 3 * w)
        for (let k = 0; k < n; k++) bell(t + k * (0.08 + rnd() * 0.12), scale[Math.floor(rnd() * scale.length)], 0.11 * w * level(t))
      }
    }
    if (sound === 'birds') {
      const birds = [{ f: 3200, dir: 1, pan: -0.6, amp: 0.22 }, { f: 2500, dir: -1, pan: 0.5, amp: 0.18 }, { f: 3900, dir: 1, pan: 0.15, amp: 0.08 }]
      for (let t = a + 0.5; t < b - 0.8; t += 0.7 + rnd() * 1.6) {
        const bd = birds[Math.floor(rnd() * birds.length)]
        let u = t
        for (let k = 0, n = 3 + Math.floor(rnd() * 5); k < n; k++) { const len = 0.05 + rnd() * 0.08; chirp(u, bd.f * (0.9 + rnd() * 0.2), bd.dir, len, bd.amp * level(u), bd.pan); u += len + 0.03 + rnd() * 0.05 }
      }
    }
    start = b
    await new Promise((r) => setTimeout(r))
  }
  let top = 0
  for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i]))
  const k = 0.86 / (top || 1)
  for (let i = 0; i < N; i++) { L[i] *= k; R[i] *= k }
  return { sampleRate: sr, channels: [L, R] }
}

/** The cover: a koi pond at dawn, painted by the same engine as the image pieces. */
function Cover() {
  const c = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = c.current
    if (!el) return
    const [e, back] = borrow()
    if (!e) return back
    const { w, h } = pixels(el)
    el.width = w; el.height = h
    const pic = e.paint({ scene: 'koi', seed: 23, light: 0.4 }, w * 1.5, h * 1.5)
    if (pic) { e.draw(el, { b: pic, style: 'watercolor' }); pic.free() }
    return back
  }, [])
  return <canvas ref={c} aria-hidden className="absolute inset-0 size-full" />
}

export const Demo = () => (
  <MediaAudio
    show="Field notes · Episode 12"
    title="Rain over the koi pond"
    meta="Recorded at the Hoshino tea garden by Ren Ito"
    art={<Cover />}
    chapters={chapters}
    load={load}
  />
)
