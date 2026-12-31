'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { EdgeAnnounce } from '../components/edge-announce'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const next = () => {
  const d = new Date()
  d.setUTCHours(15, 0, 0, 0)
  d.setUTCDate(d.getUTCDate() + ((4 - d.getUTCDay() + 7) % 7 || 7))
  return d
}

const starts = next()

const ends = new Date(starts.getTime() + 45 * 60_000)

const Mark = () => (
  <svg aria-hidden viewBox="0 0 28 28" className="size-7">
    <rect width="28" height="28" rx="9" className="fill-ink" />
    <path d="M7.5 16.2c2.2 1.6 4.3 1.6 6.5 0s4.3-1.6 6.5 0M7.5 11.8c2.2 1.6 4.3 1.6 6.5 0s4.3-1.6 6.5 0" className="stroke-surface" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </svg>
)

export const Demo = () => (
  <Kit>
    <div className="bg-bg px-6 py-12 max-sm:px-2.5 max-sm:py-6">
      <div className="mx-auto max-w-[1200px] overflow-hidden rounded-[28px] bg-surface shadow-2 max-sm:rounded-[22px]">
        <EdgeAnnounce
          id="harbor-offline-walkthrough"
          message="Live walkthrough of offline mode with Ines"
          href="/events/offline-mode"
          starts={starts.toISOString()}
          ends={ends.toISOString()}
          calendar={{ title: 'Harbor: offline mode walkthrough', details: 'Ines shows how Harbor keeps working with no signal, and takes questions.' }}
        >
          {(dock) => (
            <header className="mx-auto flex h-[68px] max-w-[1200px] items-center gap-6 px-8 max-sm:gap-3 max-sm:px-4">
              <a href="/" className="flex items-center gap-2.5 text-[16px] font-semibold tracking-[-0.015em]"><Mark />Harbor</a>
              <nav aria-label="Main" className="flex items-center gap-1 max-md:hidden">
                {['Product', 'Docs', 'Changelog', 'Pricing'].map((l) => (
                  <a key={l} href={`/${l.toLowerCase()}`} className="grid h-9 place-items-center rounded-full px-3 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:text-ink">{l}</a>
                ))}
              </nav>
              <div className="ml-auto flex items-center gap-2">
                {dock}
                <a href="/login" className="grid h-9 place-items-center rounded-full px-3 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:text-ink max-sm:hidden">Sign in</a>
                <a href="/download" className="press grid h-9 place-items-center rounded-full bg-ink px-4 text-[14px] font-semibold text-surface hover:bg-ink/88">Get Harbor</a>
              </div>
            </header>
          )}
        </EdgeAnnounce>

        <section className="relative px-8 pt-20 pb-24 text-center max-sm:px-5 max-sm:pt-14 max-sm:pb-16">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(42%_48%_at_50%_38%,oklch(0.96_0.03_200/0.9),transparent_75%)] dark:bg-[radial-gradient(42%_48%_at_50%_38%,oklch(0.3_0.035_200/0.55),transparent_75%)]" />
          <h1 className="relative mx-auto max-w-[14ch] text-[clamp(38px,6.4vw,68px)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance">Notes that keep working out at sea.</h1>
          <p className="relative mx-auto mt-5 max-w-[44ch] text-[17px] leading-7 text-pretty text-ink-2">Harbor saves every keystroke on your device first, then syncs with your team when you’re back in range.</p>
          <div className="relative mt-9 flex justify-center gap-2.5">
            <a href="/download" className="press grid h-11 place-items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-surface hover:bg-ink/88">Get Harbor</a>
            <a href="/product" className="press grid h-11 place-items-center rounded-full bg-raised px-5 text-[15px] font-semibold shadow-1">How it works</a>
          </div>
        </section>
      </div>
    </div>
  </Kit>
)
