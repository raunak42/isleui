'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronDown, Lock, Mail, Minus, Plus, X } from 'lucide-react'
import { AnimatePresence, animate, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Popover } from './ui/popover'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { apart, meant } from './lib/email'
import { money, plural } from './lib/format'
import { exit, fold } from './lib/motion'
import { useStill } from './lib/still'

export type Ability = { id: string; text: string }
export type Role = { id: string; label: string; blurb: string; can: string[] }
export type Member = { id: string; name: string; email: string; role: string; you?: boolean }
export type Invite = { email: string; role: string; sent: string }
type Props = {
  team: string
  abilities: Ability[]
  /** Most powerful first. */
  roles: Role[]
  members: Member[]
  invites?: Invite[]
  /** Cents a month for each extra seat, and how many paid seats are empty now. */
  seat?: { price: number; spare: number; from: string }
  /** Anything else a change of role sets off for this person, in plain words. */
  sideEffects?: (member: Member, from: Role, to: Role) => string[]
  /** Return why it couldn’t, or nothing. */
  invite?: (emails: string[], role: string) => Promise<string | void>
  changeRole?: (id: string, role: string) => Promise<string | void>
  /** */
  cancelInvite?: (email: string) => Promise<string | void>
  onRemove?: (member: Member) => void
}
type Chip = { email: string; state: 'new' | 'member' | 'invited' | 'typo' | 'bad'; fix?: string }

const EMAIL = /[^\s<>,;:"'()[\]]+@[^\s<>,;:"'()[\]]+/g
const valid = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)
const domainOf = (e: string) => e.slice(e.lastIndexOf('@') + 1).toLowerCase()
/** “nuno.alves@…” reads as Nuno Alves, so the seat it takes gets their initials. */
const nameOf = (e: string) => e.slice(0, e.indexOf('@')).split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || e

/**
 * Who’s in, what each role can actually do, and what changes when you move someone.
 * Paste a whole list of addresses and it sorts them: new, already here, already invited, or probably a typo.
 */
export function SettingsTeam({ team, abilities, roles, members: start, invites: sent = [], seat, sideEffects, invite, changeRole, cancelInvite, onRemove }: Props) {
  const [members, setMembers] = useState(start)
  const [invites, setInvites] = useState(sent)
  const [chips, setChips] = useState<Chip[]>([])
  const [text, setText] = useState('')
  const [role, setRole] = useState(roles[Math.min(2, roles.length - 1)].id)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [moving, setMoving] = useState<{ id: string; to: string } | null>(null)
  const [peek, setPeek] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [spare, setSpare] = useState(seat?.spare ?? 0)
  const root = useRef<HTMLElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const id = useId()
  const [say, region] = useAnnouncer()
  const roleOf = (r: string) => roles.find((x) => x.id === r)!

  const sort = (email: string, taken: Chip[]): Chip | null => {
    const e = email.replace(/^mailto:/i, '').replace(/[.,;]+$/, '').toLowerCase()
    if (taken.some((c) => c.email === e)) return null
    if (members.some((m) => m.email.toLowerCase() === e)) return { email: e, state: 'member' }
    if (invites.some((i) => i.email.toLowerCase() === e)) return { email: e, state: 'invited' }
    if (!valid(e)) return { email: e, state: 'bad' }
    /* The likeliest slip is in your own team’s address, so check against the ones already here before the big mail providers. */
    const d = domainOf(e), ours = [...new Set([...members, ...invites].map((x) => domainOf(x.email)))]
    const close = ours.includes(d) ? undefined : ours.find((k) => apart(d, k) <= (k.length >= 8 ? 2 : 1))
    if (close) return { email: e, state: 'typo', fix: `${e.slice(0, e.lastIndexOf('@'))}@${close}` }
    const better = meant(e)
    return better ? { email: e, state: 'typo', fix: `${better.before}@${better.domain}` } : { email: e, state: 'new' }
  }
  const add = (raw: string) => {
    /* “Ana Pires <ana@casalume.pt>; leo@…” and one address a line both work. A piece with no address in it is kept, so it can say so. */
    const found = raw.split(/[,;\n]+/).flatMap((part) => part.match(EMAIL) ?? (part.trim() ? [part.trim()] : []))
    if (!found.length) return
    const next = [...chips]
    let dupes = 0
    for (const f of found) { const c = sort(f, next); if (c) next.push(c); else dupes++ }
    setChips(next); setText('')
    const fresh = next.length - chips.length, odd = next.slice(chips.length).filter((c) => c.state !== 'new').length
    setNote(dupes ? `${plural(dupes, 'repeat')} left out.` : '')
    say(`${plural(fresh, 'address', 'addresses')} added${odd ? `, ${odd} to look at` : ''}`)
  }
  const fix = (c: Chip) => setChips((all) => all.map((x) => (x === c ? sort(c.fix!, all.filter((y) => y !== c)) ?? x : x)))
  const drop = (c: Chip) => { setChips((all) => all.filter((x) => x !== c)); field.current?.focus() }

  const going = chips.filter((c) => c.state === 'new')
  const extra = seat ? Math.max(0, going.length - spare) : 0
  const send = async () => {
    if (!going.length || busy) return
    setBusy(true)
    const no = await (invite?.(going.map((c) => c.email), role) ?? Promise.resolve()).catch(() => 'We couldn’t send them. Nothing was sent.')
    setBusy(false)
    if (no) { setNote(no); say(no); return }
    setInvites((all) => [...going.map((c) => ({ email: c.email, role, sent: 'Just now' })), ...all])
    setSpare((s) => Math.max(0, s - going.length))
    setChips((all) => all.filter((c) => c.state !== 'new'))
    setNote('')
    say(`${plural(going.length, 'invite')} sent`)
  }
  const confirmMove = async () => {
    if (!moving || busy) return
    setBusy(true)
    const no = await (changeRole?.(moving.id, moving.to) ?? Promise.resolve()).catch(() => 'We couldn’t change it. Nothing has changed.')
    setBusy(false)
    if (no) { setNote(no); say(no); return }
    const m = members.find((x) => x.id === moving.id)!
    setMembers((all) => all.map((x) => (x.id === moving.id ? { ...x, role: moving.to } : x)))
    setMoving(null)
    say(`${m.name} is now ${roleOf(moving.to).label.toLowerCase()}`)
  }
  const owners = members.filter((m) => m.role === roles[0].id).length

  return (
    <Kit>
      <section ref={root} aria-label="Team" className="w-full max-w-[640px] rounded-2xl bg-surface text-[14px] shadow-1">
        <header className="flex items-baseline justify-between gap-3 px-5 pt-5 pb-4 max-sm:px-4 max-sm:pt-4">
          <div className="min-w-0">
            <h3 className="text-[19px] leading-7 font-semibold tracking-[-0.015em] max-sm:text-[17px] max-sm:leading-6">Team</h3>
            <p className="mt-0.5 text-[13px] text-ink-2">Everyone in {team}, and what they can do.</p>
          </div>
          <span className="shrink-0 text-[13px] text-ink-2 nums">{plural(members.length, 'person', 'people')}{invites.length ? ` · ${invites.length} invited` : ''}</span>
        </header>
        {seat && <Seats members={members} invites={invites} going={going.map((c) => c.email)} spare={spare} price={seat.price} root={root} />}

        {/* Invite */}
        <div className="border-t border-line px-5 py-4 max-sm:px-4">
          <label htmlFor={`${id}-in`} className="font-medium">Invite people</label>
          <div
            onClick={() => field.current?.focus()}
            className="mt-2 flex min-h-11 cursor-text flex-wrap items-center gap-1.5 rounded-xl bg-surface px-2 py-1.5 shadow-[inset_0_0_0_1px_var(--line-2)] transition-shadow duration-150 focus-within:shadow-[inset_0_0_0_2px_var(--ink)]"
          >
            <AnimatePresence initial={false}>
              {chips.map((c) => <Tag key={c.email} chip={c} onFix={() => fix(c)} onDrop={() => drop(c)} face={!!seat && c.state === 'new'} />)}
            </AnimatePresence>
            <input
              ref={field}
              id={`${id}-in`}
              value={text}
              type="email"
              multiple
              autoComplete="off"
              spellCheck={false}
              placeholder={chips.length ? '' : 'Paste or type email addresses'}
              aria-describedby={`${id}-sum`}
              onChange={(e) => { const v = e.target.value; if (/[\s,;]$/.test(v) && v.trim()) add(v); else setText(v) }}
              onPaste={(e) => { e.preventDefault(); add(text + ' ' + e.clipboardData.getData('text')) }}
              onFocus={() => setFocused(true)}
              onBlur={() => { setFocused(false); if (text.trim()) add(text) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text); else void send() }
                if (e.key === 'Backspace' && !text && chips.length) { e.preventDefault(); drop(chips[chips.length - 1]) }
              }}
              /* Once there are chips the box only needs room to type when you’re typing, so it never leaves an empty line under them. */
              className={cn('h-7 bg-transparent text-[14px] outline-none max-sm:text-[16px]', !chips.length ? 'min-w-[180px] flex-1 px-1.5 max-sm:min-w-[140px]' : focused || text ? 'min-w-[72px] flex-1 px-1.5' : 'w-0 min-w-0 flex-none p-0')}
            />
          </div>
          <div className="mt-3 flex items-center gap-3 max-sm:flex-col max-sm:items-stretch">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 text-[13px] text-ink-2 max-sm:flex-col max-sm:items-start max-sm:gap-1.5">
              <span id={`${id}-as`} className="shrink-0">Invite as</span>
              <Segments roles={roles} value={role} onChange={setRole} onPeek={setPeek} labelledBy={`${id}-as`} />
            </div>
            <Button variant="solid" aria-disabled={!going.length || busy || undefined} onClick={send} className={cn(!going.length && 'opacity-45 hover:bg-ink')}>
              <Swap id={busy && !moving ? 'b' : String(going.length)} align="center">{busy && !moving ? 'Sending' : going.length ? `Invite ${plural(going.length, 'person', 'people')}` : 'Invite'}</Swap>
            </Button>
          </div>
          <p id={`${id}-sum`} className="mt-2 min-h-5 text-[13px] text-pretty text-ink-2">
            <Swap id={`${note}-${going.length}-${extra}-${role}`}>
              <span>
                {note ? <span className="text-ink-2">{note} </span> : null}
                {going.length && seat
                  ? extra ? <>{going.length - extra ? `${going.length - extra} fill${going.length - extra === 1 ? 's' : ''} an empty seat, ` : ''}{plural(extra, 'new seat')} add{extra === 1 ? 's' : ''} <b className="font-medium text-ink nums">{money(extra * seat.price, { cents: false })} a month</b> from {seat.from}.</> : <>Uses {going.length === 1 ? 'an empty seat' : `${going.length} of your ${seat.spare} empty seats`}. Nothing extra to pay.</>
                  : !note ? 'Paste a whole list. Repeats and people already here are sorted out for you.' : null}
              </span>
            </Swap>
          </p>
          <Abilities abilities={abilities} role={roleOf(peek ?? role)} />
        </div>

        {/* People */}
        <div className="border-t border-line px-5 pt-3 pb-2 max-sm:px-4">
          <h4 className="text-[12px] font-medium text-ink-3">People</h4>
          <ul className="mt-1">
            {members.map((m) => {
              const asking = moving?.id === m.id
              const last = m.role === roles[0].id && owners === 1
              return (
                <li key={m.id} className="border-line [&+&]:border-t">
                  <div className="flex items-center gap-3 py-2.5">
                    <Avatar name={m.name} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{m.name}{m.you && <span className="font-normal text-ink-3"> (you)</span>}</p>
                      <p className="truncate text-[13px] text-ink-2">{m.email}</p>
                    </div>
                    <RolePick
                      roles={roles}
                      value={asking ? moving.to : m.role}
                      label={`Role for ${m.name}`}
                      locked={last ? 'Someone else has to be an owner first' : undefined}
                      onChange={(to) => setMoving(to === m.role ? null : { id: m.id, to })}
                      quiet
                    />
                    {onRemove && !last && !m.you && <button type="button" aria-label={`Remove ${m.name}`} title={`Remove ${m.name}`} onClick={() => onRemove(m)} className="press hit -mr-1.5 grid size-7 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><X className="size-3.5" strokeWidth={2.25} /></button>}
                  </div>
                  <AnimatePresence initial={false}>
                    {asking && (
                      <Fold key="move" bleed>
                        <Change member={m} from={roleOf(m.role)} to={roleOf(moving.to)} abilities={abilities} extra={sideEffects?.(m, roleOf(m.role), roleOf(moving.to)) ?? []} busy={busy} onYes={confirmMove} onNo={() => setMoving(null)} />
                      </Fold>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </div>

        {invites.length > 0 && (
          <div className="border-t border-line px-5 pt-3 pb-2 max-sm:px-4">
            <h4 className="text-[12px] font-medium text-ink-3">Invited</h4>
            <ul className="mt-1">
              <AnimatePresence initial={false}>
                {invites.map((v) => (
                  <motion.li
                    key={v.email}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...fold, delay: 0.05 } } }}
                    exit={{ height: 0, opacity: 0, transition: { height: fold, opacity: exit } }}
                    className="-mx-3 overflow-clip px-3"
                  >
                    <div className="flex items-center gap-3 py-2">
                      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]"><Mail className="size-3.5" strokeWidth={2} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate">{v.email}</p>
                        <p className="text-[13px] text-ink-2">{roleOf(v.role).label} · {v.sent === 'Just now' ? 'sent just now' : `sent ${v.sent.toLowerCase()}`}</p>
                      </div>
                      <Button size="sm" variant="ghost" className="-mr-2" aria-label={`Cancel the invite to ${v.email}`} onClick={async () => { const no = await (cancelInvite?.(v.email) ?? Promise.resolve()).catch(() => 'We couldn’t cancel it. Try again.'); if (no) { setNote(no); say(no); return } setInvites((all) => all.filter((x) => x !== v)); setSpare((s) => s + 1); say(`Invite to ${v.email} canceled`) }}>Cancel</Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}
        {region}
      </section>
    </Kit>
  )
}

/**
 * The seats you pay for, laid out like a bench. Everyone here has one, an invite holds one, and anyone you’re about
 * to invite flies up out of the box into a free seat, or onto a new one that says what it adds to the bill.
 */
function Seats({ members, invites, going, spare, price, root }: { members: Member[]; invites: Invite[]; going: string[]; spare: number; price: number; root: React.RefObject<HTMLElement | null> }) {
  const empty = Math.max(0, spare - going.length)
  const taken = members.length + invites.length + going.length
  const total = members.length + invites.length + Math.max(spare, going.length)
  const added = Math.max(0, going.length - spare)
  const tail = empty ? `, ${empty} free` : added ? `, ${added} new` : ''
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pb-5 max-sm:px-4 max-sm:pb-4">
      <ul aria-label="Seats" className="flex max-w-full flex-wrap items-center gap-1.5 rounded-[24px] bg-sunken p-1.5 shadow-[inset_0_1px_3px_oklch(0_0_0/0.07),inset_0_0_0_1px_var(--line)] max-sm:gap-1 max-sm:rounded-[20px] max-sm:p-1">
        <AnimatePresence initial={false} mode="popLayout">
          {members.map((m) => <Seat key={m.email} label={m.name}><Avatar name={m.name} size={36} className="max-sm:!size-8" /></Seat>)}
          {invites.map((v) => <Seat key={v.email} label={`${v.email}, invited`} kind="invited" name={nameOf(v.email)} />)}
          {going.map((e, i) => <Seat key={e} label={`${e}, not sent yet${i >= spare ? `, adds ${money(price, { cents: false })} a month` : ''}`} kind="going" name={nameOf(e)} from={e} root={root} order={i} price={i >= spare ? money(price, { cents: false }) : undefined} />)}
          {Array.from({ length: empty }, (_, i) => <Seat key={`empty-${i}`} label="Empty seat" kind="empty" />)}
        </AnimatePresence>
      </ul>
      <p className="text-[13px] text-ink-2">
        <span aria-hidden><RollingNumber value={String(taken)} className="font-medium text-ink" /> of <RollingNumber value={String(total)} /> seats{tail}</span>
        <span className="sr-only">{taken} of {total} seats{tail}</span>
      </p>
    </div>
  )
}

function Seat({ label, kind, name, from, root, order = 0, price, children }: { label: string; kind?: 'invited' | 'going' | 'empty'; name?: string; from?: string; root?: React.RefObject<HTMLElement | null>; order?: number; price?: string; children?: ReactNode }) {
  const face = useRef<HTMLSpanElement>(null)
  const still = useStill()
  /* Starts where its chip is and flies up to the bench, so you see who’s taking which seat. */
  useLayoutEffect(() => {
    if (kind !== 'going' || still || !face.current) return
    const src = root?.current?.querySelector(`[data-face="${CSS.escape(from!)}"]`)?.getBoundingClientRect(), me = face.current.getBoundingClientRect()
    if (!src) { void animate(face.current, { scale: [0.6, 1], opacity: [0, 1] }, { type: 'spring', visualDuration: 0.4, bounce: 0.3 }); return }
    void animate(face.current, { x: [src.left + src.width / 2 - (me.left + me.width / 2), 0], y: [src.top + src.height / 2 - (me.top + me.height / 2), 0], scale: [src.width / me.width, 1] }, { type: 'spring', visualDuration: 0.6, bounce: 0.22, delay: order * 0.07 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <motion.li
      layout={still ? false : 'position'}
      aria-label={label}
      initial={kind === 'going' ? false : { opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6, transition: exit }}
      transition={{ type: 'spring', visualDuration: 0.35, bounce: 0.2 }}
      className="relative grid size-9 shrink-0 place-items-center max-sm:size-8"
    >
      {kind === 'empty' ? <span aria-hidden className="size-full rounded-full border-[1.5px] border-dashed border-ink-3/35" />
        : kind ? (
          <span ref={face} aria-hidden className={cn('grid place-items-center rounded-full transition-shadow duration-300', kind === 'going' && 'size-9 shadow-[inset_0_0_0_2px_var(--live-line)] max-sm:size-8')}>
            <Avatar name={name!} size={kind === 'going' ? 28 : 36} inactive={kind === 'invited'} className={kind === 'going' ? 'max-sm:!size-6' : 'max-sm:!size-8'} />
          </span>
        ) : children}
      {kind === 'invited' && <span aria-hidden className="absolute -right-0.5 -bottom-0.5 grid size-4 animate-appear place-items-center rounded-full bg-surface text-ink-2 shadow-1"><Mail className="size-2.5" strokeWidth={2.25} /></span>}
      {price && <span aria-hidden className="absolute -bottom-2 left-1/2 -translate-x-1/2 animate-appear rounded-full bg-live px-1 text-[10px] leading-[14px] font-semibold whitespace-nowrap text-live-ink nums shadow-[0_0_0_2px_var(--sunken)]">+{price}</span>}
    </motion.li>
  )
}

/** One pasted address, sorted. Anything that isn’t a plain new person says why, and offers the fix when there is one. */
function Tag({ chip, onFix, onDrop, face }: { chip: Chip; onFix: () => void; onDrop: () => void; face?: boolean }) {
  const why = chip.state === 'member' ? 'Already here' : chip.state === 'invited' ? 'Already invited' : chip.state === 'bad' ? 'Not an address' : null
  return (
    <motion.span
      layout="position"
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.16 } }}
      exit={{ opacity: 0, scale: 0.94, transition: exit }}
      className={cn('inline-flex h-7 max-w-full min-w-0 items-center gap-1 rounded-lg pr-0.5 pl-2 text-[13px]',
        chip.state === 'new' ? 'bg-sunken shadow-[inset_0_0_0_1px_var(--line)]' : chip.state === 'typo' ? 'bg-warn-soft text-ink' : chip.state === 'bad' ? 'bg-bad-soft text-bad' : 'bg-sunken text-ink-3')}
    >
      {face && <span data-face={chip.email} className="-ml-1 grid"><Avatar name={nameOf(chip.email)} size={20} /></span>}
      <span className={cn('min-w-0 truncate', (chip.state === 'member' || chip.state === 'invited') && 'line-through decoration-ink-3/60')}>{chip.email}</span>
      {why && <span className="shrink-0 text-[12px] text-ink-3 max-sm:hidden">{why}</span>}
      {chip.state === 'typo' && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onFix() }} className="press shrink-0 rounded-md px-1.5 text-[12px] font-medium text-warn underline decoration-warn/40 underline-offset-2 hover:bg-hover">
          {chip.fix!.split('@')[1]}?
        </button>
      )}
      <button type="button" aria-label={`Remove ${chip.email}`} onClick={(e) => { e.stopPropagation(); onDrop() }} className="press hit grid size-6 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink">
        <X className="size-3" strokeWidth={2.5} />
      </button>
    </motion.span>
  )
}

/** The roles side by side. Point at one and the list below shows what it can do, before you pick it. */
function Segments({ roles, value, onChange, onPeek, labelledBy }: { roles: Role[]; value: string; onChange: (r: string) => void; onPeek: (r: string | null) => void; labelledBy: string }) {
  const group = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={group}
      role="radiogroup"
      aria-labelledby={labelledBy}
      onPointerLeave={() => onPeek(null)}
      onKeyDown={(e) => {
        const by = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
        if (!by) return
        e.preventDefault()
        const i = roles.findIndex((r) => r.id === value), next = roles[(i + by + roles.length) % roles.length]
        onChange(next.id)
        group.current?.querySelector<HTMLElement>(`[data-role="${next.id}"]`)?.focus()
      }}
      className="flex rounded-[10px] bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]"
    >
      {roles.map((r) => {
        const on = r.id === value
        return (
          <button
            key={r.id}
            type="button"
            role="radio"
            data-role={r.id}
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            title={r.blurb}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onPeek(r.id)}
            onClick={() => { onChange(r.id); onPeek(null) }}
            className="relative h-7 rounded-lg px-2.5 text-[13px] font-medium"
          >
            {on && <motion.span layoutId={`${labelledBy}-pill`} transition={{ type: 'spring', visualDuration: 0.22, bounce: 0 }} className="absolute inset-0 rounded-lg bg-raised shadow-1" />}
            <span className={cn('relative transition-colors duration-150', on ? 'text-ink' : 'text-ink-2 hover:text-ink')}>{r.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** A role, chosen from a short list where each one says in a line what it means. */
function RolePick({ roles, value, onChange, label, locked, quiet, onPeek }: { roles: Role[]; value: string; onChange: (r: string) => void; label: string; locked?: string; quiet?: boolean; onPeek?: (r: string | null) => void }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const current = roles.find((r) => r.id === value)!
  useEffect(() => { if (open) list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus() }, [open])
  const close = () => { setOpen(false); onPeek?.(null); button.current?.focus() }
  if (locked) return <span title={locked} className="flex h-7 shrink-0 items-center gap-1 pr-1.5 pl-2 text-[13px] font-medium text-ink-2 max-sm:-mr-1.5 sm:-mr-1.5">{current.label}<Lock className="size-3 text-ink-3" strokeWidth={2.25} aria-hidden /><span className="sr-only">. {locked}</span></span>
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className={cn('press flex h-7 shrink-0 items-center gap-1 rounded-md pr-1.5 pl-2 text-[13px] font-medium', quiet ? '-mr-1.5 text-ink-2 hover:bg-hover hover:text-ink' : 'bg-raised text-ink shadow-1 hover:bg-[color-mix(in_oklab,var(--raised),var(--ink)_4%)]', open && 'bg-hover text-ink')}
      >
        {current.label}<ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} strokeWidth={2.25} />
      </button>
      <Popover anchor={button} open={open} onClose={close} align={quiet ? 'end' : 'start'} className="w-[260px] p-1">
        <div
          ref={list}
          role="menu"
          aria-label={label}
          onKeyDown={(e) => {
            const items = [...list.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')], i = items.indexOf(document.activeElement as HTMLElement)
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus() }
            if (e.key === 'Tab') close()
          }}
        >
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitemradio"
              aria-checked={r.id === value}
              onPointerEnter={() => onPeek?.(r.id)}
              onFocus={() => onPeek?.(r.id)}
              onClick={() => { onChange(r.id); setOpen(false); onPeek?.(null); button.current?.focus() }}
              className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left outline-none hover:bg-hover focus-visible:bg-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-medium">{r.label}</span>
                <span className="block text-[12.5px] leading-[17px] text-pretty text-ink-2">{r.blurb}</span>
              </span>
              <Check className={cn('mt-0.5 size-3.5 shrink-0', r.id === value ? 'opacity-100' : 'opacity-0')} strokeWidth={2.75} aria-hidden />
            </button>
          ))}
        </div>
      </Popover>
    </>
  )
}

/** What the chosen role can do, all of it, so nobody has to guess from a name like “Member”. */
function Abilities({ abilities, role }: { abilities: Ability[]; role: Role }) {
  return (
    <div className="mt-3 rounded-xl bg-sunken px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--line)]">
      <p className="text-[12.5px] text-ink-2"><Swap id={role.id}><span><b className="font-medium text-ink">{role.label}s</b> can</span></Swap></p>
      <p className="sr-only" aria-live="polite">{role.label}s can {abilities.filter((a) => role.can.includes(a.id)).map((a) => a.text.toLowerCase()).join(', ')}</p>
      <ul className="mt-1.5 grid gap-x-4 gap-y-1 sm:grid-flow-col sm:grid-cols-2" style={{ gridTemplateRows: `repeat(${Math.ceil(abilities.length / 2)}, auto)` }}>
        {abilities.map((a) => {
          const yes = role.can.includes(a.id)
          return (
            <li key={a.id} className={cn('flex items-start gap-2 text-[13px] leading-[19px] transition-colors duration-200', yes ? 'text-ink' : 'text-ink-3')}>
              <span aria-hidden className={cn('mt-[3px] grid size-[13px] shrink-0 place-items-center rounded-full transition-colors duration-200', yes ? 'bg-ink text-surface' : 'shadow-[inset_0_0_0_1.25px_var(--line-2)]')}>
                <Check className={cn('size-2 transition-opacity duration-200', yes ? 'opacity-100' : 'opacity-0')} strokeWidth={4} />
              </span>
              <span><span className="sr-only">{yes ? 'Can ' : 'Can’t '}</span>{a.text}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** A change of role, spelled out: what they gain, what they lose, and anything else it sets off. */
function Change({ member, from, to, abilities, extra, busy, onYes, onNo }: { member: Member; from: Role; to: Role; abilities: Ability[]; extra: string[]; busy: boolean; onYes: () => void; onNo: () => void }) {
  const gain = abilities.filter((a) => to.can.includes(a.id) && !from.can.includes(a.id))
  const lose = abilities.filter((a) => from.can.includes(a.id) && !to.can.includes(a.id))
  const first = member.name.split(' ')[0]
  const go = useRef<HTMLButtonElement>(null)
  useEffect(() => { go.current?.focus({ preventScroll: true }) }, [to.id])
  const line = (sign: 'gain' | 'lose', text: ReactNode, key: string) => (
    <li key={key} className="flex items-start gap-2 text-[13px] leading-[19px]">
      <span aria-hidden className={cn('mt-0.5 grid size-[15px] shrink-0 place-items-center rounded-full', sign === 'gain' ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')}>
        {sign === 'gain' ? <Plus className="size-2.5" strokeWidth={3.5} /> : <Minus className="size-2.5" strokeWidth={3.5} />}
      </span>
      <span className="min-w-0 text-pretty"><span className="sr-only">{sign === 'gain' ? 'Will be able to ' : 'Won’t be able to '}</span>{text}</span>
    </li>
  )
  return (
    <div
      role="group"
      aria-label={`Change ${member.name} to ${to.label}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onNo() } }}
      className="mb-3 rounded-xl bg-sunken p-3.5 shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <p className="text-[13px] text-pretty"><span className="font-medium">{first} goes from {from.label.toLowerCase()} to {to.label.toLowerCase()}.</span> <span className="text-ink-2">It happens the next time they load a page.</span></p>
      {(gain.length > 0 || lose.length > 0 || extra.length > 0) && (
        <ul className="mt-2.5 space-y-1">
          {gain.map((a) => line('gain', a.text, a.id))}
          {lose.map((a) => line('lose', a.text, a.id))}
          {extra.map((t, i) => (
            <li key={`x${i}`} className="flex items-start gap-2 text-[13px] leading-[19px] text-ink-2">
              <span aria-hidden className="mt-[7px] ml-[5px] size-[5px] shrink-0 rounded-full bg-ink-3" />
              <span className="ml-[3px] min-w-0 text-pretty">{t}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex justify-end gap-1.5">
        <Button size="sm" variant="ghost" onClick={onNo}>Cancel</Button>
        <Button ref={go} size="sm" variant="solid" onClick={onYes}><Swap id={busy ? 'b' : 'y'} align="center">{busy ? 'Changing' : `Make ${first} ${to.label.toLowerCase()}`}</Swap></Button>
      </div>
    </div>
  )
}
