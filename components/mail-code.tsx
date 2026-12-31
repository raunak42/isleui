'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Kit } from './ui/kit'
import { MailBody, MailBrand, MailFoot, MailFrame, type Accent, type OtherMail } from './mail-frame'

type Props = {
  product: string
  from: string
  to: string
  code: string
  /** How long the code works. */
  minutes: number
  /** Where the request came from, in words a person would use. */
  asked: { from: string; near: string; at: string }
  /** Postal address for the footer. */
  address: string
  accent?: Accent
  mark?: React.ReactNode
  others: OtherMail[]
}

/** A wing, drawn in the brand color. */
const Wing = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
    <path d="M2.5 13.5c3.2-.4 5.6-4.6 9.5-4.6s6.3 4.2 9.5 4.6" fill="none" stroke="var(--m)" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
)

/**
 * A sign-in code email you can use without opening. The code leads the subject line, so the phone's banner and the
 * inbox row already show it; the usual "Your verification code" subject makes you open the mail to get six digits.
 * Inside, the code is the biggest thing on the page, split into threes so it's easy to hold in your head, and it
 * says where the request came from, so a code you didn't ask for is obvious and calm rather than alarming.
 */
export function MailCode({ product, from, to, code, minutes, asked, address, accent = { light: 'oklch(0.56 0.09 200)', dark: 'oklch(0.78 0.09 195)' }, mark = <Wing />, others }: Props) {
  const spaced = code.replace(/\s/g, '').replace(/(\d{3})(?=\d)/g, '$1 ')
  return (
    <Kit>
      <MailFrame
        sender={{ name: product, address: from, mark }}
        subject={`${spaced} is your ${product} code`}
        preview={`It works for ${minutes} minutes. Asked for from ${asked.from} near ${asked.near}.`}
        to={to}
        time={asked.at}
        accent={accent}
        others={others}
        banner
      >
        <MailBody>
          <MailBrand mark={mark} name={product} />
          <h4 className="mt-8 text-[22px] leading-7 font-semibold tracking-[-0.02em]">Your sign-in code</h4>
          <p className="mt-2 text-[15px] leading-6 text-ink-2 text-pretty">Type it into the {product} tab you have open. It works for {minutes} minutes, once.</p>

          <div className="mt-6 rounded-[14px] bg-[var(--m-soft)] py-6 text-center">
            <p className="nums text-[clamp(34px,11.5cqw,46px)] leading-none font-semibold tracking-[0.06em] text-ink select-all" aria-label={code.split('').join(' ')}>
              {spaced}
            </p>
          </div>

          <div className="mt-8 border-t border-line pt-5 text-[13.5px] leading-[21px] text-ink-2 text-pretty">
            <p>Asked for from {asked.from} near {asked.near} at {asked.at}.</p>
            <p className="mt-1">Not you? You can ignore this. Nobody gets in without the code.</p>
          </div>
        </MailBody>
        <MailFoot>
          <p>Sent to {to} because someone asked to sign in to {product} with it.</p>
          <p>{product} · {address}</p>
        </MailFoot>
      </MailFrame>
    </Kit>
  )
}
