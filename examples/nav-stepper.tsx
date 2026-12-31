'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { NavStepper, type SetupStep, StepPart } from '../components/nav-stepper'
import { Avatar } from '../components/ui/avatar'
import { Kit } from '../components/ui/kit'
import { cn } from '../components/lib/cn'

/* Sample content. The people and companies are made up. */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const readers = ['Ines Moreau', 'Tom Achebe', 'Ruth Lindqvist', 'Kenji Hara', 'Maya Osei']

const TOTAL = 1248

const slug = (s: string) => s.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, '').slice(0, 24) || 'yourletter'

const field = 'w-full rounded-lg bg-sunken px-3 text-[14px] shadow-[inset_0_0_0_1px_var(--line)] outline-none transition-shadow duration-150 focus:shadow-[inset_0_0_0_1.5px_var(--ink)]'

export const Demo = () => {
  const [name, setName] = useState('The Slow Garden')
  const [count, setCount] = useState(0)
  const [note, setNote] = useState('Thank you for coming along. Every Tuesday I’ll send what’s growing, what failed, and one thing worth planting that week.')
  const [day, setDay] = useState(1)

  const steps: SetupStep[] = [
    {
      id: 'name',
      title: 'Name your letter',
      gives: 'Your own address',
      ready: name.trim().length > 1,
      content: (
        <label className="block">
          <span className="sr-only">Letter name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} className={cn(field, 'h-10')} maxLength={40} />
          <span className="mt-1.5 block text-[12.5px] text-ink-3">
            Readers will find it at <span className="text-ink-2">{slug(name)}.letter.page</span>
          </span>
        </label>
      ),
    },
    {
      id: 'readers',
      title: 'Bring your readers',
      gives: 'A list of readers',
      action: `Import ${TOTAL.toLocaleString('en-GB')} readers`,
      content: <p className="text-[13px] leading-5 text-ink-2">We found readers.csv from your old letter. Everyone on it opted in.</p>,
      onFinish: () =>
        new Promise<void>((done) => {
          /* The count climbs as the import runs, so the wait has something in it. */
          const t0 = performance.now()
          const tick = () => {
            const p = Math.min(1, (performance.now() - t0) / 900)
            setCount(Math.round(TOTAL * (1 - Math.pow(1 - p, 3))))
            if (p < 1) requestAnimationFrame(tick)
            else done()
          }
          requestAnimationFrame(tick)
        }),
    },
    {
      id: 'welcome',
      title: 'Write a welcome note',
      gives: 'The first thing new readers get',
      ready: note.trim().length > 10,
      content: (
        <label className="block">
          <span className="sr-only">Welcome note</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={cn(field, 'resize-none py-2 leading-5')} />
        </label>
      ),
    },
    {
      id: 'day',
      title: 'Pick a send day',
      gives: 'A day readers can count on',
      action: 'Finish setup',
      content: (
        <div role="radiogroup" aria-label="Send day" className="flex gap-1">
          {DAYS.map((d, i) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={day === i}
              aria-label={LONG[i]}
              onClick={() => setDay(i)}
              className={cn(
                'press h-9 min-w-0 flex-1 rounded-lg text-[12.5px] font-medium transition-colors duration-150',
                day === i ? 'bg-ink text-surface' : 'bg-sunken text-ink-2 hover:text-ink',
              )}
            >
              {d}
            </button>
          ))}
        </div>
      ),
    },
  ]

  const preview = (
    <div className="rounded-[20px] bg-surface p-5 shadow-3 sm:p-6">
      <StepPart
        step="name"
        className="h-[60px]"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[oklch(0.9_0.06_160)] text-[18px] font-semibold text-[oklch(0.35_0.07_160)]">
            {(name.replace(/^the\s+/i, '').trim()[0] ?? 'L').toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate text-[20px] leading-6 font-semibold tracking-[-0.02em]">{name || 'Untitled'}</div>
            <div className="truncate text-[13px] text-ink-3">{slug(name)}.letter.page</div>
          </div>
        </div>
      </StepPart>

      <StepPart
        step="readers"
        className="mt-5 h-12"
      >
        <div className="flex h-12 items-center gap-3">
          <div className="flex -space-x-1.5">
            {readers.map((r) => (
              <Avatar key={r} name={r} size={28} className="ring-2 ring-surface" />
            ))}
          </div>
          <span className="text-[14px]">
            <span className="nums font-semibold">{(count || TOTAL).toLocaleString('en-GB')}</span> <span className="text-ink-2">readers</span>
          </span>
        </div>
      </StepPart>

      <StepPart
        step="welcome"
        className="mt-4 h-[132px]"
      >
        <div className="h-[132px] overflow-hidden rounded-xl bg-sunken p-4">
          <div className="text-[12px] font-medium text-ink-3">Welcome note</div>
          <p className="mt-1.5 line-clamp-3 text-[14px] leading-[21px] text-ink text-pretty">{note}</p>
        </div>
      </StepPart>

      <StepPart
        step="day"
        className="mt-4 h-14"
      >
        <div className="flex h-14 items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12px] text-ink-3">Next letter</div>
            <div className="truncate text-[14px] font-medium">{LONG[day]} at 8:00</div>
          </div>
          <div className="flex gap-1" aria-hidden>
            {DAYS.map((d, i) => (
              <span key={d} className={cn('size-2 rounded-full transition-colors duration-200', i === day ? 'bg-[var(--ns-lit)]' : 'bg-line-2')} />
            ))}
          </div>
        </div>
      </StepPart>
    </div>
  )

  return (
    <Kit>
      {/* Held to one height, so finishing doesn't make the page jump under the preview. */}
      <div className="w-full max-w-[920px] md:min-h-[600px]">
      <NavStepper
        initialDone={['name']}
        title="Set up your letter"
        steps={steps}
        preview={preview}
        finished={
          <div className="rounded-2xl bg-surface p-5 shadow-2">
            <div className="font-medium">{name} is ready</div>
            <p className="mt-1 text-[13px] leading-5 text-ink-2">
              {TOTAL.toLocaleString('en-GB')} readers will get the first one on {LONG[day]} at 8:00. New readers get your welcome note straight away.
            </p>
            <button type="button" className="press mt-4 flex h-9 items-center rounded-lg bg-ink px-3.5 text-[13px] font-medium text-surface hover:bg-ink/88">
              Write the first letter
            </button>
          </div>
        }
      />
      </div>
    </Kit>
  )
}
