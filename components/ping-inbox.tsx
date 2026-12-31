'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronDown } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, move } from './lib/motion'
import { useStill } from './lib/still'

export type Ask = {
  id: string
  who: string
  text: string
  when: string
  /** The one thing to do about it, as a short verb. */
  action: string
  /** What it says once you've done it, when it joins the news. */
  done: string
}
export type News = { id: string; who: string; text: string; when: string; /** Something you did yourself: the text already says who. */ mine?: boolean }
type Props = { asks: Ask[]; news: News[]; onAct?: (id: string) => void }

/**
 * A notification center split by what it asks of you. The few things that need you sit on top, each with the one
 * button that settles it. Everything that is just news waits underneath in a single pile you can fan open. The part
 * others leave out: when you settle something, it doesn't vanish. It drops onto the pile, in past tense, so you can
 * still see what you did, and the top gets calmer one item at a time until nothing needs you.
 */
export function PingInbox({ asks: startAsks, news: startNews, onAct }: Props) {
  const [asks, setAsks] = useState(startAsks)
  const [news, setNews] = useState(startNews)
  const [settling, setSettling] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null)
  const id = useId()
  const [say, region] = useAnnouncer()
  const still = useStill()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const act = (a: Ask) => {
    if (settling) return
    setSettling(a.id)
    onAct?.(a.id)
    say(a.done)
    /* A beat to see the tick, then it moves down to the news. */
    timer.current = setTimeout(() => {
      setAsks((xs) => xs.filter((x) => x.id !== a.id))
      setNews((xs) => [{ id: a.id, who: a.who, text: a.done, when: 'Just now', mine: true }, ...xs])
      setFresh(a.id)
      setSettling(null)
      if (asks.length === 1) say('Nothing needs you')
    }, still ? 250 : 650)
  }

  const shown = open ? news : news.slice(0, 3)
  const settled = news.filter((n) => n.mine).length

  return (
    <Kit>
      <section aria-labelledby={`${id}-t`} className="w-full max-w-[440px] rounded-[24px] bg-surface p-2 shadow-2">
        <LayoutGroup id={id}>
          <div className="px-3 pt-3 pb-1">
            <h2 id={`${id}-t`} className="sr-only">Notifications</h2>
            <p className="flex items-baseline gap-2 text-[28px] leading-8 font-semibold tracking-[-0.025em]">
              <Swap id={asks.length ? 'some' : 'none'}>
                {asks.length ? <span className="inline-flex items-baseline gap-2"><RollingNumber value={String(asks.length)} /> need you</span> : 'Nothing needs you'}
              </Swap>
            </p>
            <p className="mt-1 text-[13px] text-ink-2">
              <Swap id={asks.length ? 'a' : 'b'}>{asks.length ? 'Settle these and the rest can wait.' : 'All settled. The rest is news.'}</Swap>
            </p>
          </div>

          <ul className="mt-3 flex flex-col gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {asks.map((a) => {
                const busy = settling === a.id
                return (
                  <motion.li
                    key={a.id}
                    layout
                    transition={move}
                    exit={{ opacity: 0, scale: 0.97, y: 10, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] } }}
                    className="relative flex items-start gap-3 rounded-[16px] bg-[color-mix(in_oklab,var(--live-soft)_62%,var(--surface))] p-3 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--live-line)_14%,transparent)]"
                  >
                    <Avatar name={a.who} size={34} />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-[14px] leading-5 text-pretty"><span className="font-semibold">{a.who}</span> {a.text}</p>
                      <p className="mt-0.5 text-[12.5px] text-ink-2">{a.when}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => act(a)}
                      aria-label={`${a.action}: ${a.who} ${a.text}`}
                      className={cn(
                        'press mt-0.5 grid h-8 min-w-[76px] shrink-0 place-items-center rounded-[10px] px-3 text-[13px] font-medium transition-colors duration-200',
                        busy ? 'bg-ok text-surface' : 'bg-ink text-surface hover:bg-ink/88',
                      )}
                    >
                      <Swap id={busy ? 'done' : 'idle'} align="center">{busy ? <Check className="size-4" strokeWidth={2.75} /> : a.action}</Swap>
                    </button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
            {asks.length === 0 && (
              <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { ...enter, delay: 0.2 } }} className="flex items-center gap-3 rounded-[16px] bg-ok-soft p-3 text-[14px]">
                <span className="grid size-[34px] place-items-center rounded-full bg-ok text-surface"><Check className="size-4" strokeWidth={2.75} /></span>
                {settled ? `You settled ${settled === 1 ? 'one thing' : `${settled} things`} today. Each is in the news below.` : 'Nothing has needed you today.'}
              </motion.li>
            )}
          </ul>

          <div className="mt-5 flex items-center justify-between px-3">
            <p className="text-[13px] font-medium">Just so you know <span className="font-normal text-ink-3 nums">· {news.length}</span></p>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${id}-news`}
              onClick={() => setOpen((o) => !o)}
              className="press hit flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[13px] text-ink-2 hover:bg-hover hover:text-ink"
            >
              <Swap id={open ? 'l' : 'm'} align="end">{open ? 'Show less' : 'Show all'}</Swap>
              <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} strokeWidth={2.25} />
            </button>
          </div>

          {/* The news: a pile while closed, a list when open. The same cards move between the two. */}
          <ul
            id={`${id}-news`}
            onClick={() => !open && setOpen(true)}
            className={cn('relative isolate mt-2 flex flex-col', open ? 'gap-0.5' : 'cursor-pointer pb-5')}
          >
            {shown.map((n, i) => {
              const behind = !open && i > 0
              return (
                <motion.li
                  key={n.id}
                  layoutId={n.id}
                  transition={move}
                  initial={n.id === fresh ? { opacity: 0, y: -26, scale: 1.02 } : open && i >= 3 ? { opacity: 0, y: -6 } : false}
                  animate={{ opacity: behind ? 1 - i * 0.25 : 1, y: 0, scale: behind ? 1 - i * 0.05 : 1, transition: n.id === fresh ? { ...move, delay: 0.12 } : move }}
                  aria-hidden={behind || undefined}
                  className={cn(
                    'flex items-start gap-3 rounded-[16px] p-3',
                    open ? 'bg-transparent' : 'bg-raised shadow-1',
                    behind && 'absolute inset-x-0 top-0 -z-10',
                  )}
                  style={behind ? { top: i * 10, zIndex: -i } : undefined}
                >
                  <Avatar name={n.who} size={34} className={cn(behind && 'invisible')} />
                  <div className={cn('min-w-0 flex-1 pt-0.5', behind && 'invisible')}>
                    <p className="text-[14px] leading-5 text-pretty text-ink">{n.mine ? <span className="text-ink-2">{n.text}</span> : <><span className="font-medium">{n.who}</span> <span className="text-ink-2">{n.text}</span></>}</p>
                    <p className="mt-0.5 text-[12.5px] text-ink-3">{n.when}</p>
                  </div>
                </motion.li>
              )
            })}
          </ul>
          {!open && news.length > 1 && (
            <p className="px-3 pb-2 text-center text-[12.5px] text-ink-3 nums" aria-hidden>{news.length - 1} more underneath</p>
          )}
        </LayoutGroup>
        {region}
      </section>
    </Kit>
  )
}
