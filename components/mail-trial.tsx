'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Minus } from 'lucide-react'
import { Kit } from './ui/kit'
import { MailBody, MailBrand, MailButton, MailFoot, MailFrame, type Accent, type OtherMail } from './mail-frame'

type Props = {
  product: string
  from: string
  to: string
  /** The day it ends, in words: "Friday, 2 January". */
  endsOn: string
  /** Short form for the subject: "Friday". */
  endsDay: string
  trialDays: number
  daysLeft: number
  /** What stays if they do nothing. Be specific: their own numbers. */
  keep: string[]
  /** What stops working if they do nothing. */
  lose: string[]
  /** The price, said once, plainly. */
  price: string
  time: string
  address: string
  accent?: Accent
  mark?: React.ReactNode
  others: OtherMail[]
}

/** An aperture, in the brand color. */
const Aperture = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
    <circle cx="12" cy="12" r="8.5" fill="var(--m)" />
    <circle cx="12" cy="12" r="3.6" fill="oklch(1 0 0 / 0.85)" />
  </svg>
)

/**
 * A trial-ending email that answers the question people actually have, "what happens if I do nothing?", before it
 * asks for anything. It says nothing is charged without a choice, lists what they keep and what stops, using their
 * own numbers, and names the price once. No countdown in red, no "last chance". Honest emails like this one get
 * fewer refunds and fewer angry replies, and people come back to them when they're ready.
 */
export function MailTrial({ product, from, to, endsOn, endsDay, trialDays, daysLeft, keep, lose, price, time, address, accent = { light: 'oklch(0.52 0.095 62)', dark: 'oklch(0.82 0.1 72)' }, mark = <Aperture />, others }: Props) {
  const used = trialDays - daysLeft
  return (
    <Kit>
      <MailFrame
        sender={{ name: product, address: from, mark }}
        subject={`Your ${product} trial ends on ${endsDay}`}
        preview="Nothing is charged unless you choose a plan. If you do nothing, your photos stay on the free plan."
        to={to}
        time={time}
        accent={accent}
        others={others}
      >
        <MailBody>
          <MailBrand mark={mark} name={product} />
          <h4 className="mt-8 text-[22px] leading-7 font-semibold tracking-[-0.022em] text-balance @[480px]/mail:text-[24px] @[480px]/mail:leading-[30px]">Your trial ends in {daysLeft}{'\u00a0'}days</h4>
          <p className="mt-2.5 text-[15px] leading-6 text-ink-2 text-pretty">That's {endsOn}. Nothing is charged unless you choose a plan.</p>

          {/* The whole trial as days: the ones used are filled, the ones left are open. */}
          <div className="mt-6" role="img" aria-label={`Day ${used} of ${trialDays}`}>
            <div className="flex gap-1">
              {Array.from({ length: trialDays }, (_, i) => (
                <span key={i} className={i < used ? 'h-2 flex-1 rounded-full bg-[var(--m)] opacity-35' : 'h-2 flex-1 rounded-full shadow-[inset_0_0_0_1.5px_var(--m)]'} />
              ))}
            </div>
            <p className="nums mt-2 flex justify-between text-[12px] text-ink-3"><span>Day {used} of {trialDays}</span><span>{daysLeft} left</span></p>
          </div>

          <div className="mt-7 rounded-[14px] bg-sunken p-4 shadow-[inset_0_0_0_1px_var(--line)] @[480px]/mail:p-5">
            <p className="text-[14px] leading-5 font-semibold">If you do nothing</p>
            <div className="mt-3 grid gap-4 @[440px]/mail:grid-cols-2 @[440px]/mail:gap-5">
              <List label="You keep" items={keep} icon={<Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2.4} />} />
              <List label="Stops working" items={lose} muted icon={<Minus aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={2.4} />} />
            </div>
          </div>

          <div className="mt-7">
            <MailButton>Choose a plan</MailButton>
            <p className="mt-3 text-[13px] leading-5 text-ink-3 text-pretty">{price} Cancel any time in Settings.</p>
          </div>
        </MailBody>
        <MailFoot>
          <p>This is the only reminder we'll send about your trial.</p>
          <p>{product} · {address}</p>
        </MailFoot>
      </MailFrame>
    </Kit>
  )
}

function List({ label, items, icon, muted }: { label: string; items: string[]; icon: React.ReactNode; muted?: boolean }) {
  return (
    <div>
      <p className="text-[12px] leading-4 text-ink-3">{label}</p>
      <ul aria-label={label} className={muted ? 'mt-2 space-y-1.5 text-[14px] leading-5 text-ink-2' : 'mt-2 space-y-1.5 text-[14px] leading-5'}>
        {items.map((x) => <li key={x} className="flex gap-2">{icon}<span className="text-pretty">{x}</span></li>)}
      </ul>
    </div>
  )
}
