'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useRef } from 'react'
import { EdgeHeader, type NavLink } from '../components/edge-header'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const links: NavLink[] = [
  { label: 'Planner', href: '#fw-planner', note: 'Your beds, week by week' },
  { label: 'Journal', href: '#fw-journal', note: 'What came up, and when' },
  { label: 'Seeds', href: '#fw-seeds', note: 'Sowing dates for 1,400 varieties' },
  { label: 'Pricing', href: '#fw-pricing', note: 'Free for one garden' },
]

const Mark = () => (
  <svg aria-hidden viewBox="0 0 28 28" className="size-7">
    <rect width="28" height="28" rx="9" className="fill-[oklch(0.9_0.06_150)] dark:fill-[oklch(0.42_0.07_155)]" />
    <path d="M14 21.5v-7.2" className="stroke-[oklch(0.38_0.08_155)] dark:stroke-[oklch(0.9_0.07_150)]" strokeWidth="1.7" strokeLinecap="round" fill="none" />
    <path d="M14 15.2c0-3.6 2.4-6 6.2-6.2-.1 3.7-2.5 6.2-6.2 6.2Z" className="fill-[oklch(0.38_0.08_155)] dark:fill-[oklch(0.9_0.07_150)]" />
    <path d="M14 17.4c0-2.7-1.9-4.6-4.8-4.7.1 2.8 1.9 4.7 4.8 4.7Z" className="fill-[oklch(0.5_0.09_150)] dark:fill-[oklch(0.78_0.08_150)]" />
  </svg>
)

const week = [
  { what: 'Sow broad beans outdoors', where: 'Bed 2, by the fence', when: 'Sat' },
  { what: 'Chit the seed potatoes', where: 'Shed windowsill', when: 'Sun' },
  { what: 'Order onion sets', where: 'Before they sell out', when: 'Mon' },
]

const sections = [
  { id: 'fw-planner', eyebrow: 'Planner', title: 'Every bed, every week.', line: 'Draw your plot once. Fernwood works out what goes where, when to sow it, and what follows it when it’s cleared.', facts: [['4 beds', 'drawn in two minutes'], ['Week 12', 'first outdoor sowing'], ['3 crops', 'follow the beans']] },
  { id: 'fw-journal', eyebrow: 'Journal', title: 'Remember what worked.', line: 'Jot a line as you go. Next spring it reminds you the carrots bolted in June and the late peas did better.', facts: [['212', 'notes since 2024'], ['June 9', 'carrots bolted'], ['+2 weeks', 'later peas, better crop']] },
  { id: 'fw-seeds', eyebrow: 'Seeds', title: 'Dates for where you live.', line: 'Tell us your town and the sowing dates shift to your last frost, not a seed packet written for somewhere else.', facts: [['Apr 14', 'your last frost'], ['1,400', 'varieties'], ['6 days', 'earlier than the packet']] },
  { id: 'fw-pricing', eyebrow: 'Pricing', title: 'Free for one garden.', line: 'Add an allotment, a school plot or a whole community garden for £4 a month. Cancel from settings any time.', facts: [['£0', 'one garden'], ['£4', 'a month for more'], ['30 days', 'to try it all']] },
]

export function Demo() {
  const frame = useRef<HTMLDivElement>(null)
  return (
    <Kit>
    <div className="w-full min-w-0 bg-bg px-6 py-12 max-sm:px-2.5 max-sm:py-6">
      <div ref={frame} className="relative mx-auto h-[min(720px,calc(100svh-48px))] w-full min-w-0 max-w-[1200px] overflow-y-auto rounded-[28px] bg-surface shadow-2 [scrollbar-width:none] max-sm:rounded-[34px]">
        {/* Morning light over the beds. It sits under the header, which is clear at the top. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[760px] bg-[radial-gradient(60%_55%_at_78%_8%,oklch(0.95_0.05_95/0.9),transparent_70%),radial-gradient(55%_60%_at_12%_30%,oklch(0.93_0.05_160/0.75),transparent_70%),linear-gradient(to_bottom,oklch(0.975_0.015_140),var(--surface))] dark:bg-[radial-gradient(60%_55%_at_78%_8%,oklch(0.32_0.05_95/0.55),transparent_70%),radial-gradient(55%_60%_at_12%_30%,oklch(0.3_0.05_160/0.6),transparent_70%),linear-gradient(to_bottom,oklch(0.21_0.012_150),var(--surface))]" />

        <EdgeHeader
          scroller={frame}
          brand={{ name: 'Fernwood', href: '#', mark: <Mark /> }}
          links={links}
          signIn={{ label: 'Sign in', href: '/login' }}
          primary={{ label: 'Start planning', href: '/signup' }}
          news={{ label: 'New', title: 'Frost dates for 2027 are in', href: '/changelog/frost-dates-2027' }}
        />

        <section className="relative px-6 pt-20 pb-24 text-center max-sm:px-5 max-sm:pt-12 max-sm:pb-16">
          <p className="text-[14px] font-medium text-[oklch(0.45_0.09_155)] dark:text-[oklch(0.82_0.09_150)]">For kitchen gardens and allotments</p>
          <h1 className="mx-auto mt-4 max-w-[13ch] text-[clamp(40px,7vw,72px)] leading-[1] font-semibold tracking-[-0.04em] text-balance">Know what to sow this week.</h1>
          <p className="mx-auto mt-5 max-w-[46ch] text-[17px] leading-7 text-pretty text-ink-2">Fernwood turns your plot and your local frost dates into a short list for the weekend.</p>

          <div className="mx-auto mt-12 max-w-[440px] rounded-[22px] bg-surface/80 p-2 text-left shadow-3 backdrop-blur max-sm:mt-10">
            <div className="flex items-baseline justify-between px-3 pt-2.5 pb-2">
              <span className="text-[15px] font-semibold">This weekend</span>
              <span className="text-[13px] text-ink-3">Last frost in 16 days</span>
            </div>
            <ul>
              {week.map((t, i) => (
                <li key={t.what} className="flex items-center gap-3 rounded-[14px] px-3 py-2.5 odd:bg-sunken">
                  <span aria-hidden className={i === 0 ? 'size-4 shrink-0 rounded-full bg-ok shadow-[inset_0_0_0_3px_var(--ok-soft)]' : 'size-4 shrink-0 rounded-full shadow-[inset_0_0_0_1.5px_var(--line-2)]'} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{t.what}</span>
                    <span className="block truncate text-[13px] text-ink-3">{t.where}</span>
                  </span>
                  <span className="text-[13px] font-medium text-ink-2">{t.when}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {sections.map((s, i) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className={i % 2 ? 'bg-surface px-6 py-24 outline-none max-sm:px-5 max-sm:py-16' : 'bg-sunken px-6 py-24 outline-none max-sm:px-5 max-sm:py-16'}>
            <div className="mx-auto max-w-[880px]">
              <p className="text-[14px] font-medium text-ink-3">{s.eyebrow}</p>
              <h2 id={`${s.id}-h`} className="mt-2 text-[clamp(30px,4.4vw,44px)] leading-[1.05] font-semibold tracking-[-0.03em] text-balance">{s.title}</h2>
              <p className="mt-4 max-w-[52ch] text-[16px] leading-7 text-pretty text-ink-2">{s.line}</p>
              <dl className="mt-10 grid grid-cols-3 gap-3 max-sm:grid-cols-1">
                {s.facts.map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-surface p-5 shadow-1 dark:bg-raised">
                    <dt className="nums text-[26px] leading-8 font-semibold tracking-[-0.02em]">{k}</dt>
                    <dd className="mt-1 text-[14px] text-ink-2">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        ))}
        <footer className="px-6 py-10 text-center text-[13px] text-ink-3">Fernwood · Made in a shed in Shropshire</footer>
      </div>
    </div>
    </Kit>
  )
}
