'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { MailBody, MailBrand, MailButton, MailFoot, MailFrame, type Accent, type OtherMail } from './mail-frame'

type Props = {
  product: string
  from: string
  to: string
  team: string
  inviter: string
  /** What the inviter wrote, in their words. Leave it out and the email still reads well. */
  note?: string
  /** People already in the team, the inviter first. */
  members: string[]
  /** When the invite stops working: "2 January". */
  until: string
  time: string
  address: string
  accent?: Accent
  mark?: React.ReactNode
  others: OtherMail[]
}

/** A small sail over a hull, in the brand color. */
const Sail = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden>
    <path d="M12.5 3.5 19 15h-6.5z" fill="var(--m)" />
    <path d="M11 6.5 6 15h5z" fill="var(--m)" opacity="0.55" />
    <path d="M4 17h16l-1.6 2.6a1 1 0 0 1-.85.4H6.45a1 1 0 0 1-.85-.4z" fill="var(--m)" />
  </svg>
)

const first = (name: string) => name.split(' ')[0]

/**
 * A team invite that reads like it came from the person, not the product. It leads with who asked and what they
 * wrote, shows the faces already there, and says which address the invite is for and when it stops working, so
 * someone who has two work accounts, or wasn't expecting it, knows what to do without guessing.
 */
export function MailInvite({ product, from, to, team, inviter, note, members, until, time, address, accent = { light: 'oklch(0.54 0.11 355)', dark: 'oklch(0.8 0.085 355)' }, mark = <Sail />, others }: Props) {
  const rest = members.filter((m) => m !== inviter)
  const named = rest.slice(0, 2).map(first)
  const more = rest.length - named.length
  const who = more > 0 ? `${named.join(', ')} and ${more} others are` : rest.length === 2 ? `${named.join(' and ')} are` : `${named[0]} is`
  return (
    <Kit>
      <MailFrame
        sender={{ name: `${first(inviter)} via ${product}`, address: from, mark }}
        subject={`${first(inviter)} invited you to ${team} on ${product}`}
        preview={note ? `“${note}” The invite works until ${until}.` : `${who} already there. The invite works until ${until}.`}
        to={to}
        time={time}
        accent={accent}
        others={others}
      >
        <MailBody>
          <MailBrand mark={mark} name={product} />

          <div className="mt-8 flex items-center gap-3">
            <Avatar name={inviter} size={44} />
            <div className="min-w-0">
              <p className="truncate text-[14px] leading-5 font-medium">{inviter}</p>
              <p className="truncate text-[13px] leading-5 text-ink-3">invited you to join</p>
            </div>
          </div>
          <h4 className="mt-4 text-[30px] leading-[36px] font-semibold tracking-[-0.03em] text-balance">{team}</h4>

          {note && (
            <blockquote className="relative mt-5 rounded-[14px] rounded-tl-[4px] bg-[var(--m-soft)] px-4 py-3.5 text-[15px] leading-6 text-pretty">
              {note}
            </blockquote>
          )}

          <div className="mt-6 flex flex-col items-start gap-2.5 @[440px]/mail:flex-row @[440px]/mail:items-center @[440px]/mail:gap-3">
            <span className="flex shrink-0 -space-x-1">
              {members.slice(0, 5).map((m) => <Avatar key={m} name={m} size={30} className="shadow-[0_0_0_2px_var(--surface)]" />)}
            </span>
            <p className="min-w-0 text-[13.5px] leading-5 text-ink-2 text-pretty">{who} already there.</p>
          </div>

          <div className="mt-8">
            <MailButton>Join {team}</MailButton>
          </div>

          <p className="mt-6 border-t border-line pt-5 text-[13px] leading-5 text-ink-3 text-pretty">
            This invite is for {to} and works until {until}. Not expecting it? You can ignore it. Nothing happens unless you join.
          </p>
        </MailBody>
        <MailFoot>
          <p>{product} sent this because {inviter} asked us to.</p>
          <p>{product} · {address}</p>
        </MailFoot>
      </MailFrame>
    </Kit>
  )
}
