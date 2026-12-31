// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { dice } from './dice'

/** A word and when it's heard, in seconds from the start of its line. */
export type Timed = { word: string; start: number; end: number }

/**
 * Rough timings for a line read aloud, for when you have the words but not the audio yet.
 * Longer words take longer, and commas and full stops leave the gaps a person would.
 */
export function timeWords(text: string, pace = 1, from = 0): Timed[] {
  let at = from
  return text.split(/\s+/).filter(Boolean).map((word) => {
    const letters = word.replace(/[^\p{L}\p{N}]/gu, '').length
    const start = at, end = start + (0.11 + 0.052 * letters) / pace
    at = end + (/[.?!]$/.test(word) ? 0.42 : /[,;:—]$/.test(word) ? 0.22 : 0.035) / pace
    return { word, start, end }
  })
}

/** How loud a line is at time `t`, 0 to 1. Each word swells and fades, with its own syllables. */
export function loudness(words: Timed[], t: number, seed = 1) {
  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    if (t < w.start) return 0.04
    if (t > w.end) continue
    const k = (t - w.start) / (w.end - w.start)
    const r = dice(seed * 131 + i * 7)
    const syllables = Math.max(1, Math.round((w.end - w.start) * 5.5))
    const hump = Math.sin(Math.PI * k) ** 0.7
    const beat = 0.62 + 0.38 * Math.abs(Math.sin(Math.PI * k * syllables + r() * 2))
    return Math.min(1, (0.45 + 0.55 * r()) * hump * beat)
  }
  return 0.04
}

/**
 * Made-up audio peaks that look like speech: words as clusters of syllables, breaths between them.
 * The same seed always gives the same shape.
 */
export function speechPeaks(seed: number, count: number, opts: { gaps?: number; even?: number } = {}) {
  const r = dice(seed), out = new Float32Array(count)
  const gaps = opts.gaps ?? 0.12, even = opts.even ?? 0
  let i = 0
  while (i < count) {
    if (r() < gaps) { const n = 2 + Math.floor(r() * 5); for (let k = 0; k < n && i < count; k++) out[i++] = 0.03 + r() * 0.04; continue }
    const n = 4 + Math.floor(r() * 12), top = 0.35 + r() * 0.65, syl = 1 + Math.floor(r() * 3)
    for (let k = 0; k < n && i < count; k++) {
      const x = k / (n - 1 || 1)
      const shape = Math.sin(Math.PI * x) ** 0.6 * (0.7 + 0.3 * Math.abs(Math.sin(Math.PI * x * syl)))
      const v = top * shape * (0.8 + 0.2 * r())
      out[i++] = Math.max(0.05, v * (1 - even) + (0.55 * Math.sin(Math.PI * x) ** 0.5) * even)
    }
  }
  return out
}

/** 75.4 -> "1:15" */
export const clockTime = (s: number) => {
  const t = Math.max(0, Math.floor(s))
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
}

/** Turns a live audio stream (a microphone, or a voice you're playing) into a 0 to 1 loudness you can read every
    frame, the shape VoiceOrb's `level` wants. Loudness is measured in decibels, so a quiet voice still moves it and
    a loud one doesn't pin it. You own the stream: `stop()` only lets go of the audio graph. */
export function streamLevel(stream: MediaStream) {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  const ctx = new AC()
  const source = ctx.createMediaStreamSource(stream)
  const meter = ctx.createAnalyser()
  meter.fftSize = 1024
  source.connect(meter)
  const buf = new Float32Array(meter.fftSize)
  void ctx.resume()
  return {
    level: () => {
      meter.getFloatTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i]
      const db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-9)
      /* -55 dB is a quiet room, -15 dB is someone speaking up close. */
      return Math.min(1, Math.max(0, (db + 55) / 40))
    },
    stop: () => { source.disconnect(); void ctx.close() },
  }
}
