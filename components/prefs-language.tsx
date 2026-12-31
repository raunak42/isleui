'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronDown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { move } from './lib/motion'

export type Language = {
  /** A BCP 47 language code: “en”, “es”, “ar”. */
  code: string
  /** Its own name, in its own script. */
  name: string
  /** Its name in English, for screen readers and the note. */
  english: string
  /** The sample reminder, written in this language. */
  sentence: string
  /** “Reminder”, in this language. */
  label: string
}
export type Region = {
  /** A region code: “US”, “DE”. */
  code: string
  name: string
  /** 0 Sunday, 1 Monday, 6 Saturday. */
  weekStart: 0 | 1 | 6
  temperature: 'celsius' | 'fahrenheit'
}
type Props = {
  languages: Language[]
  regions: Region[]
  language?: string
  region?: string
  /** The moment the sample reminder is for. */
  when: Date
  /** A number to show grouping and decimals with. */
  number: number
  /** A temperature, in Celsius. */
  celsius: number
  onChange?: (locale: string) => void
}
type Part = { key: string; value: string }

/* Every formatted value as parts, each keyed by what it is and what it says. A part that only moves keeps its key and slides; a part that changes crossfades. */
const keyed = (parts: Intl.DateTimeFormatPart[] | Intl.NumberFormatPart[]): Part[] => {
  const seen: Record<string, number> = {}
  return parts.map((p) => { const k = `${p.type}:${p.value}`; seen[k] = (seen[k] ?? 0) + 1; return { key: `${k}:${seen[k]}`, value: p.value } })
}
const MONDAY = new Date(2027, 0, 4)

/**
 * Language and region, chosen separately, with a real reminder from your notes rendered in whatever you pick.
 * Switch from the US to the UK and you watch the day and month trade places; move to Germany and the commas and
 * points swap. English in Germany is a normal choice, and most pickers that merge the two can't express it.
 */
export function PrefsLanguage({ languages, regions, language, region, when, number, celsius, onChange }: Props) {
  const [lang, setLang] = useState(() => Math.max(0, languages.findIndex((l) => l.code === language)))
  const [reg, setReg] = useState(() => Math.max(0, regions.findIndex((r) => r.code === region)))
  const chips = useRef<(HTMLButtonElement | null)[]>([])
  const id = useId()
  const [say, region_] = useAnnouncer()
  const L = languages[lang], R = regions[reg], locale = `${L.code}-${R.code}`

  const out = useMemo(() => {
    const date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' })
    const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' })
    const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'numeric', year: 'numeric' })
    const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
    const f = R.temperature === 'fahrenheit'
    const temp = new Intl.NumberFormat(locale, { style: 'unit', unit: R.temperature, maximumFractionDigits: 0 })
    const start = new Date(MONDAY); start.setDate(MONDAY.getDate() + (R.weekStart === 0 ? -1 : R.weekStart === 6 ? -2 : 0))
    return {
      date: keyed(date.formatToParts(when)), time: keyed(time.formatToParts(when)), short: keyed(short.formatToParts(when)),
      num: keyed(num.formatToParts(number)), temp: keyed(temp.formatToParts(f ? celsius * 1.8 + 32 : celsius)),
      week: new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(start),
      dir: (new Intl.Locale(L.code) as Intl.Locale & { getTextInfo?: () => { direction: string } }).getTextInfo?.().direction === 'rtl' || ['ar', 'he', 'fa', 'ur'].includes(L.code) ? 'rtl' : 'ltr',
      spoken: `${date.format(when)}, ${time.format(when)}`,
    }
  }, [locale, R, L.code, when, number, celsius])

  const rtl = out.dir === 'rtl'
  const pickLang = (i: number, focus = false) => {
    if (focus) chips.current[i]?.focus()
    if (i === lang) return
    setLang(i); onChange?.(`${languages[i].code}-${R.code}`)
    say(`${languages[i].english}`)
  }
  const pickReg = (i: number) => {
    setReg(i); onChange?.(`${L.code}-${regions[i].code}`)
    say(`${regions[i].name}`)
  }

  return (
    <Kit>
      <section aria-labelledby={`${id}-h`} className="w-full max-w-[720px] rounded-[24px] bg-surface p-2 shadow-1">
        {/* The specimen: a real reminder, written and formatted the way you'll see it. */}
        <div
          lang={locale}
          dir={out.dir}
          className="relative overflow-hidden rounded-[18px] px-7 pt-7 pb-6 [background:radial-gradient(120%_90%_at_10%_0%,oklch(0.97_0.025_190),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.965_0.03_60),transparent_65%),var(--sunken)] max-sm:px-5 max-sm:pt-6 dark:[background:radial-gradient(120%_90%_at_10%_0%,oklch(0.27_0.03_200),transparent_60%),radial-gradient(90%_80%_at_100%_100%,oklch(0.25_0.03_60),transparent_65%),var(--sunken)]"
        >
          <p aria-hidden className="flex items-center gap-2 text-[13px] text-ink-2">
            <span className="size-1.5 rounded-full bg-ink-3" />
            <Fade id={L.label}>{L.label}</Fade>
            <span className="text-ink-3">·</span>
            <Parts parts={out.time} rtl={rtl} />
          </p>
          <p aria-hidden className="mt-3 text-[clamp(30px,5.4vw,44px)] leading-[1.1] font-semibold tracking-[-0.03em] text-balance">
            <Parts parts={out.date} rtl={rtl} />
          </p>
          <p aria-hidden className="mt-3 min-h-[26px] max-w-[34ch] text-[18px] leading-[26px] text-pretty text-ink-2 max-sm:text-[16px] max-sm:leading-6">
            <Fade id={L.sentence}>{L.sentence}</Fade>
          </p>
          <p className="sr-only">{`${L.label}, ${out.spoken}: ${L.sentence}`}</p>

          <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-4" dir="ltr">
            {[
              { k: 'Short date', v: <Parts parts={out.short} rtl={rtl} /> },
              { k: 'Numbers', v: <Parts parts={out.num} rtl={rtl} /> },
              { k: 'Temperature', v: <Parts parts={out.temp} rtl={rtl} /> },
              { k: 'Week starts', v: <Fade id={out.week}>{out.week}</Fade> },
            ].map((x) => (
              <div key={x.k} className="min-w-0">
                <dt className="text-[12px] text-ink-3">{x.k}</dt>
                <dd lang={locale} dir={out.dir} className="nums mt-1 truncate text-left text-[16px] font-medium">{x.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="px-5 pt-6 pb-5 max-sm:px-4">
          <h2 id={`${id}-h`} className="text-[20px] leading-7 font-semibold tracking-[-0.02em]">Language and region</h2>
          <p className="mt-0.5 text-[13.5px] text-pretty text-ink-2">Language sets the words. Region sets dates, numbers and units, so you can mix them.</p>

          <p id={`${id}-lang`} className="mt-6 text-[13px] font-medium">Language</p>
          <div role="radiogroup" aria-labelledby={`${id}-lang`} className="mt-2.5 flex flex-wrap gap-1.5">
            {languages.map((l, i) => (
              <button
                key={l.code}
                ref={(el) => { chips.current[i] = el }}
                type="button"
                role="radio"
                lang={l.code}
                aria-checked={i === lang}
                aria-label={l.english}
                tabIndex={i === lang ? 0 : -1}
                onClick={() => pickLang(i)}
                onKeyDown={(e) => {
                  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                  if (!by) return
                  e.preventDefault()
                  pickLang((lang + by + languages.length) % languages.length, true)
                }}
                className={cn(
                  'press h-9 rounded-full px-3.5 text-[14px] transition-[background-color,box-shadow,color] duration-200',
                  i === lang ? 'bg-ink font-medium text-surface' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--line-2)] hover:bg-hover hover:text-ink',
                )}
              >
                {l.name}
              </button>
            ))}
          </div>

          <label htmlFor={`${id}-reg`} className="mt-6 block text-[13px] font-medium">Region</label>
          <div className="relative mt-2.5 w-full max-w-[320px]">
            <select
              id={`${id}-reg`}
              value={R.code}
              onChange={(e) => pickReg(regions.findIndex((r) => r.code === e.target.value))}
              className="press h-11 w-full appearance-none rounded-xl bg-raised pr-10 pl-3.5 text-[14px] text-ink shadow-1 outline-offset-2 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_3%)] [--press-to:1]"
            >
              {regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-3" strokeWidth={2} />
          </div>
        </div>
        {region_}
      </section>
    </Kit>
  )
}

/* ---------- Text that rearranges itself. ---------- */

function Parts({ parts, rtl }: { parts: Part[]; rtl?: boolean }) {
  /* Right-to-left text, with its digits running left to right inside it, is the browser's job; split into boxes it would come out backwards. So it crossfades whole. */
  if (rtl) { const all = parts.map((p) => p.value).join(''); return <Fade id={all}>{all}</Fade> }
  return (
    <span className="relative inline-flex flex-wrap">
      <AnimatePresence mode="popLayout" initial={false}>
        {parts.map((p) => (
          <motion.span
            key={p.key}
            layout="position"
            className="whitespace-pre"
            initial={{ opacity: 0, y: '0.25em' }}
            animate={{ opacity: 1, y: 0, transition: { ...move, opacity: { duration: 0.2, delay: 0.06 } } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            transition={move}
          >
            {p.value}
          </motion.span>
        ))}
      </AnimatePresence>
    </span>
  )
}

function Fade({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <span className="relative inline-grid">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={id}
          className="[grid-area:1/1]"
          initial={{ opacity: 0, y: '0.2em' }}
          animate={{ opacity: 1, y: 0, transition: { ...move, opacity: { duration: 0.22, delay: 0.06 } } }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
