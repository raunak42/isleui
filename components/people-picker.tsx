'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Marked } from './ui/marked'
import { Popover } from './ui/popover'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { plural } from './lib/format'
import { exit, move } from './lib/motion'
import { match } from './lib/search'

export type Person = { id: string; name: string; role: string; /** Why they can’t be added right now. */ busy?: string; invited?: boolean }
type Props = {
  label: string
  people: Person[]
  value: string[]
  onChange: (ids: string[]) => void
  /** Leave out to only allow people who already exist. */
  onInvite?: (email: string) => Person
  max?: number
}
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)

/** Paste a list of names and it sorts out who’s who. */
export function PeoplePicker({ label, people, value, onChange, onInvite, max = Infinity }: Props) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  /* The person Backspace would remove next. Asking first stops one key too many from deleting someone. */
  const [marked, setMarked] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()

  const chosen = value.flatMap((v) => people.find((p) => p.id === v) ?? [])
  const text = query.trim()
  const found = people
    .flatMap((p) => { const hit = match(text, p.name) ?? match(text, `${p.name} ${p.role}`); return hit ? [{ person: p, hit }] : [] })
    .sort((a, b) => (text ? b.hit.score - a.hit.score : 0))
  const canInvite = !!onInvite && isEmail(text) && !people.some((p) => p.name.toLowerCase() === text.toLowerCase())
  const count = found.length + (canInvite ? 1 : 0)
  const at = Math.min(active, count - 1)

  const toggle = (p: Person, keepText = false) => {
    if (value.includes(p.id)) {
      onChange(value.filter((v) => v !== p.id))
      say(`${p.name} removed`)
    } else if (p.busy) return setNote(`${p.name} can’t be added. ${p.busy}`)
    else if (value.length >= max) return setNote(`That’s the limit of ${plural(max, 'person', 'people')}`)
    else {
      onChange([...value, p.id])
      say(`${p.name} added`)
    }
    setNote(null)
    setMarked(null)
    if (!keepText) setQuery('')
    input.current?.focus()
  }
  const invite = () => {
    if (value.length >= max) return setNote(`That’s the limit of ${plural(max, 'person', 'people')}`)
    const p = onInvite!(text)
    onChange([...value, p.id])
    say(`${text} invited`)
    setQuery('')
    setNote(null)
  }
  const paste = (raw: string) => {
    const names = raw.split(/[,;\n\t]+/).map((s) => s.trim()).filter(Boolean)
    if (names.length < 2) return false
    const ids: string[] = []
    const missed: string[] = []
    for (const n of names) {
      const exact = people.filter((p) => p.name.toLowerCase() === n.toLowerCase())
      const near = exact.length ? exact : people.filter((p) => match(n, p.name))
      /* Two possible people is a guess, and guesses don't get added. */
      if (near.length === 1 && !near[0].busy) ids.push(near[0].id)
      else if (onInvite && isEmail(n)) ids.push(onInvite(n).id)
      else missed.push(n)
    }
    const next = [...new Set([...value, ...ids])].slice(0, max)
    const added = next.length - value.length
    const over = new Set([...value, ...ids]).size - next.length
    onChange(next)
    setQuery('')
    setNote(`${added} added${missed.length ? `. Couldn’t add ${missed.join(', ')}` : ''}${over ? `. ${over} over the limit of ${max}` : ''}`)
    say(`${added} added`)
    return true
  }

  return (
    <Kit>
      <section aria-label={label} className="w-full max-w-[460px] rounded-2xl bg-surface p-5 shadow-1">
        <div className="flex justify-between">
          <label htmlFor={`${id}-input`} className="font-medium">{label}</label>
          {max < Infinity && <span className="nums text-[13px] text-ink-3">{value.length} of {max}</span>}
        </div>
        <div
          ref={box}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button') || e.target === input.current) return
            e.preventDefault()
            input.current?.focus()
            setOpen(true)
          }}
          className="mt-2 flex min-h-11 cursor-text flex-wrap items-center gap-1.5 rounded-xl bg-surface p-1.5 shadow-[inset_0_0_0_1px_var(--line-2)] transition-shadow duration-100 has-[input:focus]:shadow-[inset_0_0_0_1.5px_var(--ink)]"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {chosen.map((p) => (
              <motion.span
                key={p.id}
                layout="position"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: exit }}
                transition={move}
                className={cn('flex h-8 max-w-full items-center gap-1.5 rounded-full py-1 pr-1 pl-1 text-[13px] font-medium transition-[background-color,box-shadow] duration-100', marked === p.id ? 'bg-ink text-surface' : 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]')}
              >
                <Avatar name={p.name} size={24} inactive={p.invited} />
                <span className="truncate">{p.name}</span>
                <button type="button" aria-label={`Remove ${p.name}`} onClick={() => toggle(p, true)} className={cn('hit grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-100', marked === p.id ? 'hover:bg-surface/20' : 'text-ink-3 hover:bg-press hover:text-ink')}>
                  <X className="size-3.5" />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
          <input
            ref={input}
            id={`${id}-input`}
            role="combobox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-activedescendant={open && count ? `${id}-${at}` : undefined}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            placeholder={chosen.length ? '' : onInvite ? 'Name or email' : 'Name'}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); setOpen(true); setMarked(null); setNote(null) }}
            onClick={() => setOpen(true)}
            onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); setMarked(null) }}
            onPaste={(e) => paste(e.clipboardData.getData('text')) && e.preventDefault()}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault()
                if (!open) return setOpen(true)
                if (!count) return
                const to = (at + (e.key === 'ArrowDown' ? 1 : -1) + count) % count
                setActive(to)
                document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: 'nearest' })
              } else if (e.key === 'Enter' && open && count) {
                e.preventDefault()
                if (at < found.length) toggle(found[at].person)
                else invite()
              } else if (e.key === 'Backspace' && !query && chosen.length) {
                e.preventDefault()
                const last = chosen.at(-1)!
                if (marked === last.id) toggle(last)
                else { setMarked(last.id); say(`Press Backspace again to remove ${last.name}`) }
              } else if (e.key === 'Escape' && marked) { e.preventDefault(); setMarked(null) }
            }}
            className={cn('h-8 flex-1 bg-transparent px-1.5 outline-none', query || !chosen.length ? 'min-w-24' : 'min-w-6')}
          />
        </div>
        <p className={cn('mt-2 min-h-5 text-[13px] text-pretty', note ? 'text-ink' : 'text-ink-3')} role={note ? 'alert' : undefined}>
          {note ?? (chosen.length ? 'They’ll be told when you save.' : onInvite ? 'Paste a list to add several at once.' : ' ')}
        </p>

        <Popover anchor={box} open={open} onClose={() => setOpen(false)} match className="overflow-hidden">
          <div id={`${id}-list`} role="listbox" aria-multiselectable aria-label={label} className="max-h-72 overflow-y-auto overscroll-contain p-1.5" onPointerDown={(e) => e.preventDefault()}>
            {found.map(({ person: p, hit }, i) => {
              const on = value.includes(p.id)
              return (
                <div
                  key={p.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={on}
                  aria-disabled={(!on && !!p.busy) || undefined}
                  onPointerMove={() => i !== at && setActive(i)}
                  onClick={() => toggle(p, !text)}
                  className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-lg px-2', i === at && 'bg-press')}
                >
                  <Avatar name={p.name} size={30} inactive={!on && !!p.busy} />
                  <span className="min-w-0 flex-1 leading-[18px]">
                    <span className={cn('block truncate', p.busy && !on && 'text-ink-3')}><Marked text={p.name} marks={hit.marks.filter((m) => m < p.name.length)} /></span>
                    <span className="block truncate text-[12.5px] text-ink-3">{(!on && p.busy) || p.role}</span>
                  </span>
                  <Check aria-hidden className={cn('mr-1 size-4 transition-[opacity,scale] duration-150 ease-out', on ? 'opacity-100' : 'scale-75 opacity-0')} />
                </div>
              )
            })}
            {canInvite && (
              <div id={`${id}-${found.length}`} role="option" aria-selected={false} onPointerMove={() => setActive(found.length)} onClick={invite} className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-lg px-2', at === found.length && 'bg-press')}>
                <span className="grid size-[30px] place-items-center rounded-full shadow-[inset_0_0_0_1.5px_var(--line-2)]"><Plus className="size-3.5" /></span>
                <span className="truncate">Invite <b className="font-semibold">{text}</b></span>
              </div>
            )}
            {note && <p className="mt-1 border-t border-line px-2.5 pt-2.5 pb-1.5 text-[13px]">{note}</p>}
            {!count && <p className="px-3 py-5 text-center text-ink-2">No one called “{text}”{onInvite && '. Type their full email to invite them'}</p>}
          </div>
        </Popover>
        {region}
      </section>
    </Kit>
  )
}
