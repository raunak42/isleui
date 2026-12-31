'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ArrowDown, ArrowRight } from 'lucide-react'
import { Kit } from './ui/kit'
import { MailBody, MailBrand, MailButton, MailFoot, MailFrame, type Accent, type OtherMail } from './mail-frame'

type Props = {
  product: string
  /** Their first name. */
  name: string
  from: string
  to: string
  /** Where replies land. They become notes, so it should be an address the app reads. */
  notesAddress: string
  /** Where a person reads mail, for anything that isn't a note. */
  humanAddress: string
  /** A believable first reply, and the note it turns into. */
  example: { reply: string; title: string }
  time: string
  address: string
  accent?: Accent
  mark?: React.ReactNode
  others: OtherMail[]
}

/** A pebble in a stream, in the brand color. */
const Pebble = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
    <path d="M4 15.5c0-4.6 3.9-8.5 8.6-8.5 4.1 0 7.4 2.6 7.4 6.1 0 3.6-3.6 5.9-8.3 5.9C7 19 4 17.8 4 15.5Z" fill="var(--m)" />
    <path d="M7.4 13.2c.9-1.9 2.9-3.2 5.2-3.2" fill="none" stroke="oklch(1 0 0 / 0.55)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

/**
 * A welcome email where the first win happens inside the email. Replying with anything makes their first note, so
 * the hardest step (opening a new app and facing a blank page) is replaced by the thing they already know how to do.
 * It shows the reply turning into a note, so nobody has to imagine it, and says plainly where a real person reads
 * mail, because the reply address is a machine.
 */
export function MailWelcome({ product, name, from, to, notesAddress, humanAddress, example, time, address, accent = { light: 'oklch(0.55 0.1 158)', dark: 'oklch(0.78 0.11 158)' }, mark = <Pebble />, others }: Props) {
  return (
    <Kit>
      <MailFrame
        sender={{ name: product, address: from, mark }}
        subject={`Welcome to ${product}, ${name}`}
        preview="Reply to this email with anything, and it becomes your first note."
        to={to}
        time={time}
        accent={accent}
        others={others}
      >
        <MailBody>
          <MailBrand mark={mark} name={product} />
          <h4 className="mt-8 text-[22px] leading-7 font-semibold tracking-[-0.022em] text-balance @[480px]/mail:text-[24px] @[480px]/mail:leading-[30px]">Your first note can be a reply to this email</h4>
          <p className="mt-3 text-[15px] leading-6 text-ink-2 text-pretty">Write anything (a to-do, an idea, half a recipe) and send it. It will be waiting in {product} the next time you open it.</p>

          {/* The reply and the note it becomes, side by side on a wide screen, stacked on a phone. */}
          <div className="@container mt-7">
            <div className="flex flex-col items-stretch gap-2 @[400px]:flex-row @[400px]:items-center">
              <div className="min-w-0 flex-1 rounded-[14px] bg-sunken p-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
                <p className="text-[11.5px] leading-4 text-ink-3">Your reply</p>
                <p className="mt-1.5 text-[13.5px] leading-5 text-ink-2">{example.reply}</p>
              </div>
              <span aria-hidden className="grid place-items-center text-ink-3">
                <ArrowRight className="hidden size-4 @[400px]:block" strokeWidth={2} />
                <ArrowDown className="size-4 @[400px]:hidden" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1 rounded-[14px] bg-[var(--m-soft)] p-3.5">
                <p className="flex items-center gap-1.5 text-[11.5px] leading-4 text-ink-3"><span className="size-1.5 rounded-full bg-[var(--m)]" />In {product}</p>
                <p className="mt-1.5 text-[14px] leading-5 font-semibold">{example.title}</p>
                <p className="mt-0.5 line-clamp-1 text-[13px] leading-5 text-ink-2">{example.reply.slice(example.title.length).replace(/^[.,]\s*/, '')}</p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-3">
            <MailButton href={`mailto:${notesAddress}?subject=My first note`}>Reply with a note</MailButton>
            <a href="#" onClick={(e) => e.preventDefault()} className="text-[14px] font-medium text-ink-2 underline decoration-line-2 underline-offset-4 transition-colors hover:text-ink hover:decoration-ink-3">or open {product}</a>
          </div>
        </MailBody>
        <MailFoot>
          <p>Replies to this address become notes. To reach a person, write to {humanAddress}.</p>
          <p>{product} · {address}</p>
        </MailFoot>
      </MailFrame>
    </Kit>
  )
}
