'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { useId, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { move } from './lib/motion'
import { useStill } from './lib/still'

export type Choice = {
  name: string
  /** A short name for tight spaces. */
  short?: string
  /** How to say it wins, finishing "For working offline, ...": "plain text files will suit you better". */
  wins: string
}
export type Row = {
  id: string
  /** The question, as a person would ask it. */
  label: string
  /** As a chip: "Working offline". */
  chip: string
  /** One cell per choice, in the same order: a short, specific answer and how well it does, 0 to 2. */
  cells: { text: string; fit: 0 | 1 | 2 }[]
}
type Props = { title: string; line: string; choices: Choice[]; rows: Row[]; start?: string[] }

const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

/**
 * A comparison that's on your side. Pick what matters and the rows you picked rise to the top, a soft light moves
 * to whichever choice fits those best, and one plain sentence says so, even when that isn't us. Rival names stay
 * out; the categories are specific enough to check, and the rows where we lose stay in.
 */
export function ProofCompare({ title, line, choices, rows, start = [] }: Props) {
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  const [picked, setPicked] = useState<string[]>(start)

  const chosen = rows.filter((r) => picked.includes(r.id))
  const score = choices.map((_, c) => chosen.reduce((n, r) => n + r.cells[c].fit, 0))
  const top = Math.max(...score)
  const best = chosen.length ? score.flatMap((s, c) => (s === top ? [c] : [])) : []
  const one = best.length === 1 ? best[0] : -1
  const wants = list(chosen.map((r) => r.chip.toLowerCase()))
  const verdict = !chosen.length
    ? 'Pick what matters to you and this will say which one fits.'
    : one >= 0
      ? `For ${wants}, ${choices[one].wins}.`
      : `For ${wants}, ${list(best.map((c) => choices[c].name.toLowerCase()))} are about even. Try adding one more thing you care about.`
  const order = [...chosen, ...rows.filter((r) => !picked.includes(r.id))]

  const toggle = (r: Row) => {
    const next = picked.includes(r.id) ? picked.filter((x) => x !== r.id) : [...picked, r.id]
    setPicked(next)
    const ch = rows.filter((x) => next.includes(x.id))
    const sc = choices.map((_, c) => ch.reduce((n, x) => n + x.cells[c].fit, 0))
    const t = Math.max(...sc), b = sc.flatMap((s, c) => (s === t ? [c] : []))
    say(!ch.length ? 'Nothing picked.' : b.length === 1 ? `For ${list(ch.map((x) => x.chip.toLowerCase()))}, ${choices[b[0]].wins}.` : 'It is about even.')
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="relative isolate overflow-x-clip bg-bg text-ink [--fit:oklch(0.62_0.09_190)] [--fit-soft:oklch(0.955_0.03_190)] dark:[--fit:oklch(0.78_0.09_188)] dark:[--fit-soft:oklch(0.3_0.04_195)]">
        <div className="mx-auto max-w-[1180px] px-8 py-24 max-sm:px-5 max-sm:py-16">
          <div className="mx-auto max-w-[720px] text-center">
            <h2 id={`${id}-h`} className="text-[clamp(32px,4.4vw,54px)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance">{title}</h2>
            <p className="mx-auto mt-4 max-w-[44ch] text-[16.5px] leading-[26px] text-balance text-ink-2 max-sm:text-[15.5px] max-sm:leading-6">{line}</p>
          </div>

          <div role="group" aria-label="What matters to you" className="mx-auto mt-9 flex max-w-[820px] flex-wrap justify-center gap-2 max-sm:mt-7">
            {rows.map((r) => {
              const on = picked.includes(r.id)
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(r)}
                  className={cn(
                    'press flex h-10 items-center gap-2 rounded-full pr-4 pl-3 text-[14px] font-medium whitespace-nowrap shadow-1 transition-[background-color,color] duration-200 max-sm:h-9 max-sm:text-[13.5px]',
                    on ? 'bg-ink text-surface' : 'bg-surface text-ink-2 hover:text-ink',
                  )}
                >
                  <span aria-hidden className={cn('grid size-[18px] place-items-center rounded-full transition-[background-color,box-shadow] duration-200', on ? 'bg-surface/20' : 'shadow-[inset_0_0_0_1.5px_var(--line-2)]')}>
                    <Check className={cn('size-3 transition-[opacity,transform] duration-200', on ? 'scale-100 opacity-100' : 'scale-50 opacity-0')} strokeWidth={3} />
                  </span>
                  {r.chip}
                </button>
              )
            })}
          </div>

          <p className="mx-auto mt-7 flex min-h-[52px] max-w-[60ch] items-start justify-center text-center text-[17px] leading-[26px] font-medium text-balance max-sm:min-h-[78px] max-sm:text-[16px] max-sm:leading-6" aria-hidden>
            <Swap id={verdict} align="center">{verdict}</Swap>
          </p>
          {region}

          <div className="relative mt-6 rounded-[28px] bg-surface p-2 shadow-1 max-sm:mt-5 max-sm:rounded-[22px] max-sm:p-1.5">
            <div className="relative [--lab:236px] max-md:[--lab:0px]">
              {/* The light: a raised panel that settles behind whichever choice fits best. */}
              <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 left-[var(--lab)]">
                <motion.div
                  className="absolute inset-y-0 left-0 w-1/3 rounded-[22px] bg-[var(--fit-soft)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--fit)_22%,transparent)] max-sm:rounded-[18px]"
                  initial={false}
                  animate={{ x: `${Math.max(0, one) * 100}%`, opacity: one >= 0 ? 1 : 0 }}
                  transition={still ? { duration: 0 } : { x: { type: 'spring', visualDuration: 0.45, bounce: 0.1 }, opacity: { duration: 0.25 } }}
                />
              </div>

              <table className="relative w-full table-fixed border-separate border-spacing-0 text-left">
                <caption className="sr-only">{title}. {verdict}</caption>
                <colgroup>
                  <col className="w-[var(--lab)] max-md:hidden" />
                  {choices.map((c) => <col key={c.name} />)}
                </colgroup>
                <thead>
                  <tr>
                    <td className="max-md:hidden" />
                    {choices.map((c, i) => (
                      <th key={c.name} scope="col" className="px-5 pt-5 pb-4 align-bottom max-md:px-3 max-sm:px-2.5 max-sm:pt-4 max-sm:pb-3">
                        <span className="relative block h-5">
                          <motion.span
                            className="absolute inset-0 flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--fit)] max-sm:text-[11.5px]"
                            initial={false}
                            animate={{ opacity: one === i ? 1 : 0, y: one === i ? 0 : 3 }}
                            transition={still ? { duration: 0 } : { duration: 0.25, delay: one === i ? 0.15 : 0 }}
                          >
                            Best fit for you
                          </motion.span>
                        </span>
                        <span className="mt-1 block text-[17px] leading-6 font-semibold tracking-[-0.01em] text-pretty max-sm:text-[14px] max-sm:leading-5">
                          <span className="max-sm:hidden">{c.name}</span>
                          <span className="sm:hidden">{c.short ?? c.name}</span>
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                {order.map((r) => {
                  const on = picked.includes(r.id)
                  return (
                    <motion.tbody key={r.id} layout={still ? false : 'position'} transition={move} className="relative">
                      <tr className="md:hidden">
                        <th scope="colgroup" colSpan={choices.length} className={cn('border-t border-line px-3 pt-3.5 pb-1 text-[13px] font-medium max-sm:px-2.5', on ? 'text-ink' : 'text-ink-2')}>
                          <Label r={r} on={on} />
                        </th>
                      </tr>
                      <tr>
                        <th scope="row" className={cn('border-t border-line py-4 pr-4 pl-5 align-top text-[14.5px] leading-5 font-medium max-md:hidden', on ? 'text-ink' : 'text-ink-2')}>
                          <Label r={r} on={on} />
                        </th>
                        {r.cells.map((cell, c) => (
                          <td key={c} className="border-t border-line px-5 py-4 align-top max-md:border-t-0 max-md:px-3 max-md:pt-1 max-md:pb-3.5 max-sm:px-2.5">
                            <span className="flex items-start gap-2.5 max-sm:flex-col max-sm:gap-1.5">
                              <Mark fit={cell.fit} />
                              <span className={cn('text-[14px] leading-5 text-pretty transition-colors duration-200 max-sm:text-[12.5px] max-sm:leading-[17px]', cell.fit === 0 ? 'text-ink-3' : 'text-ink')}>{cell.text}</span>
                            </span>
                          </td>
                        ))}
                      </tr>
                    </motion.tbody>
                  )
                })}
              </table>
            </div>
          </div>
        </div>
      </section>
    </Kit>
  )
}

function Label({ r, on }: { r: Row; on: boolean }) {
  return (
    <span className="flex items-start gap-2">
      <span aria-hidden className={cn('mt-[7px] size-1.5 shrink-0 rounded-full transition-colors duration-200 max-md:mt-[6px]', on ? 'bg-[var(--fit)]' : 'bg-transparent')} />
      <span className="text-pretty">{r.label}</span>
    </span>
  )
}

/* How well it does: a full bead, half a bead, or an empty ring. Words carry the detail; this is for scanning. */
function Mark({ fit }: { fit: 0 | 1 | 2 }) {
  return (
    <span className="mt-[3px] grid size-3.5 shrink-0 place-items-center max-sm:mt-0" role="img" aria-label={fit === 2 ? 'Does this well' : fit === 1 ? 'Partly' : 'Not really'}>
      <span
        className={cn(
          'size-3.5 rounded-full',
          fit === 2 && 'bg-[var(--fit)] shadow-[inset_0_-1px_2px_oklch(0_0_0/0.18)]',
          fit === 1 && 'bg-[linear-gradient(90deg,var(--fit)_50%,transparent_50%)] shadow-[inset_0_0_0_1.5px_var(--fit)]',
          fit === 0 && 'shadow-[inset_0_0_0_1.5px_var(--line-2)]',
        )}
      />
    </span>
  )
}
