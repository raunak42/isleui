'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { useStill } from './lib/still'

type Props = {
  pages: number
  /** 1 based. */
  page: number
  onPage: (page: number) => void
  /** Where a page is, in words a person would use: “Late March 2024”, “Names from Ha to He”. */
  describe: (page: number) => string
  /** How much the list holds along the track, left to right, in any units. Drawn as soft bars. */
  density: number[]
  /** The stretch of the track a page covers, as fractions from 0 to 1. Busy stretches make narrow pages. */
  span: (page: number) => [number, number]
  /** The page nearest a point on the track. */
  pageAt: (at: number) => number
  /** Landmarks under the track, like years. */
  marks: { at: number; label: string }[]
  /** Word for page 1’s end and the last page’s end of the list, as in “Newer” and “Older”. */
  ends?: [string, string]
  /** Names the list for screen readers. */
  label: string
}

/* “About a third of the way back” is easier to hold than “page 23 of 68”. */
function distance(page: number, pages: number) {
  if (pages <= 1) return 'All of it'
  const f = (page - 1) / (pages - 1)
  if (f === 0) return 'The newest'
  if (f === 1) return 'The very first'
  if (f < 0.07) return 'Near the newest'
  if (f > 0.93) return 'Near the very first'
  const words: [number, string][] = [
    [0.1, 'a tenth'],
    [0.167, 'a sixth'],
    [0.25, 'a quarter'],
    [0.333, 'a third'],
    [0.5, 'halfway'],
    [0.667, 'two thirds'],
    [0.75, 'three quarters'],
    [0.9, 'nine tenths'],
  ]
  const [, w] = words.reduce((a, b) => (Math.abs(b[0] - f) < Math.abs(a[0] - f) ? b : a))
  return w === 'halfway' ? 'About halfway back' : `About ${w} of the way back`
}

export function NavPages({ pages, page, onPage, describe, density, span, pageAt, marks, ends = ['Newer', 'Older'], label }: Props) {
  const track = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [say, region] = useAnnouncer()
  const still = useStill()
  const uid = useId()

  const go = (to: number, quiet = false) => {
    const p = Math.min(pages, Math.max(1, to))
    if (p === page) return
    onPage(p)
    if (!quiet) say(`${describe(p)}. Page ${p} of ${pages}`)
  }

  const at = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width))
  }

  const [from, to] = span(page)
  const max = Math.max(1, ...density)
  const hoverPage = hover === null ? null : pageAt(hover)
  const where = describe(page)

  return (
    <Kit>
      <nav aria-label={`${label} pages`} className="w-full min-w-0">
        <div className="flex items-center gap-3">
          <Step dir={-1} disabled={page <= 1} label={ends[0]} onClick={() => go(page - 1)} />
          <div className="min-w-0 flex-1 text-center" aria-hidden>
            <div className="truncate text-[19px] leading-7 font-semibold tracking-[-0.015em] sm:text-[22px]">
              {dragging || still ? where : <Swap id={where} align="center">{where}</Swap>}
            </div>
            <div className="mt-0.5 truncate text-[13px] text-ink-3">
              Page <RollingNumber value={String(page)} instant={dragging} /> of <span className="nums">{pages}</span>
              <span className="hidden sm:inline"> · {distance(page, pages)}</span>
            </div>
          </div>
          <Step dir={1} disabled={page >= pages} label={ends[1]} onClick={() => go(page + 1)} />
        </div>

        <div className="relative mt-8 select-none">
          {/* The hover label: where a point on the track would take you, before you go there. */}
          <div className="pointer-events-none absolute inset-x-0 top-1.5 z-10 h-0">
            {hover !== null && hoverPage !== null && !dragging && (
              <div
                className="absolute bottom-0 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-[12px] font-medium whitespace-nowrap text-surface shadow-2"
                style={{ left: `clamp(56px, ${hover * 100}%, calc(100% - 56px))` }}
              >
                {describe(hoverPage)}
              </div>
            )}
          </div>

          <div
            ref={track}
            role="slider"
            tabIndex={0}
            aria-label={`Where you are in ${label}`}
            aria-valuemin={1}
            aria-valuemax={pages}
            aria-valuenow={page}
            aria-valuetext={`${where}, page ${page} of ${pages}`}
            aria-describedby={`${uid}-ends`}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              setDragging(true)
              go(pageAt(at(e.clientX)), true)
            }}
            onPointerMove={(e) => {
              const a = at(e.clientX)
              if (dragging) go(pageAt(a), true)
              else if (e.pointerType === 'mouse') setHover(a)
            }}
            onPointerUp={() => {
              if (!dragging) return
              setDragging(false)
              say(`${where}. Page ${page} of ${pages}`)
            }}
            onPointerCancel={() => setDragging(false)}
            onPointerLeave={() => setHover(null)}
            onKeyDown={(e) => {
              const k = e.key
              const by = k === 'ArrowRight' || k === 'ArrowDown' ? 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : k === 'PageDown' ? 5 : k === 'PageUp' ? -5 : 0
              if (k === 'Home') go(1)
              else if (k === 'End') go(pages)
              else if (by) go(page + by)
              else return
              e.preventDefault()
            }}
            className={cn('relative h-14 touch-none rounded-xl focus-visible:outline-offset-4', dragging ? 'cursor-grabbing' : 'cursor-pointer')}
          >
            <div className="absolute inset-x-0 bottom-0 flex h-11 items-end gap-px">
              {density.map((d, i) => {
                const inside = (i + 1) / density.length > from && i / density.length < to
                return (
                  <span
                    key={i}
                    className={cn(
                      'min-w-0 flex-1 rounded-t-[2px] transition-[background-color] duration-200',
                      inside ? 'bg-[var(--np-lit)]' : 'bg-[var(--np-bar)]',
                    )}
                    style={{ height: `${d ? 8 + (d / max) * 92 : 4}%` }}
                  />
                )
              })}
            </div>
            {/* The lens: the stretch of the list this page holds. It is wide where the list is sparse and narrow where it's busy. */}
            <div
              className={cn('nav-lens pointer-events-none absolute inset-y-0 rounded-[10px]', !dragging && !still && 'transition-[left,width] duration-300 ease-[var(--ease-out)]')}
              style={{ left: `calc(${from * 100}% - 5px)`, width: `max(12px, calc(${(to - from) * 100}% + 10px))` }}
            />
            {hoverPage !== null && hoverPage !== page && !dragging && (
              <div
                aria-hidden
                className="pointer-events-none absolute top-3 bottom-0 rounded-[8px] bg-[var(--np-ghost)] shadow-[inset_0_0_0_1px_var(--line-2)]"
                style={{ left: `calc(${span(hoverPage)[0] * 100}% - 3px)`, width: `max(8px, calc(${(span(hoverPage)[1] - span(hoverPage)[0]) * 100}% + 6px))` }}
              />
            )}
            <span className="absolute inset-x-0 bottom-0 h-px bg-line-2" aria-hidden />
          </div>

          <div className="relative mt-1.5 h-4" aria-hidden>
            {marks.map((m) => (
              <span key={m.label} className="nums absolute top-0 text-[11.5px] text-ink-3" style={{ left: `${m.at * 100}%` }}>
                <span className="absolute -top-1.5 left-0 h-1 w-px bg-line-2" />
                <span className="pl-1">{m.label}</span>
              </span>
            ))}
          </div>
          <p id={`${uid}-ends`} className="sr-only">
            Left is {ends[0].toLowerCase()}, right is {ends[1].toLowerCase()}.
          </p>
        </div>
        {region}
      </nav>
      <style>{css}</style>
    </Kit>
  )
}

function Step({ dir, disabled, label, onClick }: { dir: 1 | -1; disabled: boolean; label: string; onClick: () => void }) {
  const Icon = dir < 0 ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'press flex h-10 shrink-0 items-center gap-1 rounded-full bg-raised px-3 text-[13px] font-medium text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)] disabled:opacity-40 disabled:shadow-none',
        dir > 0 && 'flex-row-reverse',
      )}
    >
      <Icon className="size-4" aria-hidden />
      <span className="hidden sm:inline">{label}</span>
      <span className="sr-only sm:hidden">{label}</span>
    </button>
  )
}

const css = `
.isle { --np-bar: oklch(0.2 0 0 / 0.1); --np-lit: oklch(0.62 0.09 192); --np-ghost: oklch(0.2 0 0 / 0.05); }
.isle .nav-lens { background: oklch(0.8 0.07 190 / 0.16); box-shadow: inset 0 0 0 1.5px oklch(0.6 0.09 195 / 0.55), 0 4px 14px -6px oklch(0.5 0.09 200 / 0.4); }
.isle[data-theme='dark'], [data-theme='dark'] .isle:not([data-theme='light']), .dark .isle:not([data-theme='light']) { --np-bar: oklch(1 0 0 / 0.13); --np-lit: oklch(0.8 0.09 188); --np-ghost: oklch(1 0 0 / 0.06); }
.isle[data-theme='dark'] .nav-lens, [data-theme='dark'] .isle:not([data-theme='light']) .nav-lens, .dark .isle:not([data-theme='light']) .nav-lens { background: oklch(0.7 0.08 190 / 0.14); box-shadow: inset 0 0 0 1.5px oklch(0.8 0.09 188 / 0.6), 0 4px 16px -6px oklch(0 0 0 / 0.6); }
`
