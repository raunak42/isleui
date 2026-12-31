'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { Check, FileText, Link2, Lock, User } from 'lucide-react'
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { Switch } from './ui/switch'
import { cn } from './lib/cn'
import { ease, enter, exit, fold, move } from './lib/motion'

export type Turn = { who: 'me' | 'assistant'; text: string; file?: { name: string; size: string } }

type Props = {
  title: string
  me: string
  team: string
  /** The address the link will have. */
  url: string
  date: string
  turns: Turn[]
  onCopy?: (link: string, settings: { name: boolean; files: boolean; team: boolean }) => void
}

const aqua = {
  '--aqua': 'color-mix(in oklch, var(--info) 62%, var(--ok))',
  '--aqua-soft': 'color-mix(in oklab, var(--aqua) 16%, transparent)',
} as CSSProperties

/* Arrow keys move the choice within a group, as they do in any native set of radio buttons. */
const arrows = (e: React.KeyboardEvent<HTMLElement>) => {
  const d = ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 } as Record<string, number>)[e.key]
  if (!d) return
  const radios = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')]
  const next = radios[(radios.indexOf(document.activeElement as HTMLButtonElement) + d + radios.length) % radios.length]
  e.preventDefault()
  next.focus()
  next.click()
}

export function AskShare({ title, me, team, url, date, turns, onCopy }: Props) {
  const [name, setName] = useState(true)
  const [files, setFiles] = useState(false)
  const [teamOnly, setTeamOnly] = useState(false)
  const [copied, setCopied] = useState(false)
  const [say, region] = useAnnouncer()
  /* Unique per instance, so two share panels on one page never label or animate into each other. */
  const uid = useId()
  const first = turns.find((t) => t.who === 'assistant')?.text ?? ''

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2400)
    return () => clearTimeout(t)
  }, [copied])

  const copy = async () => {
    try { await navigator.clipboard?.writeText(url) } catch { /* The preview still says what was shared; the address is on screen to copy by hand. */ }
    setCopied(true)
    onCopy?.(url, { name, files, team: teamOnly })
    say('Link copied')
  }

  return (
    <Kit>
      <section aria-label="Share this chat" style={aqua} className="grid w-full max-w-[960px] gap-2 rounded-[24px] bg-surface p-2 shadow-2 md:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
        {region}
        {/* What other people will see, drawn as they'll see it. */}
        <div aria-label="Preview of what others will see" role="group" className="relative flex min-w-0 flex-col items-center overflow-hidden rounded-[18px] bg-[color-mix(in_oklab,var(--aqua)_9%,var(--bg))] px-4 pt-7 pb-6 sm:px-8 sm:pt-9 dark:bg-[color-mix(in_oklab,var(--aqua)_8%,var(--bg))]">
          <p className="mb-4 text-[12.5px] text-ink-3">What people with the link will see</p>
          <motion.article layout transition={{ layout: fold }} className="w-full max-w-[400px] rounded-[14px] bg-surface p-4 shadow-[var(--edge),0_2px_4px_-2px_oklch(0_0_0/0.06),0_24px_48px_-18px_color-mix(in_oklab,var(--aqua)_45%,oklch(0_0_0/0.25))] sm:p-5 dark:shadow-3">
            <motion.header layout="position" className="flex items-center gap-2.5 border-b border-line pb-3.5">
              <span className="relative grid size-7 shrink-0 place-items-center">
                <AnimatePresence initial={false}>
                  <motion.span key={name ? 'me' : 'anon'} className="absolute inset-0 grid place-items-center" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, transition: enter }} exit={{ opacity: 0, scale: 0.8, transition: exit }}>
                    {name ? <Avatar name={me} size={28} /> : <span className="grid size-7 place-items-center rounded-full bg-sunken text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]"><User className="size-3.5" strokeWidth={2} /></span>}
                  </motion.span>
                </AnimatePresence>
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-ink">{title}</p>
                <p className="truncate text-[12px] text-ink-3">
                  <Swap id={name ? 'n' : 'a'}>{name ? `Shared by ${me} · ${date}` : `Shared · ${date}`}</Swap>
                </p>
              </div>
            </motion.header>
            <div className="space-y-3 pt-3.5">
              {turns.map((t, i) => (
                <motion.div layout="position" transition={{ layout: fold }} key={i} className={cn('flex flex-col', t.who === 'me' ? 'items-end' : 'items-start')}>
                  <p className={cn('max-w-[88%] text-[13px] leading-[1.5]', t.who === 'me' ? 'rounded-2xl rounded-br-md bg-sunken px-3 py-2 text-ink shadow-[inset_0_0_0_1px_var(--line)]' : 'text-ink-2')}>{t.text}</p>
                  {t.file && <Attachment file={t.file} shown={files} />}
                </motion.div>
              ))}
            </div>
            <motion.p layout="position" transition={{ layout: fold }} className="mt-4 border-t border-line pt-3 text-[11.5px] text-ink-3">
              Anything said after {date} stays private.
            </motion.p>
          </motion.article>

          {/* And the card that appears when the link is pasted into a message. */}
          <div className="mt-4 w-full max-w-[400px] sm:pl-14">
            <p className="mb-1.5 text-[12px] text-ink-3 sm:text-right">Pasted into a message</p>
            <div className="rounded-[16px] rounded-bl-md bg-surface p-1.5 shadow-1">
              <div className="flex items-start gap-3 rounded-[11px] bg-sunken p-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--aqua-soft)] text-[var(--aqua)]">
                  <Swap id={teamOnly ? 'l' : 'o'} align="center">{teamOnly ? <Lock className="size-4" strokeWidth={2} /> : <Link2 className="size-4" strokeWidth={2} />}</Swap>
                </span>
                <div className="min-w-0 flex-1">
                  <Swap id={teamOnly ? 'team' : 'open'}>
                    {teamOnly ? (
                      <>
                        <p className="text-[13px] font-medium text-ink">A chat in {team}</p>
                        <p className="text-[12.5px] leading-[1.45] text-ink-3">Sign in to {team} to read it.</p>
                      </>
                    ) : (
                      <>
                        <p className="truncate text-[13px] font-medium text-ink">{title}</p>
                        <p className="line-clamp-2 text-[12.5px] leading-[1.45] text-ink-3">{first}</p>
                      </>
                    )}
                  </Swap>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col p-4 pt-5 sm:p-6 md:justify-center md:py-8">
          <h3 className="text-[22px] font-semibold tracking-[-0.01em] text-ink">Share this chat</h3>
          <p className="mt-1.5 text-[14px] leading-[1.5] text-ink-2">People get a copy of the chat as it is now. They can read it, not add to it.</p>

          <div className="mt-6 space-y-1">
            <Row label="Show my name" note={name ? me : 'Your name and picture are hidden'}>
              <Switch on={name} onChange={(v) => { setName(v); say(v ? 'Your name will be shown' : 'Your name will be hidden') }} label="Show my name" />
            </Row>
            <Row label="Include attached files" note={files ? 'People can open and download them' : 'They see that a file was there, not what it is'}>
              <Switch on={files} onChange={(v) => { setFiles(v); say(v ? 'Files will be included' : 'Files will be left out') }} label="Include attached files" />
            </Row>
          </div>

          <p className="mt-6 text-[13px] font-medium text-ink" id={`${uid}-who`}>Who can open it</p>
          <div role="radiogroup" aria-labelledby={`${uid}-who`} onKeyDown={arrows} className="mt-2 grid grid-cols-2 rounded-[12px] bg-sunken p-1 shadow-[inset_0_0_0_1px_var(--line)]">
            {[false, true].map((t) => (
              <button
                key={String(t)}
                type="button"
                role="radio"
                aria-checked={teamOnly === t}
                tabIndex={teamOnly === t ? 0 : -1}
                onClick={() => { setTeamOnly(t); say(t ? `Only people in ${team} can open it` : 'Anyone with the link can open it') }}
                className={cn('relative h-9 min-w-0 cursor-pointer rounded-[9px] px-2 text-[13px] transition-colors duration-150', teamOnly === t ? 'text-ink' : 'text-ink-2 hover:text-ink')}
              >
                {teamOnly === t && <motion.span layoutId={`${uid}-who`} transition={move} className="absolute inset-0 rounded-[9px] bg-surface shadow-1" />}
                <span className="relative block truncate">{t ? `Only ${team}` : 'Anyone with the link'}</span>
              </button>
            ))}
          </div>

          <div className="pt-8">
            <div className="flex items-center gap-1.5 rounded-[14px] bg-sunken p-1.5 pl-3.5 shadow-[inset_0_0_0_1px_var(--line)]">
              <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2 nums">{url.replace(/^https?:\/\//, '')}</span>
              <button
                type="button"
                onClick={copy}
                className="press relative inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-ink px-4 text-[13.5px] font-medium text-surface hover:bg-ink/88"
              >
                <Swap id={copied ? 'c' : 'n'} align="center">
                  {copied ? <span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-4" strokeWidth={2.5} />Copied</span> : 'Copy link'}
                </Swap>
              </button>
            </div>
          </div>
        </div>
      </section>
    </Kit>
  )
}

function Row({ label, note, children }: { label: string; note: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-[14px] text-ink">{label}</p>
        <p className="mt-0.5 text-[12.5px] text-ink-3"><Swap id={note}>{note}</Swap></p>
      </div>
      {children}
    </div>
  )
}

/* A left-out file keeps its place, so nobody wonders what the reply is talking about. */
function Attachment({ file, shown }: { file: { name: string; size: string }; shown: boolean }) {
  return (
    <motion.div layout transition={{ layout: { duration: 0.28, ease } }} className={cn('mt-1.5 flex h-10 items-center gap-2.5 overflow-hidden rounded-xl px-2.5 transition-[background-color,box-shadow] duration-200', shown ? 'bg-surface shadow-1' : 'hatch bg-sunken shadow-[inset_0_0_0_1px_var(--line)]')}>
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-md transition-colors duration-200', shown ? 'bg-[var(--aqua-soft)] text-[var(--aqua)]' : 'bg-surface text-ink-3')}>
        {shown ? <FileText className="size-3.5" strokeWidth={2} /> : <Lock className="size-3" strokeWidth={2.25} />}
      </span>
      <Swap id={shown ? 'f' : 'h'}>
        {shown ? (
          <span className="flex items-baseline gap-2 whitespace-nowrap"><span className="text-[12.5px] font-medium text-ink">{file.name}</span><span className="text-[11.5px] text-ink-3 nums">{file.size}</span></span>
        ) : (
          <span className="whitespace-nowrap pr-1 text-[12.5px] text-ink-3">File not shared</span>
        )}
      </Swap>
    </motion.div>
  )
}
