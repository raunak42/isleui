'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Kit } from './ui/kit'
import { MailBody, MailBrand, MailButton, MailFoot, MailFrame, type Accent, type OtherMail } from './mail-frame'

type Day = { day: string; words: number }
type Props = {
  product: string
  from: string
  to: string
  /** "15 to 21 December" or similar. */
  week: string
  /** Seven days, Monday first. */
  days: Day[]
  /** Their own usual week, so the number means something. */
  usual: number
  /** The draft they touched last, and its last sentence. */
  draft: { title: string; lastLine: string; when: string }
  time: string
  address: string
  accent?: Accent
  mark?: React.ReactNode
  others: OtherMail[]
}

/** A folded page, in the brand color. */
const Leaf = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
    <path d="M6 4.5h8.5L19 9v10.5H6z" fill="var(--m)" />
    <path d="M14.5 4.5V9H19" fill="oklch(1 0 0 / 0.45)" />
  </svg>
)

const fmt = (n: number) => n.toLocaleString('en-US')

/**
 * A weekly summary that measures someone against their own usual week, not against a goal they never set, and ends
 * with the last sentence they wrote. Most summaries end on a bigger number to chase; this one ends on the exact line
 * to pick up from, which is the thing that actually gets people writing again on a Monday.
 */
export function MailWeekly({ product, from, to, week, days, usual, draft, time, address, accent = { light: 'oklch(0.5 0.11 258)', dark: 'oklch(0.78 0.09 255)' }, mark = <Leaf />, others }: Props) {
  const total = days.reduce((n, d) => n + d.words, 0)
  const wrote = days.filter((d) => d.words > 0).length
  const top = Math.max(...days.map((d) => d.words), 1)
  const best = days.reduce((a, d) => (d.words > a.words ? d : a), days[0])
  const diff = total - usual
  const vs = diff === 0 ? 'the same as your usual week' : `${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'} than your usual week`
  return (
    <Kit>
      <MailFrame
        sender={{ name: product, address: from, mark }}
        subject={`Your week in ${product}: ${fmt(total)} words`}
        preview={`You wrote on ${wrote} of 7 days, ${vs}. “${draft.title}” is where you left off.`}
        to={to}
        time={time}
        accent={accent}
        others={others}
      >
        <MailBody>
          <div className="flex items-center justify-between gap-3">
            <MailBrand mark={mark} name={product} />
            <p className="text-[12.5px] text-ink-3">{week}</p>
          </div>

          <p className="nums mt-9 text-[48px] leading-none font-semibold tracking-[-0.035em]">{fmt(total)}</p>
          <p className="mt-2.5 text-[15px] leading-6 text-ink-2 text-pretty">
            words on {wrote} of 7 days, <span className="text-ink">{vs}</span>.
          </p>

          {/* Seven bars. A day off is a small dot rather than nothing, so the gap reads as a rest, not a missing bar. */}
          <figure className="mt-7" aria-label={days.map((d) => `${d.day} ${d.words ? `${fmt(d.words)} words` : 'no writing'}`).join(', ')}>
            <div className="flex h-[88px] items-end gap-2">
              {days.map((d) => (
                <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end">
                  {d.words > 0
                    ? (
                      <span className="relative w-full max-w-8 rounded-[6px] bg-[var(--m)]" style={{ height: `${Math.max(10, (d.words / top) * 74)}%`, opacity: d === best ? 1 : 0.4 }}>
                        {d === best && <span className="nums absolute inset-x-[-12px] bottom-full mb-1.5 text-center text-[11.5px] leading-none font-medium text-ink-2">{fmt(d.words)}</span>}
                      </span>
                    )
                    : <span className="size-1.5 rounded-full bg-line-2" />}
                </div>
              ))}
            </div>
            <div aria-hidden className="mt-2 flex gap-2 border-t border-line pt-2">
              {days.map((d) => <span key={d.day} className="flex-1 text-center text-[11.5px] text-ink-3">{d.day.slice(0, 1)}</span>)}
            </div>
          </figure>

          <div className="mt-8 rounded-[14px] bg-[var(--m-soft)] p-4 sm:p-5">
            <p className="text-[12px] leading-4 text-ink-3">Where you left off · {draft.when}</p>
            <p className="mt-1.5 text-[15px] leading-6 font-semibold">{draft.title}</p>
            <p className="mt-1 text-[14px] leading-[22px] text-ink-2 text-pretty">“…{draft.lastLine}”</p>
          </div>

          <div className="mt-6">
            <MailButton>Pick up from there</MailButton>
          </div>
        </MailBody>
        <MailFoot>
          <p>You get this on Sunday evenings. <a href="#" onClick={(e) => e.preventDefault()} className="underline decoration-line-2 underline-offset-2 hover:text-ink-2">Change the day or stop it</a>.</p>
          <p>{product} · {address}</p>
        </MailFoot>
      </MailFrame>
    </Kit>
  )
}
