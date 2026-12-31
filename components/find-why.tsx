'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CheckSquare, FileText, Hash, MessageSquare, Search, User, X, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { cn } from './lib/cn'
import { ease, enter, move } from './lib/motion'
import { match } from './lib/search'
import { useStill } from './lib/still'

export type Doc = {
  id: string
  kind: 'note' | 'task' | 'person'
  title: string
  body?: string
  tags?: string[]
  by?: string
  comments?: { by: string; text: string }[]
  meta?: string
}
type Props = { docs: Doc[]; tries?: string[]; initial?: string; placeholder?: string }

type Snip = { text: string; marks: number[] }
type Why = {
  doc: Doc
  score: number
  title: number[]
  initials: boolean
  tags: { tag: string; n: number }[]
  by?: { at: number; n: number }
  body?: Snip
  comment?: Snip & { by: string; byMarks: number[] }
  /** Where each word was found, in plain words, for screen readers. */
  said: string[]
}

const icons: Record<Doc['kind'], LucideIcon> = { note: FileText, task: CheckSquare, person: User }
const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)
/** Where a word starts in some text: the start of a word first, then anywhere for three letters or more. */
function find(w: string, text: string) {
  const hay = text.toLowerCase()
  for (let i = hay.indexOf(w); i >= 0; i = hay.indexOf(w, i + 1)) if (i === 0 || !/[\p{L}\p{N}]/u.test(hay[i - 1])) return i
  return w.length >= 3 ? hay.indexOf(w) : -1
}
/** Where a name has a word starting with w: "du" in "Ines Duarte" is 5. */
function startOfWord(w: string, name?: string) {
  if (!name) return -1
  let at = 0
  for (const part of name.split(' ')) {
    if (part.toLowerCase().startsWith(w)) return at
    at += part.length + 1
  }
  return -1
}
/* A short piece of the text around the first match, cut at word edges, with every word's matches marked. */
function snip(text: string, ws: string[], at: number): Snip {
  let a = Math.max(0, at - 30)
  let b = Math.min(text.length, at + 64)
  if (a > 0) a = text.indexOf(' ', a) + 1 || a
  if (b < text.length) b = text.lastIndexOf(' ', b) > at ? text.lastIndexOf(' ', b) : b
  const lead = a > 0 ? '…' : ''
  const piece = lead + text.slice(a, b).trim() + (b < text.length ? '…' : '')
  const marks: number[] = []
  for (const w of ws) {
    const i = find(w, piece)
    if (i >= 0) for (let k = 0; k < w.length; k++) marks.push(i + k)
  }
  return { text: piece, marks }
}

/**
 * Search as you type that shows its working. Each result says why it's there: the letters
 * in the title, a line from inside the note, what a teammate said in a comment, a tag, or
 * just the initials. The ink goes down as you type, so you can see the match being made.
 */
export function FindWhy({ docs, tries = [], initial = '', placeholder = 'Search notes, tasks and people' }: Props) {
  const [query, setQuery] = useState(initial)
  const input = useRef<HTMLInputElement>(null)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  const results = useMemo(() => {
    const ws = words(query)
    if (!ws.length) return []
    const out: Why[] = []
    for (const doc of docs) {
      const why: Why = { doc, score: 0, title: [], initials: false, tags: [], said: [] }
      let ok = true
      const bodyWords: string[] = [], commentWords: string[] = []
      let comment: { by: string; text: string } | undefined
      for (const w of ws) {
        const t = match(w, doc.title)
        if (t) {
          why.title.push(...t.marks)
          why.score += t.score * 3
          if (!doc.title.toLowerCase().includes(w)) why.initials = true
          why.said.push(`${w} in the title`)
          continue
        }
        const tag = doc.tags?.find((x) => x.toLowerCase().startsWith(w))
        if (tag) { why.tags.push({ tag, n: w.length }); why.score += 14; why.said.push(`tagged ${tag}`); continue }
        const by = startOfWord(w, doc.by)
        if (by >= 0) { why.by = { at: by, n: w.length }; why.score += 12; why.said.push(`by ${doc.by}`); continue }
        if (doc.body && find(w, doc.body) >= 0) { bodyWords.push(w); why.score += 6; why.said.push(`${w} in the text`); continue }
        const c = doc.comments?.find((x) => (comment ? x === comment : true) && (find(w, x.text) >= 0 || startOfWord(w, x.by) >= 0))
          ?? doc.comments?.find((x) => find(w, x.text) >= 0 || startOfWord(w, x.by) >= 0)
        if (c) { comment = c; commentWords.push(w); why.score += 5; why.said.push(`${w} in a comment from ${c.by}`); continue }
        ok = false
        break
      }
      if (!ok) continue
      if (bodyWords.length) why.body = snip(doc.body!, bodyWords, find(bodyWords[0], doc.body!))
      if (comment) {
        const inText = commentWords.filter((w) => find(w, comment!.text) >= 0)
        const s = inText.length ? snip(comment.text, inText, find(inText[0], comment.text)) : snip(comment.text, [], 0)
        const byMarks: number[] = []
        for (const w of commentWords) {
          const at = startOfWord(w, comment.by)
          if (at >= 0) for (let k = 0; k < w.length; k++) byMarks.push(at + k)
        }
        why.comment = { ...s, by: comment.by, byMarks }
      }
      out.push(why)
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8)
  }, [docs, query])

  const where = (() => {
    const t = results.filter((r) => r.title.length).length
    return { title: t, elsewhere: results.length - t }
  })()

  const set = (q: string) => setQuery(q)
  /* Counted out loud once typing pauses, not on every letter. */
  useEffect(() => {
    if (!query.trim()) return
    const t = setTimeout(() => say(`${results.length} ${results.length === 1 ? 'result' : 'results'}`), 700)
    return () => clearTimeout(t)
  }, [results, query, say])

  return (
    <Kit>
      <section aria-label="Search" className="w-full max-w-[660px] overflow-hidden rounded-[20px] bg-surface shadow-2">
        <div className="flex h-[72px] items-center gap-3.5 border-b border-line px-6 max-sm:h-16 max-sm:px-4">
          <Search aria-hidden className="size-[22px] shrink-0 text-ink-3 max-sm:size-5" />
          <input
            ref={input}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); set('') } }}
            aria-label={placeholder}
            placeholder={placeholder}
            spellCheck={false}
            autoComplete="off"
            className="h-full min-w-0 flex-1 bg-transparent text-[22px] tracking-[-0.015em] outline-none placeholder:text-[17px] placeholder:tracking-normal max-sm:text-[19px] max-sm:placeholder:text-[15px]"
          />
          {query && (
            <button type="button" aria-label="Clear" onClick={() => { set(''); input.current?.focus() }} className="press hit grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex h-11 items-center justify-between gap-3 border-b border-line bg-sunken/70 px-6 text-[13px] max-sm:px-4">
          {query.trim() ? (
            <p className="min-w-0 truncate text-ink-2">
              <RollingNumber value={String(results.length)} className="font-medium text-ink" /> found
              {results.length > 0 && <span className="text-ink-3"> · {!where.title ? 'all by what’s inside' : !where.elsewhere ? 'all by name' : `${where.title} by name, ${where.elsewhere} by what’s inside`}</span>}
            </p>
          ) : (
            <p className="text-ink-3">Type, and each result shows why it’s here.</p>
          )}
          <div className="flex shrink-0 gap-1 max-sm:hidden">
            {tries.map((t) => (
              <button key={t} type="button" onClick={() => { set(t); input.current?.focus() }} className={cn('press h-7 rounded-full px-2.5 text-[12.5px] transition-colors', query === t ? 'bg-surface text-ink shadow-1' : 'text-ink-2 hover:bg-hover hover:text-ink')}>
                {t}
              </button>
            ))}
          </div>
        </div>

        <ul id={`${id}-list`} role="listbox" aria-label="Results" className="relative h-[420px] overflow-y-auto overscroll-contain p-2 max-sm:h-[460px]">
          <AnimatePresence initial={false} mode="popLayout">
            {results.map((r) => (
              <motion.li
                key={r.doc.id}
                role="option"
                aria-selected={false}
                aria-label={`${r.doc.title}. Found ${r.said.join(', ')}`}
                layout={!still}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { ...move, opacity: enter } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                transition={move}
                className="flex cursor-pointer gap-3 rounded-xl px-3 py-2.5 hover:bg-hover"
              >
                <Lead doc={r.doc} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline gap-2">
                    <span className="min-w-0 truncate text-[14.5px] font-medium"><Inked text={r.doc.title} marks={r.title} /></span>
                    {r.initials && <span className="shrink-0 text-[12px] text-ink-3">initials</span>}
                    {r.doc.meta && <span className="ml-auto shrink-0 text-[12px] text-ink-3 max-sm:hidden">{r.doc.meta}</span>}
                  </p>
                  {(r.tags.length > 0 || r.by) && (
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-2">
                      {r.tags.map(({ tag, n }) => (
                        <span key={tag} className="flex h-[22px] items-center gap-0.5 rounded-md bg-sunken px-1.5 shadow-[inset_0_0_0_1px_var(--line)]">
                          <Hash aria-hidden className="size-3 text-ink-3" />
                          <Inked text={tag} marks={Array.from({ length: n }, (_, k) => k)} />
                        </span>
                      ))}
                      {r.by && r.doc.by && <span>by <Inked text={r.doc.by} marks={Array.from({ length: r.by.n }, (_, k) => r.by!.at + k)} /></span>}
                    </p>
                  )}
                  {r.body && (
                    <p className="mt-1 line-clamp-2 text-[13px] leading-[19px] text-ink-2">
                      <Inked text={r.body.text} marks={r.body.marks} />
                    </p>
                  )}
                  {r.comment && (
                    <p className="mt-1.5 flex gap-2 text-[13px] leading-[19px] text-ink-2">
                      <MessageSquare aria-hidden className="mt-[3px] size-3.5 shrink-0 text-ink-3" />
                      <span className="line-clamp-2 min-w-0">
                        <span className="font-medium text-ink"><Inked text={r.comment.by} marks={r.comment.byMarks} /></span>
                        <span className="text-ink-3"> said </span>
                        “<Inked text={r.comment.text} marks={r.comment.marks} />”
                      </span>
                    </p>
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
          {!results.length && (
            <li className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-1 text-center">
              <p className="text-ink-2">{query.trim() ? `Nothing mentions “${query.trim()}”` : 'Try a word, a name, or just initials'}</p>
              <p className="text-[13px] text-ink-3">{query.trim() ? 'Titles, text, tags, comments and people were all searched.' : 'It looks in titles, text, tags, comments and people.'}</p>
            </li>
          )}
        </ul>
        {region}
      </section>
    </Kit>
  )
}

function Lead({ doc }: { doc: Doc }) {
  if (doc.kind === 'person') return <Avatar name={doc.title} size={30} className="mt-px" />
  const Icon = icons[doc.kind]
  return (
    <span className="mt-px grid size-[30px] shrink-0 place-items-center rounded-lg bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]">
      <Icon aria-hidden className="size-[15px]" />
    </span>
  )
}

/**
 * Text with its matched letters drawn over in highlighter: a soft stroke with uneven ends,
 * a touch off level, that sweeps on from the left the first time it appears.
 */
function Inked({ text, marks }: { text: string; marks: number[] }) {
  const still = useStill()
  if (!marks.length) return <>{text}</>
  const hit = new Set(marks)
  const runs: { on: boolean; text: string; at: number }[] = []
  ;[...text].forEach((c, i) => {
    const last = runs.at(-1)
    if (last && last.on === hit.has(i)) last.text += c
    else runs.push({ on: hit.has(i), text: c, at: i })
  })
  let order = 0
  return (
    <>
      {runs.map((r) =>
        r.on ? (
          <mark key={r.at} className="relative bg-transparent text-ink">
            <motion.span
              aria-hidden
              className="absolute -inset-x-[0.12em] inset-y-[0.06em] -z-0 origin-left -rotate-[0.8deg] rounded-[3px_7px_4px_8px/6px_4px_7px_5px] bg-[oklch(0.9_0.075_185/0.85)] dark:bg-[oklch(0.5_0.08_190/0.55)]"
              initial={still ? false : { scaleX: 0, opacity: 0.4 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.32, ease, delay: 0.03 * order++ }}
            />
            <span className="relative">{r.text}</span>
          </mark>
        ) : (
          <span key={r.at}>{r.text}</span>
        ),
      )}
    </>
  )
}
