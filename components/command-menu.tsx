'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronRight, CornerDownLeft, Search, Undo2, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Marked } from './ui/marked'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter } from './lib/motion'
import { match } from './lib/search'

export type Choice = { id: string; label: string; hint?: string; /** Why it can’t be picked. */ blocked?: string }
export type Command = {
  id: string
  label: string
  group: string
  icon: LucideIcon
  keywords?: string
  keys?: string
  /** What it needs to know, in order. */
  steps?: { ask: string; choices: (picked: Choice[]) => Choice[] }[]
  /** What pressing Enter will do, in words. */
  sentence: (picked: Choice[]) => string
  run: (picked: Choice[]) => { done: string; undo?: () => void }
}
type Row = { key: string; command: Command; picked: Choice[]; label: string; prefix?: string; hint?: string; icon?: LucideIcon; keys?: string; blocked?: string; marks?: number[]; group: string; more: boolean }

/**
 * A command can ask for what it needs without leaving the box: "move", then the
 * job, then the time. Or type it in one go ("move hot") and skip ahead.
 */
export function CommandMenu({ commands, autoFocus, onRan, className }: { commands: Command[]; autoFocus?: boolean; onRan?: (done: string) => void; className?: string }) {
  const [query, setQuery] = useState('')
  const [command, setCommand] = useState<Command | null>(null)
  const [picked, setPicked] = useState<Choice[]>([])
  const [active, setActive] = useState(0)
  const [recent, setRecent] = useState<string[]>([])
  const [result, setResult] = useState<{ done: string; undo?: () => void } | null>(null)
  const [glide, setGlide] = useState(false)
  const [bar, setBar] = useState({ y: 0, h: 0 })
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()

  const step = command?.steps?.[picked.length]
  const rows = useMemo<Row[]>(() => {
    if (command && step) {
      return step.choices(picked).flatMap((c) => {
        const hit = match(query, c.label)
        return hit ? [{ key: c.id, command, picked: [...picked, c], label: c.label, hint: c.hint, blocked: c.blocked, marks: hit.marks, group: step.ask, more: picked.length + 1 < command.steps!.length, score: hit.score }] : []
      }).sort((a, b) => (query ? b.score - a.score : 0))
    }
    const whole = (c: Command, group = c.group): Row => ({ key: `${group}${c.id}`, command: c, picked: [], label: c.label, icon: c.icon, keys: c.keys, group, more: !!c.steps?.length })
    if (!query.trim()) return [...recent.map((r) => whole(commands.find((c) => c.id === r)!, 'Recent')), ...commands.filter((c) => !recent.includes(c.id)).map((c) => whole(c))]
    return commands
      .flatMap((c) => {
        const out: (Row & { score: number })[] = []
        const hit = match(query, c.label)
        const alias = hit ?? match(query, `${c.label} ${c.keywords ?? ''}`)
        if (alias) out.push({ ...whole(c, 'Results'), marks: hit?.marks, score: alias.score + 4 })
        /* The same words may already name what the command should act on. */
        else
          for (const choice of c.steps?.[0].choices([]) ?? []) {
            const start = c.label.length + 1
            const both = match(query, `${c.label} ${choice.label}`) ?? match(query, `${c.label} ${choice.label} ${c.keywords ?? ''}`)
            if (both) out.push({ key: c.id + choice.id, command: c, picked: [choice], label: choice.label, prefix: c.label, icon: c.icon, blocked: choice.blocked, marks: both.marks.filter((m) => m >= start).map((m) => m - start), group: 'Results', more: c.steps!.length > 1, score: both.score })
          }
        return out
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
  }, [commands, command, step, picked, query, recent])

  const at = Math.min(active, rows.length - 1)
  const row = rows[at]

  useLayoutEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-row="${at}"]`)
    if (el) setBar({ y: el.offsetTop, h: el.offsetHeight })
  }, [at, rows])
  useEffect(() => {
    if (!result) return
    const t = setTimeout(() => setResult(null), 6000)
    return () => clearTimeout(t)
  }, [result])

  const go = (to: number, slide: boolean) => {
    setGlide(slide)
    setActive(to)
  }
  const reveal = (to: number) => {
    const box = list.current
    const el = box?.querySelector<HTMLElement>(`[data-row="${to}"]`)
    if (!box || !el) return
    /* The first row brings its heading into view too. */
    const top = to === 0 ? 0 : el.offsetTop - 8
    if (top < box.scrollTop) box.scrollTop = top
    else if (el.offsetTop + el.offsetHeight + 8 > box.scrollTop + box.clientHeight) box.scrollTop = el.offsetTop + el.offsetHeight + 8 - box.clientHeight
  }
  const reset = (c: Command | null, p: Choice[]) => {
    setCommand(c)
    setPicked(p)
    setQuery('')
    go(0, false)
    if (list.current) list.current.scrollTop = 0
  }
  const choose = (r: Row | undefined) => {
    if (!r) return
    if (r.blocked) return say(r.blocked)
    if (r.more) {
      setResult(null)
      return reset(r.command, r.picked)
    }
    const out = r.command.run(r.picked)
    setRecent((all) => [r.command.id, ...all.filter((x) => x !== r.command.id)].slice(0, 3))
    setResult(out)
    say(out.done)
    reset(null, [])
    onRan?.(out.done)
  }
  const back = () => (picked.length ? reset(command, picked.slice(0, -1)) : reset(null, []))

  return (
    <Kit>
      <section aria-label="Command menu" className={cn('w-full max-w-[560px] overflow-hidden rounded-2xl bg-surface shadow-2', className)} onClick={(e) => e.target === e.currentTarget && input.current?.focus()}>
        <div className="flex min-h-13 items-center gap-1.5 border-b border-line px-4">
          {!command && <Search aria-hidden className="mr-1 size-4 shrink-0 text-ink-3" />}
          {command && (
            <>
              <Token onClick={() => reset(null, [])}>{command.label}</Token>
              {picked.map((p, i) => <Token key={p.id} onClick={() => reset(command, picked.slice(0, i))}>{p.label}</Token>)}
            </>
          )}
          <input
            ref={input}
            role="combobox"
            aria-expanded
            aria-controls={`${id}-list`}
            aria-activedescendant={row ? `${id}-${at}` : undefined}
            aria-autocomplete="list"
            aria-label={step?.ask ?? 'Search or run a command'}
            placeholder={step?.ask ?? 'Search or run a command'}
            autoFocus={autoFocus}
            spellCheck={false}
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              go(0, false)
              if (list.current) list.current.scrollTop = 0
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              const to = e.key === 'ArrowDown' ? (at + 1) % rows.length : e.key === 'ArrowUp' ? (at - 1 + rows.length) % rows.length : null
              if (to !== null) {
                e.preventDefault()
                if (!rows.length) return
                go(to, !e.repeat && Math.abs(to - at) === 1)
                reveal(to)
              } else if (e.key === 'Enter') {
                e.preventDefault()
                choose(row)
              } else if (e.key === 'Tab' && !e.shiftKey && row?.more && (query || command)) {
                e.preventDefault()
                choose(row)
              } else if (e.key === 'Backspace' && !query && command) {
                e.preventDefault()
                back()
              } else if (e.key === 'Escape' && (query || command)) {
                /* Escape goes back one step before it closes anything. */
                e.preventDefault()
                e.stopPropagation()
                if (query) { setQuery(''); go(0, false) } else back()
              }
            }}
            className="h-13 min-w-24 flex-1 bg-transparent text-[15px] outline-none"
          />
        </div>

        <div ref={list} id={`${id}-list`} role="listbox" aria-label={step?.ask ?? 'Commands'} className="relative h-[308px] overflow-y-auto overscroll-contain px-2 pb-2">
          {row && (
            <motion.div aria-hidden className="absolute inset-x-2 top-0 rounded-lg bg-press" initial={false} animate={{ y: bar.y, height: bar.h }} transition={glide ? { duration: 0.12, ease: 'easeOut' } : { duration: 0 }} />
          )}
          <motion.div key={command ? command.id + picked.length : 'root'} initial={{ opacity: 0, x: command ? 10 : -10 }} animate={{ opacity: 1, x: 0 }} transition={enter}>
            {rows.map((r, i) => {
              const Icon = r.icon
              return (
                <div key={r.key}>
                  {rows[i - 1]?.group !== r.group && <div aria-hidden className="px-2.5 pt-3 pb-1 text-[12px] text-ink-3">{r.group}</div>}
                  <div
                    id={`${id}-${i}`}
                    data-row={i}
                    role="option"
                    aria-selected={i === at}
                    aria-disabled={!!r.blocked || undefined}
                    onPointerMove={() => i !== at && go(i, false)}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => choose(r)}
                    className="relative flex h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5"
                  >
                    {Icon && <Icon aria-hidden className={cn('size-4 shrink-0 transition-colors duration-100', i === at ? 'text-ink' : 'text-ink-3')} />}
                    <span className={cn('min-w-0 truncate', r.blocked ? 'text-ink-3' : 'text-ink')}>
                      {r.prefix && <span className="text-ink-3">{r.prefix} <ChevronRight aria-hidden className="inline size-3.5 -translate-y-px" /> </span>}
                      <Marked text={r.label} marks={query ? r.marks : undefined} />
                    </span>
                    <span className="ml-auto flex shrink-0 items-center gap-2 text-[13px] text-ink-3">
                      {r.blocked ?? r.hint}
                      {r.keys && r.keys.split(' ').map((k) => <kbd key={k} className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-sunken px-1 font-sans text-[11.5px] shadow-[inset_0_0_0_1px_var(--line)]">{k}</kbd>)}
                      {r.more && <ChevronRight aria-hidden className="size-3.5" />}
                    </span>
                  </div>
                </div>
              )
            })}
          </motion.div>
          {!rows.length && (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-center">
              <p className="text-ink-2">Nothing matches “{query}”</p>
              <Button size="sm" onClick={() => { setQuery(''); input.current?.focus() }}>Clear search</Button>
            </div>
          )}
        </div>

        <div className="flex h-11 items-center justify-between gap-3 border-t border-line bg-sunken pr-2 pl-4 text-[13px]">
          <Swap id={result ? `r${result.done}` : 'next'} className="min-w-0 flex-1">
            <span className={cn('block max-w-[430px] truncate', result ? 'text-ink' : 'text-ink-2')}>{result?.done ?? row?.command.sentence(row.picked) ?? 'Try a job, a person or an action'}</span>
          </Swap>
          {result?.undo ? (
            <Button size="sm" variant="ghost" onClick={() => { result.undo!(); setResult(null); say('Undone'); input.current?.focus() }}><Undo2 className="size-3.5" /> Undo</Button>
          ) : (
            <CornerDownLeft aria-hidden className="mr-2 size-3.5 text-ink-3" />
          )}
        </div>
        {region}
      </section>
    </Kit>
  )
}

function Token({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      tabIndex={-1}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={enter}
      onClick={onClick}
      aria-label={`Change ${String(children)}`}
      className="h-7 max-w-44 shrink-0 truncate rounded-md bg-live px-2 text-[13px] font-medium text-live-ink max-sm:max-w-24"
    >
      {children}
    </motion.button>
  )
}

/** Opens the same menu over the page from anywhere with Cmd or Ctrl K. */
export function CommandDialog({ open, onOpenChange, commands }: { open: boolean; onOpenChange: (open: boolean) => void; commands: Command[] }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const change = useRef(onOpenChange)
  const leave = useRef(0)
  useLayoutEffect(() => { change.current = onOpenChange })
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return
      e.preventDefault()
      change.current(!dialog.current?.open)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  useLayoutEffect(() => {
    clearTimeout(leave.current)
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])
  return (
    <dialog
      ref={dialog}
      aria-label="Command menu"
      onClose={() => onOpenChange(false)}
      onClick={(e) => e.target === e.currentTarget && onOpenChange(false)}
      /* It closes itself after running something, unless they stay to undo it or do more. */
      onKeyDownCapture={() => clearTimeout(leave.current)}
      onPointerMove={() => clearTimeout(leave.current)}
      className="pop-dialog mx-auto mt-[14vh] w-[min(560px,calc(100vw-24px))] max-w-none bg-transparent p-0"
    >
      {open && <CommandMenu commands={commands} autoFocus onRan={() => { leave.current = window.setTimeout(() => onOpenChange(false), 1400) }} className="shadow-3" />}
    </dialog>
  )
}
