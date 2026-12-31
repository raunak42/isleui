'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Info, Lightbulb, TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, fold } from './lib/motion'
import { useStill } from './lib/still'

export type CalloutKind = 'note' | 'tip' | 'warning'

/*
  Folded callouts are kept by id for next time, and shared by every callout on the page. Each id also carries
  a fingerprint of the text, so if the docs change what a callout says, it opens again by itself.
*/
const KEY = 'isle:callouts'
const heard = new Set<() => void>()
let cache: string | null = null
const read = () => { if (cache != null) return cache; try { return (cache = localStorage.getItem(KEY) ?? '{}') } catch { return (cache = '{}') } }
const write = (next: Record<string, string>) => {
  cache = JSON.stringify(next)
  try { localStorage.setItem(KEY, cache) } catch { /* private mode: it still works for this page */ }
  heard.forEach((t) => t())
}
const listen = (tell: () => void) => {
  heard.add(tell)
  const other = (e: StorageEvent) => { if (e.key === KEY) { cache = null; tell() } }
  addEventListener('storage', other)
  return () => { heard.delete(tell); removeEventListener('storage', other) }
}
const useFolded = () => JSON.parse(useSyncExternalStore(listen, read, () => '{}')) as Record<string, string>
const print = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) }

const LOOK = {
  note: { label: 'Note', Icon: Info, box: 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]', chip: 'bg-info-soft text-info', word: 'text-info' },
  tip: { label: 'Tip', Icon: Lightbulb, box: 'bg-ok-soft/70 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ok)_14%,transparent)]', chip: 'bg-surface text-ok shadow-[0_1px_2px_oklch(0_0_0/0.06)]', word: 'text-ok' },
  warning: { label: 'Warning', Icon: TriangleAlert, box: 'bg-warn-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--warn)_22%,transparent)]', chip: 'bg-surface text-warn shadow-[0_1px_2px_oklch(0_0_0/0.06)]', word: 'text-warn' },
} as const

type Props = {
  kind: CalloutKind
  /** Give one to let readers fold it away once read. Warnings never fold: they matter every time. */
  id?: string
  title: string
  children: ReactNode
  /** The words the fingerprint is taken from. Defaults to the title. Change them and the callout opens again. */
  text?: string
}

/**
 * Notes, tips and warnings that are told apart by shape, word and color together, so they still read right in
 * grayscale or to a screen reader. The part others leave out: once you've read a note or a tip you can fold it to a
 * single line, and it stays folded next visit, so the page gets shorter the better you know it. Warnings stay
 * open, and anything folded opens itself again if the docs change what it says.
 */
export function Callout({ kind, id, title, children, text }: Props) {
  const look = LOOK[kind]
  const folded = useFolded()
  const uid = useId()
  const [say, region] = useAnnouncer()
  const canFold = !!id && kind !== 'warning'
  const mark = print(text ?? title)
  const shut = canFold && folded[id!] === mark
  const still = useStill()
  /* The title only truncates once the fold has landed; doing it first would jump the box a line shorter. */
  const [flat, setFlat] = useState(shut)

  const set = (close: boolean) => {
    const next = { ...folded }
    if (close) next[id!] = mark
    else delete next[id!]
    write(next)
    say(close ? `${look.label} folded. It stays folded next time.` : `${look.label} opened`)
  }

  return (
    <Kit>
      <aside aria-labelledby={`${uid}-t`} className="relative">
        {/* One box that folds into its own first line, so nothing blinks out and back in. */}
        <motion.div
          initial={false}
          animate={{ height: shut ? 36 : 'auto' }}
          transition={still ? { duration: 0 } : fold}
          onAnimationComplete={() => setFlat(shut)}
          className={cn('group/box relative overflow-clip rounded-2xl transition-[background-color,box-shadow] duration-300', shut ? 'shadow-[inset_0_0_0_1px_transparent] hover:bg-hover' : look.box)}
        >
          <div className={cn('flex gap-3.5 transition-[padding] duration-300 ease-[var(--ease-out)]', shut ? 'px-1 py-1' : 'px-4 py-4 sm:px-5')}>
            <span className={cn('grid size-7 shrink-0 place-items-center rounded-full transition-[background-color,box-shadow] duration-300', look.chip, shut && 'bg-transparent shadow-none')}>
              <look.Icon aria-hidden className="size-4" strokeWidth={2.1} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex min-h-7 items-start gap-3">
                <p id={`${uid}-t`} className={cn('min-w-0 flex-1 py-0.5 text-[14.5px] leading-6 transition-colors duration-300', flat && shut ? 'truncate' : '', shut ? 'text-ink-3 group-hover/box:text-ink-2' : 'text-ink')}>
                  <span className={cn('mr-2 font-medium', look.word)}>{look.label}</span>
                  <span className={cn('transition-[font-weight]', !shut && 'font-medium')}>{title}</span>
                </p>
                {canFold && (
                  <span className={cn('shrink-0 rounded-lg px-2 py-1 text-[12.5px] text-ink-3 transition-colors', shut ? 'group-hover/box:text-ink' : '')}>
                    {shut ? <span aria-hidden>Show</span> : (
                      <button type="button" onClick={() => set(true)} className="press hit -my-1 -mr-1.5 rounded-lg px-2 py-1 transition-colors hover:bg-hover hover:text-ink">
                        Got it<span className="sr-only">, fold this {look.label.toLowerCase()}</span>
                      </button>
                    )}
                  </span>
                )}
              </div>
              <motion.div
                initial={false}
                animate={{ opacity: shut ? 0 : 1 }}
                transition={shut ? exit : { ...enter, delay: 0.08 }}
                aria-hidden={shut || undefined}
                className="mt-1 text-[14px] leading-[22px] text-pretty text-ink-2 [&_code]:rounded-[5px] [&_code]:bg-surface/70 [&_code]:px-[5px] [&_code]:py-px [&_code]:font-mono [&_code]:text-[12.5px] [&_code]:text-ink"
              >
                {children}
              </motion.div>
            </div>
          </div>
          {shut && (
            <button type="button" onClick={() => set(false)} aria-expanded={false} className="absolute inset-0 rounded-2xl outline-offset-0">
              <span className="sr-only">Show {look.label.toLowerCase()}: {title}</span>
            </button>
          )}
        </motion.div>
        {region}
      </aside>
    </Kit>
  )
}

/** Unfolds everything on the page, for a "show all notes" link. */
export const openAllCallouts = () => write({})
export const useFoldedCount = () => Object.keys(useFolded()).length
