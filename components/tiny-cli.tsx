'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { RotateCw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

export type Step = { /** While it runs, e.g. "Checking environment". */ doing: string; /** Once done, e.g. "Checked 3 environment variables". */ done: string; seconds: number }
export type Route = { path: string; kb: number; /** Server functions show "function" instead of a size bar. */ fn?: boolean }
type Props = {
  /** The folder the prompt sits in. */
  folder: string
  command: string
  tool: string
  version: string
  project: string
  target: string
  /** Quick steps that just tick. */
  steps: Step[]
  pages: number
  /** Upload size in megabytes, and how many files changed. */
  upload: { mb: number; files: number; seconds: number }
  buildSeconds: number
  routes: Route[]
  url: string
  /** The last quiet line, e.g. how to undo. */
  after: string
}

/* Everything is laid out on a grid this many characters wide, and the type shrinks to fit narrow screens rather than wrapping. */
const COLS = 48
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
const BAR = 16

type Seg = [string, string?]
type Line = Seg[]
const T = { dim: 'text-ink-3', ok: 'text-ok', info: 'text-info', ink: 'text-ink', bold: 'text-ink font-medium' }

/**
 * A progress bar to the eighth of a character, the way good terminals draw it with ▏▎▍▌ blocks, so it creeps instead
 * of stepping. It's drawn as a box on the character grid rather than block glyphs, which most fonts draw with seams.
 */
const bar = (frac: number, width: number, kind = 'bar'): Seg => [`${Math.round(Math.max(0, Math.min(1, frac)) * width * 8) / 8}:${width}`, kind]
const right = (left: string, r: string) => left + ' '.repeat(Math.max(1, COLS - left.length - r.length)) + r

/**
 * A command-line tool shown the way it really runs: the command types itself, quick steps tick, progress lines
 * fill to an eighth of a character and are then replaced in place by their finished line, the route table lines up
 * on the character grid, and the last line is a link you can open. Most terminal mockups are a still picture of
 * text; the part they leave out is the timing, and the timing is what makes a tool feel fast and careful.
 */
export function TinyCli(p: Props) {
  const still = useStill()
  /* It opens on the finished run, so the first thing anyone sees is a whole, calm deploy. Run again plays it live. */
  const [t, setT] = useState(Infinity)
  const [run, setRun] = useState(0)
  const [say, region] = useAnnouncer()
  const said = useRef(new Set<string>())

  /* The timeline, in seconds from pressing Enter. Each later moment is worked out from the one before. */
  const typeFrom = 0.35, typeEach = 0.045
  const enterAt = typeFrom + p.command.length * typeEach + 0.25
  const headAt = enterAt + 0.2
  const stepAt: number[] = []
  let c = headAt + 0.3
  for (const s of p.steps) { stepAt.push(c); c += 0.35 + s.seconds * 0.25 }
  const buildFrom = c, buildTo = c + 2.1
  const upFrom = buildTo + 0.15, upTo = upFrom + 1.1
  const tableAt = upTo + 0.25
  const liveAt = tableAt + p.routes.length * 0.07 + 0.35
  const end = liveAt + 0.7
  const total = p.steps.reduce((a, s) => a + s.seconds, 0) + p.buildSeconds + p.upload.seconds + 0.3

  useEffect(() => {
    if (still || run === 0) { setT(Infinity); return }
    setT(0)
    said.current.clear()
    let raf = 0, from = 0
    const tick = (now: number) => {
      if (!from) from = now
      const s = (now - from) / 1000
      setT(s)
      if (s < end + 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [run, still, end])

  /* Three moments are worth hearing; the rest is detail. Reduced motion lands on the end without reading the middle. */
  useEffect(() => {
    const marks: [string, number, string][] = [['start', enterAt, `Running ${p.command}`], ['built', buildTo, `Built ${p.pages} pages`], ['live', liveAt, `Live in ${total.toFixed(1)} seconds at ${p.url}`]]
    for (const [key, at, text] of marks) if (t >= at && t !== Infinity && !said.current.has(key)) { said.current.add(key); say(text) }
  }, [t, enterAt, buildTo, liveAt, total, p.command, p.pages, p.url, say])

  const spin = SPIN[Math.floor(t / 0.08) % SPIN.length]
  const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 1.6)
  const lines: (Line | null)[] = []

  const typed = p.command.slice(0, Math.max(0, Math.floor((t - typeFrom) / typeEach)))
  const caret = (on: boolean) => on ? <span className="tiny-cli-caret" /> : null
  const prompt = (txt: string): Line => [[p.folder, T.info], [' ❯ ', T.dim], [txt, T.ink]]
  lines.push(prompt(t >= enterAt ? p.command : typed))
  lines.push(t >= headAt ? [] : null)
  lines.push(t >= headAt ? [['  ' + p.tool, T.bold], [' ' + p.version, T.dim], [' · ', T.dim], [p.project, T.ink], [' → ', T.dim], [p.target, T.ink]] : null)
  lines.push(t >= headAt ? [] : null)
  p.steps.forEach((s, i) => {
    const at = stepAt[i], doneAt = at + 0.35 + s.seconds * 0.25 - 0.05
    if (t < at) return lines.push(null)
    if (t < doneAt) return lines.push([['  ', ''], [spin, 'spin'], [' ', ''], [s.doing, T.ink]])
    const left = '  ✓ ' + s.done
    lines.push([['  ✓ ', T.ok], [s.done, T.ink], [right(left, s.seconds.toFixed(1) + 's').slice(left.length), T.dim]])
  })
  if (t < buildFrom) lines.push(null)
  else if (t < buildTo) {
    const f = ease((t - buildFrom) / (buildTo - buildFrom))
    const n = `${Math.round(f * p.pages)}/${p.pages}`
    lines.push([['  ', ''], [spin, 'spin'], [' ', ''], ['Building pages  ', T.ink], bar(f, BAR), ['  ' + n.padStart(String(p.pages).length * 2 + 1), T.dim]])
  } else {
    const left = `  ✓ Built ${p.pages} pages`
    lines.push([['  ✓ ', T.ok], [`Built ${p.pages} pages`, T.ink], [right(left, p.buildSeconds.toFixed(1) + 's').slice(left.length), T.dim]])
  }
  if (t < upFrom) lines.push(null)
  else if (t < upTo) {
    const f = ease((t - upFrom) / (upTo - upFrom))
    lines.push([['  ', ''], [spin, 'spin'], [' ', ''], ['Uploading       ', T.ink], bar(f, BAR), [`  ${(f * p.upload.mb).toFixed(1)}/${p.upload.mb.toFixed(1)} MB`, T.dim]])
  } else {
    const what = `Uploaded ${p.upload.files} changed files`, left = '  ✓ ' + what
    lines.push([['  ✓ ', T.ok], [what, T.ink], [right(left, p.upload.seconds.toFixed(1) + 's').slice(left.length), T.dim]])
  }
  lines.push(t >= tableAt ? [] : null)
  lines.push(t >= tableAt ? [['    ' + 'Route'.padEnd(20) + 'Size'.padStart(8), T.dim]] : null)
  const most = Math.max(...p.routes.map((r) => r.kb))
  p.routes.forEach((r, i) => {
    if (t < tableAt + 0.07 * (i + 1)) return lines.push(null)
    const size = (r.kb.toFixed(1) + ' kB').padStart(8)
    lines.push([['    ' + r.path.padEnd(20), T.ink], [size, T.ink], ['  ', ''], r.fn ? ['function', T.dim] : bar(r.kb / most, 8, 'size')])
  })
  lines.push(t >= liveAt ? [] : null)
  lines.push(t >= liveAt ? [['  ● ', T.ok], ['Live', 'text-ok font-medium'], [` in ${total.toFixed(1)}s`, T.ink]] : null)
  lines.push(t >= liveAt ? [['    ', ''], [p.url, 'link']] : null)
  lines.push(t >= liveAt ? [['    ' + p.after, T.dim]] : null)
  lines.push(t >= end ? [] : null)
  lines.push(t >= end ? prompt('') : null)

  const done = t >= end
  const typing = t >= typeFrom - 0.2 && t < enterAt
  const last = lines.length - 1

  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-4">
        <style>{CSS}</style>
        <div className="w-full max-w-[560px] overflow-hidden rounded-xl bg-surface shadow-3">
          <div className="relative flex h-9 items-center border-b border-line bg-sunken px-3.5">
            <div aria-hidden className="flex gap-2">{[0, 1, 2].map((i) => <span key={i} className="size-[11px] rounded-full bg-line-2" />)}</div>
            <div className="absolute inset-x-16 truncate text-center text-[12.5px] text-ink-3 nums">{p.folder} — {p.tool}</div>
          </div>
          <div className="[container-type:inline-size] px-4 pt-3.5 pb-4 sm:px-5">
            <pre
              tabIndex={0}
              aria-label={still ? `Terminal output of ${p.command}` : `Terminal output of ${p.command}. Press Enter to run it again.`}
              onKeyDown={(e) => { if (e.key === 'Enter' && !still) { e.preventDefault(); setRun((r) => r + 1) } }}
              className="tiny-cli-grid rounded-md font-mono text-ink outline-offset-4"
            >
              <span aria-hidden>
                {lines.map((l, i) => (
                  <span key={i} className="block h-[1.62em] whitespace-pre">
                    {l?.map(([s, k], j) => {
                      if (k === 'link') return <a key={j} href={p.url} target="_blank" rel="noreferrer" tabIndex={done ? 0 : -1} className="tiny-cli-link text-info">{s}</a>
                      if (k === 'spin') return <span key={j} className="inline-block w-[1ch] text-center text-info">{s}</span>
                      if (k === 'bar' || k === 'size') {
                        const [fill, width] = s.split(':').map(Number)
                        return <span key={j} className={cn('tiny-cli-bar', k === 'size' && 'is-size')} style={{ width: `${width}ch` }}><span style={{ width: `${fill}ch` }} /></span>
                      }
                      return <span key={j} className={k}>{s}</span>
                    })}
                    {i === 0 && caret(typing || (t < typeFrom - 0.2))}
                    {i === last && l && caret(done)}
                    {l ? '' : '\u00a0'}
                  </span>
                ))}
              </span>
              <span className="sr-only">{done ? `${p.tool} deployed ${p.project} to ${p.target}. ${p.pages} pages built, ${p.upload.files} files uploaded. Live in ${total.toFixed(1)} seconds at ${p.url}.` : `Running ${p.command}`}</span>
            </pre>
          </div>
        </div>
        {/* With reduced motion the run is shown finished, so there is nothing to replay. */}
        {!still && <Button variant="ghost" onClick={() => setRun((r) => r + 1)}>
          <RotateCw className={cn('size-3.5', !done && 'tiny-cli-turn')} aria-hidden />Run again
        </Button>}
        {region}
      </div>
    </Kit>
  )
}

const CSS = `
.isle .tiny-cli-grid { font-size: min(13px, calc(100cqw / ${COLS} / 0.6)); line-height: 1.62; letter-spacing: 0; font-variant-ligatures: none; }
.isle .tiny-cli-bar { display: inline-block; height: 0.78em; vertical-align: -0.06em; border-radius: 1.5px; background: var(--line); overflow: hidden; }
.isle .tiny-cli-bar > span { display: block; height: 100%; background: var(--info); }
.isle .tiny-cli-bar.is-size { height: 0.56em; vertical-align: 0.02em; background: none; }
.isle .tiny-cli-bar.is-size > span { background: color-mix(in oklab, var(--info) 45%, transparent); border-radius: 1.5px; }
.isle .tiny-cli-caret { display: inline-block; width: 1ch; height: 1.2em; vertical-align: -0.24em; background: var(--ink-3); animation: hv-caret 1.1s steps(1) infinite; }
.isle .tiny-cli-link { text-decoration: underline; text-decoration-color: color-mix(in oklab, var(--info) 40%, transparent); text-underline-offset: 3px; border-radius: 2px; }
.isle .tiny-cli-link:hover { text-decoration-color: var(--info); }
.isle .tiny-cli-turn { animation: tiny-cli-turn 1s linear infinite; }
@keyframes tiny-cli-turn { to { rotate: 360deg; } }
@media (prefers-reduced-motion: reduce) { .isle .tiny-cli-caret, .isle .tiny-cli-turn { animation: none; } }
`
