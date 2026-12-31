'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChevronDown, ClipboardPaste, Mail, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Marked } from './ui/marked'
import { Popover } from './ui/popover'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { plural } from './lib/format'
import { match } from './lib/search'
import { useStill } from './lib/still'

export type Person = { id: string; name: string; email: string; role: string }
type Chip =
  | { key: string; kind: 'person'; id: string }
  | { key: string; kind: 'invite'; email: string }
  | { key: string; kind: 'ask'; text: string; options: string[] }
  | { key: string; kind: 'unknown'; text: string }
type Props = {
  title: string
  label: string
  people: Person[]
  value?: string[]
  /** Called with the people chosen and the emails to invite. */
  onSend?: (ids: string[], emails: string[]) => void
  /** A messy list to try, shown as a note you can paste from. */
  example?: string
}
type Seg = { text: string; chip?: string }
type Ghost = { key: string; text: string; x: number; y: number; to: string }

const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
/* “tomas” finds Tomás. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '')
const find = (q: string, t: string) => match(fold(q), fold(t))
const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(s)
let n = 0
const key = () => `c${++n}`

/**
 * Paste a list from anywhere: an email’s To line, a spreadsheet column, names typed in a chat. You watch the
 * text turn into people. It reads names, emails and “Name <email>”, folds duplicates into the one already there,
 * invites addresses it doesn’t know, and never guesses: when two people could be “Sam”, it asks which.
 */
export function PeopleInput({ title, label, people, value = [], onSend, example }: Props) {
  const [chips, setChips] = useState<Chip[]>(() => value.map((id) => ({ key: key(), kind: 'person', id })))
  const [reading, setReading] = useState<Seg[] | null>(null)
  const [ghosts, setGhosts] = useState<Ghost[]>([])
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [marked, setMarked] = useState<string | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [pulse, setPulse] = useState<string[]>([])
  const box = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const askAnchor = useRef<HTMLElement | null>(null)
  const before = useRef<Map<string, DOMRect> | null>(null)
  const origins = useRef(new Map<string, DOMRect>())
  const timer = useRef(0)
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()
  useEffect(() => () => clearTimeout(timer.current), [])
  /* The field eases to its new height instead of jumping when text turns into chips. */
  const [fieldH, setFieldH] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setFieldH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const byId = new Map(people.map((p) => [p.id, p]))
  const chosen = new Set(chips.flatMap((c) => (c.kind === 'person' ? [c.id] : [])))
  const text = query.trim()
  const found = people
    .flatMap((p) => { const hit = find(text, p.name) ?? find(text, `${p.name} ${p.email}`); return hit && !chosen.has(p.id) ? [{ p, hit }] : [] })
    .sort((a, b) => (text ? b.hit.score - a.hit.score : 0))
    .slice(0, 6)
  const canInvite = isEmail(text) && !people.some((p) => p.email === text.toLowerCase()) && !chips.some((c) => c.kind === 'invite' && c.email === text.toLowerCase())
  const count = found.length + (canInvite ? 1 : 0)
  const at = Math.min(active, Math.max(0, count - 1))

  /* Every change to the chips is animated from where things were to where they are, so nothing jumps. */
  const measure = () => {
    const m = new Map<string, DOMRect>()
    box.current?.querySelectorAll<HTMLElement>('[data-chip]').forEach((el) => m.set(el.dataset.chip!, el.getBoundingClientRect()))
    return m
  }
  const flip = (change: () => void) => { before.current = measure(); change() }
  useLayoutEffect(() => {
    const was = before.current
    if (!was) return
    before.current = null
    const from = origins.current
    origins.current = new Map()
    if (still) return
    let k = 0
    box.current?.querySelectorAll<HTMLElement>('[data-chip]').forEach((el) => {
      const id = el.dataset.chip!
      const now = el.getBoundingClientRect()
      const old = was.get(id)
      if (old) {
        const dx = old.left - now.left, dy = old.top - now.top
        if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: EASE })
        return
      }
      const o = from.get(id)
      const name = el.querySelector<HTMLElement>('[data-name]')?.getBoundingClientRect() ?? now
      const delay = k++ * 45
      if (o) {
        /* A name lifts out of the pasted text: its letters start exactly where they were in the text. */
        const dx = o.left - name.left, dy = o.top - name.top
        el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 520, delay, easing: EASE, fill: 'backwards' })
        el.querySelector('[data-skin]')?.animate([{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: delay + 140, easing: EASE, fill: 'backwards' })
        el.querySelector('[data-x]')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: delay + 300, easing: EASE, fill: 'backwards' })
        el.querySelector('[data-face]')?.animate([{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: delay + 200, easing: EASE, fill: 'backwards' })
      } else {
        el.animate([{ opacity: 0, transform: 'scale(0.92)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE })
      }
    })
  })

  /* Duplicates fly into the chip that’s already there, then that chip gives a small nod. */
  const ghostLayer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ghosts.length) return
    const layer = ghostLayer.current!
    const base = layer.getBoundingClientRect()
    layer.querySelectorAll<HTMLElement>('[data-ghost]:not([data-flying])').forEach((el, i) => {
      el.dataset.flying = ''
      const g = ghosts.find((x) => x.key === el.dataset.ghost)!
      const target = box.current?.querySelector<HTMLElement>(`[data-chip="${g.to}"] [data-name]`)?.getBoundingClientRect()
      const done = () => { setGhosts((all) => all.filter((x) => x.key !== g.key)); setPulse((p) => [...p, g.to]); setTimeout(() => setPulse((p) => p.filter((x) => x !== g.to)), 500) }
      if (!target || still) return done()
      const dx = target.left - base.left - g.x, dy = target.top - base.top - g.y
      el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(0.96)`, opacity: 0.9, offset: 0.8 }, { transform: `translate(${dx}px, ${dy}px) scale(0.9)`, opacity: 0 }], { duration: 640, delay: 260 + i * 60, easing: EASE, fill: 'both' }).onfinish = done
    })
  }, [ghosts, still])

  /** Works out who each piece of a pasted list is. */
  const resolve = (raw: string, have: Chip[]) => {
    const segs: Seg[] = []
    const add: Chip[] = []
    const dupes: { seg: number; to: string }[] = []
    const all = [...have]
    const parts = raw.split(/([,;\n\t]+|\s+and\s+)/i)
    for (const part of parts) {
      if (!part) continue
      if (/^([,;\n\t]+|\s+and\s+)$/i.test(part)) { segs.push({ text: part.replace(/[\n\t]+/g, ' ') }); continue }
      const lead = part.match(/^\s*/)![0], tail = part.match(/\s*$/)![0]
      if (lead) segs.push({ text: lead })
      const piece = part.trim()
      const angled = piece.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/)
      const email = (angled ? angled[2] : isEmail(piece) ? piece : '').toLowerCase()
      const name = angled ? angled[1].trim() : email ? '' : piece
      let chip: Chip
      const byEmail = email && people.find((p) => p.email === email)
      if (byEmail) chip = { key: key(), kind: 'person', id: byEmail.id }
      else if (email) chip = { key: key(), kind: 'invite', email }
      else {
        const exact = people.filter((p) => fold(p.name.toLowerCase()) === fold(name.toLowerCase()))
        const near = exact.length ? exact : people.filter((p) => { const h = find(name, p.name); return h && h.marks[0] === 0 })
        chip = near.length === 1 ? { key: key(), kind: 'person', id: near[0].id } : near.length > 1 ? { key: key(), kind: 'ask', text: name, options: near.map((p) => p.id) } : { key: key(), kind: 'unknown', text: name }
      }
      const twin = all.find((c) => (c.kind === 'person' && chip.kind === 'person' && c.id === chip.id) || (c.kind === 'invite' && chip.kind === 'invite' && c.email === chip.email))
      if (twin) dupes.push({ seg: segs.length, to: twin.key })
      else { all.push(chip); add.push(chip) }
      segs.push({ text: piece, chip: twin ? `dupe-${segs.length}` : chip.key })
      if (tail) segs.push({ text: tail })
    }
    return { segs, add, dupes }
  }

  const paste = (raw: string) => {
    const { segs, add, dupes } = resolve(raw, chips)
    if (add.length + dupes.length < 2 && !raw.match(/[,;\n<]/)) return false
    clearTimeout(timer.current)
    setQuery('')
    setOpen(false)
    setNote('')
    setReading(segs)
    const settle = () => {
      const layer = box.current!
      layer.querySelectorAll<HTMLElement>('[data-seg]').forEach((el) => { const c = el.dataset.seg!; origins.current.set(c, el.getBoundingClientRect()) })
      const base = ghostLayer.current!.getBoundingClientRect()
      const flying = dupes.map((d) => { const r = origins.current.get(`dupe-${d.seg}`)!; return { key: key(), text: segs[d.seg].text, x: r.left - base.left, y: r.top - base.top, to: d.to } })
      flip(() => {
        setReading(null)
        setChips((c) => [...c, ...add])
        setGhosts((g) => [...g, ...flying])
      })
      const known = add.filter((c) => c.kind === 'person').length
      const invites = add.filter((c) => c.kind === 'invite').length
      const asks = add.filter((c): c is Extract<Chip, { kind: 'ask' }> => c.kind === 'ask')
      const unknown = add.filter((c): c is Extract<Chip, { kind: 'unknown' }> => c.kind === 'unknown')
      const said = [
        known && `Added ${plural(known, 'person', 'people')}`,
        invites && (invites === 1 ? `an invite will go to ${(add.find((c) => c.kind === 'invite') as Extract<Chip, { kind: 'invite' }>).email}` : `${invites} new addresses will get an invite`),
        dupes.length && `${plural(dupes.length, 'duplicate')} folded in`,
        ...asks.map((a) => `choose which ${a.text}`),
        unknown.length && `no one called ${unknown.map((u) => u.text).join(' or ')}`,
      ].filter((x): x is string => !!x).map((x) => x.charAt(0).toUpperCase() + x.slice(1))
      const line = said.join('. ') + '.'
      setNote(line)
      say(line)
      input.current?.focus()
    }
    /* Long enough to see the text being read, short enough to never feel like waiting. */
    if (still) settle()
    else timer.current = window.setTimeout(settle, 520 + Math.min(10, segs.length) * 30)
    return true
  }

  const addPerson = (p: Person) => {
    flip(() => setChips((c) => [...c, { key: key(), kind: 'person', id: p.id }]))
    setQuery('')
    setMarked(null)
    setNote('')
    say(`${p.name} added`)
    input.current?.focus()
  }
  const invite = (email: string) => {
    flip(() => setChips((c) => [...c, { key: key(), kind: 'invite', email: email.toLowerCase() }]))
    setQuery('')
    say(`${email} will get an invite`)
  }
  const remove = (c: Chip) => {
    flip(() => setChips((all) => all.filter((x) => x.key !== c.key)))
    setMarked(null)
    if (asking === c.key) setAsking(null)
    say(`${nameOf(c)} removed`)
    input.current?.focus()
  }
  const pick = (c: Chip, p: Person) => {
    flip(() => setChips((all) => (chosen.has(p.id) ? all.filter((x) => x.key !== c.key) : all.map((x) => (x.key === c.key ? { key: c.key, kind: 'person', id: p.id } : x)))))
    setAsking(null)
    setNote((n) => n.replace(`Choose which ${c.kind === 'ask' ? c.text : ''}.`, '').trim())
    say(`${p.name} added`)
    input.current?.focus()
  }
  const nameOf = (c: Chip) => (c.kind === 'person' ? byId.get(c.id)?.name ?? '' : c.kind === 'invite' ? c.email : c.text)

  const ids = chips.flatMap((c) => (c.kind === 'person' ? [c.id] : []))
  const emails = chips.flatMap((c) => (c.kind === 'invite' ? [c.email] : []))
  const open$ = chips.filter((c) => c.kind === 'ask' || c.kind === 'unknown').length
  const ask = chips.find((c) => c.key === asking)

  return (
    <Kit>
      <section ref={root} aria-labelledby={`${id}-t`} className="relative w-full max-w-[520px] rounded-[22px] bg-surface p-6 shadow-2 max-sm:p-5">
        <h3 id={`${id}-t`} className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
        <label htmlFor={`${id}-in`} className="mt-4 block text-[13px] text-ink-2">{label}</label>

        <div className="mt-1.5 overflow-hidden rounded-[14px] shadow-[inset_0_0_0_1px_var(--line-2)] transition-[height,box-shadow] duration-300 ease-[var(--ease-out)] has-[input:focus]:shadow-[inset_0_0_0_1.5px_var(--ink),0_0_0_4px_var(--hover)]" style={{ height: fieldH }}>
        <div
          ref={box}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('button') || e.target === input.current) return
            e.preventDefault()
            input.current?.focus()
            setOpen(true)
          }}
          className="flex min-h-12 cursor-text flex-wrap content-start items-center gap-1.5 p-2"
        >
          {chips.map((c) => {
            const p = c.kind === 'person' ? byId.get(c.id) : undefined
            const tone = c.kind === 'ask' ? 'bg-warn-soft text-warn' : c.kind === 'unknown' ? 'bg-bad-soft text-bad' : c.kind === 'invite' ? 'bg-info-soft text-ink' : 'bg-raised shadow-1'
            return (
              <span key={c.key} data-chip={c.key} className={cn('relative flex h-8 max-w-full items-center rounded-full text-[13px] font-medium', marked === c.key && 'text-surface')}>
                <span data-skin aria-hidden className={cn('absolute inset-0 rounded-full transition-[background-color,box-shadow,scale] duration-200', marked === c.key ? 'bg-ink' : tone, pulse.includes(c.key) && 'scale-[1.06] shadow-[0_0_0_4px_oklch(0.82_0.07_190/0.35)]')} />
                {c.kind === 'ask' ? (
                  <button
                    type="button"
                    ref={(el) => { if (asking === c.key) askAnchor.current = el }}
                    onClick={(e) => { askAnchor.current = e.currentTarget; setAsking(asking === c.key ? null : c.key) }}
                    aria-haspopup="listbox"
                    aria-expanded={asking === c.key}
                    aria-label={`Choose which ${c.text}`}
                    className="relative flex h-8 items-center gap-1.5 rounded-full pr-1 pl-1"
                  >
                    <span data-face className="grid size-6 place-items-center rounded-full bg-warn/15 text-[12px] font-semibold">?</span>
                    <span data-name className="truncate">{c.text}</span>
                    <ChevronDown className="size-3.5 opacity-70" />
                  </button>
                ) : (
                  <span className="relative flex items-center gap-1.5 pl-1">
                    {p ? <span data-face className="flex"><Avatar name={p.name} size={24} /></span> : <span data-face className={cn('grid size-6 place-items-center rounded-full', c.kind === 'invite' ? 'bg-info/15 text-info' : 'bg-bad/15')}>{c.kind === 'invite' ? <Mail className="size-3" /> : <span className="text-[12px] font-semibold">?</span>}</span>}
                    <span data-name className="max-w-[220px] truncate" title={c.kind === 'unknown' ? `No one called ${c.text}. Type their email to invite them.` : undefined}>{nameOf(c)}</span>
                  </span>
                )}
                <button data-x type="button" aria-label={`Remove ${nameOf(c)}`} onClick={() => remove(c)} className={cn('hit relative mr-1 ml-0.5 grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-100', marked === c.key ? 'hover:bg-surface/20' : 'opacity-60 hover:bg-press hover:opacity-100')}>
                  <X className="size-3.5" />
                </button>
              </span>
            )
          })}

          {reading ? (
            <span aria-hidden className="min-w-0 basis-full px-1.5 py-1 leading-6 text-ink">
              {reading.map((s, i) => s.chip
                ? <span key={i} data-seg={s.chip} className="read-seg rounded-[4px] [box-decoration-break:clone]" style={{ animationDelay: `${i * 30}ms` }}>{s.text}</span>
                : <span key={i} className="text-ink-3">{s.text}</span>)}
            </span>
          ) : (
            <input
              ref={input}
              id={`${id}-in`}
              role="combobox"
              aria-expanded={open && count > 0}
              aria-controls={`${id}-list`}
              aria-activedescendant={open && count ? `${id}-o${at}` : undefined}
              aria-autocomplete="list"
              aria-describedby={`${id}-note`}
              autoComplete="off"
              spellCheck={false}
              placeholder={chips.length ? 'Add more' : 'Names or emails'}
              value={query}
              onChange={(e) => {
                const v = e.target.value
                /* A comma or semicolon finishes what you typed, the same as pasting it. */
                if (/[,;]\s*$/.test(v) && v.replace(/[,;]\s*$/, '').trim()) {
                  const t = v.replace(/[,;]\s*$/, '').trim()
                  if (!paste(`${t},`)) { const hit = found[0]; if (hit && find(t, hit.p.name)) addPerson(hit.p); else if (isEmail(t)) invite(t); else setQuery(v) }
                  return
                }
                setQuery(v); setActive(0); setOpen(true); setMarked(null)
              }}
              onFocus={() => setOpen(true)}
              onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); setMarked(null) }}
              onPaste={(e) => { if (paste(e.clipboardData.getData('text'))) e.preventDefault() }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  if (!open) return setOpen(true)
                  if (count) setActive((at + (e.key === 'ArrowDown' ? 1 : -1) + count) % count)
                } else if (e.key === 'Enter' && open && count && text) {
                  e.preventDefault()
                  if (at < found.length) addPerson(found[at].p)
                  else invite(text)
                } else if (e.key === 'Backspace' && !query && chips.length) {
                  e.preventDefault()
                  const last = chips.at(-1)!
                  if (marked === last.key) remove(last)
                  else { setMarked(last.key); say(`Press Backspace again to remove ${nameOf(last)}`) }
                } else if (e.key === 'Escape' && marked) { e.preventDefault(); setMarked(null) }
              }}
              className="h-8 min-w-28 flex-1 bg-transparent px-1.5 outline-none"
            />
          )}
        </div>
        </div>

        <p id={`${id}-note`} className="mt-2.5 min-h-5 text-[13px] text-pretty text-ink-2">
          {note || (open$ ? 'Some names need a look before you send.' : 'Paste a list from anywhere. It works out who’s who.')}
        </p>

        {example && (
          <div className="mt-5 rounded-2xl bg-sunken p-4 shadow-[inset_0_0_0_1px_var(--line)]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] text-ink-3">Copied from an email</span>
              <Button size="sm" onClick={() => { input.current?.focus(); paste(example) }} disabled={!!reading}><ClipboardPaste className="size-3.5" /> Paste this</Button>
            </div>
            <p className="mt-2 text-[13px] leading-[21px] break-words text-ink-2 select-all">{example}</p>
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="nums text-[13px] text-ink-3">{ids.length + emails.length ? `${plural(ids.length + emails.length, 'person', 'people')}${emails.length ? `, ${emails.length} new` : ''}` : 'No one yet'}</span>
          <Button variant="solid" disabled={!ids.length && !emails.length} onClick={() => onSend?.(ids, emails)}>{open$ ? 'Send to the rest' : 'Send invites'}</Button>
        </div>

        <div ref={ghostLayer} aria-hidden className="pointer-events-none absolute inset-0">
          {ghosts.map((g) => <span key={g.key} data-ghost={g.key} className="absolute rounded-[4px] bg-[color-mix(in_oklab,var(--surface),oklch(0.78_0.09_190)_38%)] text-[14px] leading-6 whitespace-nowrap text-ink" style={{ left: g.x, top: g.y }}>{g.text}</span>)}
        </div>

        <Popover anchor={box} open={open && !reading && count > 0 && !!text} onClose={() => setOpen(false)} match className="overflow-hidden">
          <div id={`${id}-list`} role="listbox" aria-label={label} className="p-1.5" onPointerDown={(e) => e.preventDefault()}>
            {found.map(({ p, hit }, i) => (
              <div key={p.id} id={`${id}-o${i}`} role="option" aria-selected={i === at} onPointerMove={() => setActive(i)} onClick={() => addPerson(p)} className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-lg px-2', i === at && 'bg-press')}>
                <Avatar name={p.name} size={30} />
                <span className="min-w-0 flex-1 leading-[18px]">
                  <span className="block truncate"><Marked text={p.name} marks={hit.marks.filter((m) => m < p.name.length)} /></span>
                  <span className="block truncate text-[12.5px] text-ink-3">{p.role} · {p.email}</span>
                </span>
              </div>
            ))}
            {canInvite && (
              <div id={`${id}-o${found.length}`} role="option" aria-selected={at === found.length} onPointerMove={() => setActive(found.length)} onClick={() => invite(text)} className={cn('flex h-12 cursor-pointer items-center gap-3 rounded-lg px-2', at === found.length && 'bg-press')}>
                <span className="grid size-[30px] place-items-center rounded-full bg-info-soft text-info"><Mail className="size-3.5" /></span>
                <span className="truncate">Invite <b className="font-semibold">{text}</b></span>
              </div>
            )}
          </div>
        </Popover>

        <Popover anchor={askAnchor} open={!!ask && ask.kind === 'ask'} onClose={() => setAsking(null)} gap={8}>
          {ask?.kind === 'ask' && (
            <div role="listbox" aria-label={`Which ${ask.text}?`} className="w-[260px] p-1.5" onKeyDown={(e) => {
              if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
              e.preventDefault()
              const opts = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')]
              const i = opts.indexOf(document.activeElement as HTMLElement)
              opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus()
            }}>
              <p className="px-2 pt-1 pb-1.5 text-[12.5px] text-ink-3">Which {ask.text}?</p>
              {ask.options.map((o, i) => { const p = byId.get(o)!; return (
                <button key={o} type="button" role="option" aria-selected={false} autoFocus={i === 0} onClick={() => pick(ask, p)} className="flex h-12 w-full items-center gap-3 rounded-lg px-2 text-left hover:bg-press focus-visible:bg-press focus-visible:outline-none">
                  <Avatar name={p.name} size={30} />
                  <span className="min-w-0 flex-1 leading-[18px]"><span className="block truncate">{p.name}</span><span className="block truncate text-[12.5px] text-ink-3">{p.role}</span></span>
                  {chosen.has(p.id) && <span className="text-[12px] text-ink-3">Already in</span>}
                </button>
              ) })}
            </div>
          )}
        </Popover>
        {region}
      </section>
      {/* The pasted text is read left to right before it turns into people. */}
      <style>{`.isle .read-seg{animation:ip-read .5s cubic-bezier(.32,.72,0,1) both}@keyframes ip-read{0%{background:transparent}40%{background:color-mix(in oklab, var(--surface), oklch(0.78 0.09 190) 38%)}100%{background:color-mix(in oklab, var(--surface), oklch(0.78 0.09 190) 24%)}}@media (prefers-reduced-motion:reduce){.isle .read-seg{animation:none}}`}</style>
    </Kit>
  )
}
