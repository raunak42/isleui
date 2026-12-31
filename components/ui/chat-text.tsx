// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { dice } from '../lib/dice'
import { useStill } from '../lib/still'

/*
  The parts every chat piece shares: a believable pace for made-up answers,
  a reveal that smooths out bursty streams, and markdown that never jumps
  while it's still arriving.
*/

export const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done) => {
    if (signal?.aborted) return done()
    const t = setTimeout(done, ms)
    signal?.addEventListener('abort', () => { clearTimeout(t); done() }, { once: true })
  })

/**
 * Yields text the way a model sends it: a few tokens at a time, quick in the
 * middle of a thought, slower at the end of a sentence, with the odd stall.
 * The same seed always gives the same rhythm.
 */
export async function* pace(text: string, { seed = 7, signal, speed = 1 }: { seed?: number; signal?: AbortSignal; speed?: number } = {}) {
  const roll = dice(seed)
  const tokens = text.match(/\S+\s*|\s+/g) ?? []
  let i = 0
  while (i < tokens.length) {
    if (signal?.aborted) return
    const take = 1 + Math.floor(roll() * roll() * 4)
    const chunk = tokens.slice(i, i + take).join('')
    i += take
    yield chunk
    const end = chunk.trimEnd()
    let ms = 22 + roll() * 46
    if (/[.?!:]$/.test(end)) ms += 110 + roll() * 200
    else if (/,$/.test(end)) ms += 40 + roll() * 70
    if (/\n\n/.test(chunk)) ms += 160 + roll() * 260
    if (roll() < 0.04) ms += 240 + roll() * 380
    await wait(ms / speed, signal)
  }
}

/**
 * How much of `target` to show. Bursts drain quickly, gaps stay gaps, and it
 * only ever stops at the end of a word, so a word never grows letter by letter.
 */
export function useReveal(target: string, live: boolean, /** Change it to show a different text, whole. */ id?: string | number) {
  const still = useStill()
  const [shown, setShown] = useState(live && !still ? 0 : target.length)
  const at = useRef(shown)
  const was = useRef(id)
  if (was.current !== id) { was.current = id; at.current = live ? 0 : target.length; if (shown !== at.current) setShown(at.current) }
  useEffect(() => {
    if (still) { at.current = target.length; setShown(target.length); return }
    if (at.current > target.length) { at.current = target.length; setShown(target.length) }
    if (at.current >= target.length) return
    let frame = 0
    let last = performance.now()
    let budget = 0
    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      const behind = target.length - at.current
      budget += (dt / 1000) * (70 + behind * (live ? 6 : 14))
      if (budget >= 1) {
        let to = Math.min(target.length, at.current + Math.floor(budget))
        budget -= Math.floor(budget)
        /* Finish the word it's in the middle of. */
        while (to < target.length && /\S/.test(target[to])) to++
        while (to < target.length && /[ \t]/.test(target[to])) to++
        at.current = to
        setShown(to)
      }
      if (at.current < target.length) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, live, still])
  return target.slice(0, Math.min(shown, target.length))
}

type Run = { kind: 'text' | 'bold' | 'code'; text: string; at: number } | { kind: 'cite'; ids: number[]; at: number; end: number }
type Block = { kind: 'p' | 'h' | 'ul' | 'ol'; at: number; lines: Run[][]; /** The line before ended in two spaces: a hard break. */ breaks?: boolean[] }

/** Reads markdown that may be cut off anywhere. A half-typed marker is held back until it means something. */
export function parse(text: string): Block[] {
  const blocks: Block[] = []
  let open: Block | null = null
  let at = 0
  const rows = text.split('\n')
  rows.forEach((row, n) => {
    const start = at
    at += row.length + 1
    const last = n === rows.length - 1
    if (!row.trim()) { open = null; return }
    if (last && /^\s*(#{1,3}|-|\d+\.?)$/.test(row)) return
    const h = row.match(/^(#{1,3}) /), ul = row.match(/^- /), ol = row.match(/^\d+\. /)
    const mark = (h?.[0] ?? ul?.[0] ?? ol?.[0] ?? '').length
    const runs = inline(row.slice(mark), start + mark)
    const kind: Block['kind'] = h ? 'h' : ul ? 'ul' : ol ? 'ol' : 'p'
    if (open && open.kind === kind && kind !== 'h') { open.lines.push(runs); open.breaks!.push(/ {2}$/.test(rows[n - 1])) }
    else { open = { kind, at: start, lines: [runs], breaks: [false] }; blocks.push(open) }
    if (kind === 'h') open = null
  })
  return blocks
}

function inline(line: string, base: number): Run[] {
  const runs: Run[] = []
  const re = /\*\*|`|\[(\d+(?:,\s?\d+)*)\]/g
  let bold = false, code = false, from = 0
  const push = (to: number) => { if (to > from) runs.push({ kind: code ? 'code' : bold ? 'bold' : 'text', text: line.slice(from, to), at: base + from }) }
  for (let m = re.exec(line); m; m = re.exec(line)) {
    if (code && m[0] !== '`') continue
    /* A citation hugs the word before it. */
    push(m[1] && line[m.index - 1] === ' ' ? m.index - 1 : m.index)
    if (m[0] === '**') bold = !bold
    else if (m[0] === '`') code = !code
    else runs.push({ kind: 'cite', ids: m[1].split(',').map(Number), at: base + m.index, end: base + m.index + m[0].length })
    from = m.index + m[0].length
  }
  /* A lone "*" or a "[1" at the very end is a marker still arriving. */
  let rest = line.slice(from)
  rest = rest.replace(/\*$|\[[\d,\s]*$/, '')
  if (rest) runs.push({ kind: code ? 'code' : bold ? 'bold' : 'text', text: rest, at: base + from })
  return runs
}

type MdProps = {
  text: string
  /** New words fade in while this is on. */
  live?: boolean
  /** Draws a citation. `0` means the sentence has no source. */
  cite?: (ids: number[], at: number, end: number) => ReactNode
  /** Shades the words between these two offsets. */
  mark?: [number, number] | null
  /** Shown after a block, keyed by the block's offset. */
  after?: (at: number, end: number) => ReactNode
  className?: string
}

/** Markdown drawn word by word. Each word keeps its place as more arrive, so nothing already on screen moves. */
export function Md({ text, live, cite, mark, after, className }: MdProps) {
  const still = useStill()
  const blocks = parse(text)
  const fresh = live && !still ? 'animate-[hv-appear_320ms_ease-out]' : undefined
  const words = (r: Extract<Run, { text: string }>) =>
    (r.text.match(/\S+\s*|\s+/g) ?? []).reduce<{ at: number; nodes: ReactNode[] }>((acc, w) => {
      const at = r.at + acc.at
      const on = mark && at >= mark[0] && at < mark[1]
      /* Only the ends are rounded, so a run of words reads as one mark. */
      const first = on && at === mark[0], last = on && at + w.trimEnd().length >= mark[1] - 1
      /* The shade comes from `--mark` when the piece sets one. */
      acc.nodes.push(<span key={at} className={cn(fresh, on && 'bg-[var(--mark,var(--live-soft))] text-ink', first && 'rounded-l-[3px] shadow-[-3px_0_0_var(--mark,var(--live-soft))]', last && 'rounded-r-[3px] shadow-[3px_0_0_var(--mark,var(--live-soft))]')}>{w}</span>)
      acc.at += w.length
      return acc
    }, { at: 0, nodes: [] }).nodes
  const line = (runs: Run[]) => runs.map((r) => r.kind === 'cite' ? <Fragment key={`c${r.at}`}>{cite?.(r.ids, r.at, r.end)}</Fragment>
    : r.kind === 'bold' ? <strong key={r.at} className="font-semibold">{words(r)}</strong>
    : r.kind === 'code' ? <code key={r.at} className="rounded-[5px] bg-sunken px-1 py-px font-mono text-[0.9em] shadow-[inset_0_0_0_1px_var(--line)]">{words(r)}</code>
    : <Fragment key={r.at}>{words(r)}</Fragment>)
  return (
    <div className={cn('leading-[23px]', className)}>
      {blocks.map((b, i) => {
        const end = blocks[i + 1]?.at ?? text.length
        const body = b.kind === 'h' ? <h4 className="mt-4 mb-1.5 font-semibold first:mt-0">{line(b.lines[0])}</h4>
          : b.kind === 'p' ? <p className="mb-3 last:mb-0">{b.lines.map((l, k) => <Fragment key={k}>{k > 0 && (b.breaks?.[k] ? <br /> : ' ')}{line(l)}</Fragment>)}</p>
          : <ul className="mb-3 space-y-1 last:mb-0">{b.lines.map((l, k) => (
              <li key={k} className={cn('flex gap-2.5', fresh)}>
                {b.kind === 'ul' ? <span aria-hidden className="mt-[9.5px] size-[5px] shrink-0 rounded-full bg-ink-3" /> : <span className="nums w-4 shrink-0 text-right text-ink-3">{k + 1}.</span>}
                <span className="min-w-0 flex-1">{line(l)}</span>
              </li>
            ))}</ul>
        return <Fragment key={b.at}>{body}{after?.(b.at, end)}</Fragment>
      })}
    </div>
  )
}

/** Plain text of some markdown, for copying and for screen readers. */
export const plain = (md: string) => md.replace(/\*\*|`|\s?\[\d+(?:,\s?\d+)*\]/g, '').replace(/^#{1,3} /gm, '')

/** The longest run of items two lists share, in order, as index pairs. Small lists only: it's quadratic. */
export function common<A, B>(a: A[], b: B[], same: (x: A, y: B) => boolean) {
  const n = a.length, m = b.length
  const t = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = same(a[i], b[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const pairs: [number, number][] = []
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (same(a[i], b[j])) { pairs.push([i, j]); i++; j++ } else if (t[i + 1][j] >= t[i][j + 1]) i++
    else j++
  }
  return pairs
}
