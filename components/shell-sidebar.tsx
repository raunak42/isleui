'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, AnimatePresence, motion, useMotionTemplate, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { Check, ChevronsUpDown, PanelLeft, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Avatar } from './ui/avatar'
import { Kit } from './ui/kit'
import { Popover } from './ui/popover'
import { RollingNumber } from './ui/rolling-number'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { ease, enter, exit } from './lib/motion'
import { useStill } from './lib/still'

export type ShellItem = {
  id: string
  label: string
  /** An icon, or leave it out and give a hue for a colored dot, as projects have. */
  icon?: LucideIcon
  hue?: number
  count?: number
  /** The count is waiting on you, so it gets the coral. */
  yours?: boolean
}
export type ShellGroup = { label?: string; items: ShellItem[] }
export type Workspace = { id: string; name: string; /** 0–360. The sidebar takes a whisper of it. */ hue: number; note?: string; groups: ShellGroup[] }
type Props = {
  workspaces: Workspace[]
  workspace: string
  onWorkspace: (id: string) => void
  active: string
  onActive: (id: string) => void
  user: { name: string; note?: string }
  /** Sits at the right of the top bar. */
  actions?: ReactNode
  children: ReactNode
  defaultCollapsed?: boolean
  className?: string
}

const RAIL = 60
const OPEN = 244
const MIN = 200
const MAX = 300
/* Narrower than this and the sidebar floats over the page instead of pushing it. */
const NARROW = 640
const glide = { type: 'spring', visualDuration: 0.34, bounce: 0 } as const

/* One hue, two lightnesses, so dark mode is designed rather than inverted. */
const wash = (h: number) => `light-dark(oklch(0.962 0.016 ${h}), oklch(0.178 0.012 ${h}))`
const tile = (h: number) => ({ background: `light-dark(oklch(0.87 0.065 ${h}), oklch(0.4 0.065 ${h}))`, color: `light-dark(oklch(0.33 0.07 ${h}), oklch(0.94 0.035 ${h}))` })
const dot = (h: number) => `light-dark(oklch(0.72 0.1 ${h}), oklch(0.74 0.1 ${h}))`
const initials = (name: string) => name.replace(/&/g, '').split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
const yoursIn = (w: Workspace) => w.groups.flatMap((g) => g.items).reduce((n, i) => n + (i.yours ? i.count ?? 0 : 0), 0)

/**
 * The frame of an app: workspaces, places and how much is waiting in each.
 * Collapsing is one spring that everything follows. Labels fade, icons stay exactly where they were, and each count
 * slides along with the closing edge until it lands on its icon as a badge. Drag the edge and it follows your hand.
 * Switching workspace spreads the new color out from the switcher like ink in water, and the counts and projects
 * change as it reaches them.
 */
export function ShellSidebar({ workspaces, workspace, onWorkspace, active, onActive, user, actions, children, defaultCollapsed, className }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const switcher = useRef<HTMLButtonElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [collapsed, setCollapsed] = useState(!!defaultCollapsed)
  const [width, setWidth] = useState(OPEN)
  const [menu, setMenu] = useState(false)
  const [tip, setTip] = useState<{ item: ShellItem; y: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  /* For a moment after switching, changes arrive in a wave behind the spreading color. */
  const [wave, setWave] = useState(false)
  const w = useMotionValue(defaultCollapsed ? RAIL : OPEN)
  const run = useRef<AnimationPlaybackControls | null>(null)
  const still = useStill()
  const id = useId()
  const [say, region] = useAnnouncer()

  const ws = workspaces.find((x) => x.id === workspace) ?? workspaces[0]
  const items = ws.groups.flatMap((g) => g.items)
  const here = items.find((i) => i.id === active)
  const lastWs = useRef(workspace)
  useEffect(() => {
    if (lastWs.current === workspace) return
    lastWs.current = workspace
    setWave(true)
    const t = setTimeout(() => setWave(false), 1400)
    return () => clearTimeout(t)
  }, [workspace])
  const elsewhere = workspaces.filter((x) => x.id !== ws.id).reduce((n, x) => n + yoursIn(x), 0)

  /* Measured before the first paint, so a phone never sees the wide layout for a frame. */
  useLayoutEffect(() => {
    const el = root.current!
    const fit = (width: number) => {
      const n = width < NARROW
      setNarrow((was) => {
        if (n && !was) { setCollapsed(true); run.current?.stop(); w.jump(RAIL) }
        return n
      })
    }
    fit(el.clientWidth)
    const seen = new ResizeObserver(([e]) => fit(e.contentRect.width))
    seen.observe(el)
    return () => seen.disconnect()
  }, [w])

  const go = (to: number) => {
    run.current?.stop()
    run.current = animate(w, to, still ? { duration: 0 } : glide)
  }
  const toggle = useRef<HTMLButtonElement>(null)
  const fold = (shut: boolean) => {
    setCollapsed(shut)
    setTip(null)
    go(shut ? RAIL : width)
    say(shut ? 'Sidebar collapsed' : 'Sidebar open')
    /* Floating over the page, the page goes inert, so focus moves into the sidebar and comes back when it closes. */
    if (narrow) requestAnimationFrame(() => (shut ? toggle.current : root.current?.querySelector<HTMLElement>('aside [aria-current="page"], aside [data-place]'))?.focus())
  }
  const pick = (item: ShellItem) => {
    onActive(item.id)
    if (narrow && !collapsed) fold(true)
  }
  const switchTo = (next: Workspace) => {
    setMenu(false)
    if (next.id === ws.id) return
    onWorkspace(next.id)
    say(`${next.name}. ${yoursIn(next) ? `${yoursIn(next)} waiting on you` : 'Nothing waiting on you'}`)
    requestAnimationFrame(() => switcher.current?.focus())
  }

  /* The edge follows your hand. Let go narrow and it closes, anywhere else and it stays that wide. */
  const drag = useRef<{ x: number; w: number; moved: boolean } | null>(null)
  const edge = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return
      run.current?.stop()
      drag.current = { x: e.clientX, w: w.get(), moved: false }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current
      if (!d) return
      const to = d.w + e.clientX - d.x
      if (!d.moved && Math.abs(to - d.w) < 3) return
      if (!d.moved) { d.moved = true; setDragging(true); setTip(null) }
      /* Past either end it gives a little, less the further you go. */
      const past = to > MAX ? to - MAX : to < RAIL ? RAIL - to : 0
      const give = (past * 24) / (past + 60)
      w.set(to > MAX ? MAX + give : to < RAIL ? RAIL - give : to)
    },
    onPointerUp: () => {
      const d = drag.current
      drag.current = null
      setDragging(false)
      if (!d) return
      if (!d.moved) return
      const at = w.get()
      if (at < (collapsed ? RAIL + 50 : 150)) { setCollapsed(true); go(RAIL); if (!collapsed) say('Sidebar collapsed') }
      else {
        const keep = clamp(at, MIN, MAX)
        setWidth(keep)
        setCollapsed(false)
        go(keep)
        if (collapsed) say('Sidebar open')
      }
    },
  }

  const keys = (e: React.KeyboardEvent) => {
    const typing = (e.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')
    if (e.key === '[' && !typing && !e.metaKey && !e.ctrlKey) { e.preventDefault(); fold(!collapsed) }
    if (e.key === 'Escape' && narrow && !collapsed && !e.defaultPrevented) { e.preventDefault(); fold(true) }
    const n = Number(e.key)
    if ((e.metaKey || e.ctrlKey) && n >= 1 && n <= workspaces.length && !e.shiftKey) { e.preventDefault(); switchTo(workspaces[n - 1]) }
  }
  /* Up and down walk the places, the way a list should. */
  const walk = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-place]')]
    const at = all.indexOf(document.activeElement as HTMLElement)
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : clamp(at + (e.key === 'ArrowDown' ? 1 : -1), 0, all.length - 1)
    e.preventDefault()
    all[to]?.focus()
  }

  const open = useTransform(w, [RAIL, RAIL + 120], [0, 1], { clamp: true })
  const words = useTransform(w, [RAIL + 56, RAIL + 140], [0, 1], { clamp: true })
  const marker = useTransform(words, (v) => 1 - v)
  const floating = narrow && !collapsed
  const scrim = useTransform(w, [RAIL, OPEN], [0, 0.28])

  return (
    <Kit>
      <div
        ref={root}
        onKeyDown={keys}
        className={cn('relative flex w-full overflow-clip rounded-2xl bg-bg text-[13px] shadow-2', className)}
        style={{ ['--wash' as string]: wash(ws.hue) }}
      >
        {/* Holds the sidebar's place. On a phone it stays a rail, and the open sidebar floats over the page. */}
        <motion.div aria-hidden className="shrink-0" style={{ width: narrow ? RAIL : w }} />

        <motion.aside
          aria-label="Sidebar"
          style={{ width: w }}
          className={cn('absolute inset-y-0 left-0 z-20 flex flex-col', floating && 'shadow-3')}
          onPointerLeave={() => setTip(null)}
        >
          <Wash hue={ws.hue} still={still} />

          <div className="relative flex h-[60px] shrink-0 items-center overflow-x-clip px-2">
            <button
              ref={switcher}
              type="button"
              aria-haspopup="menu"
              aria-expanded={menu}
              aria-label={`Workspace: ${ws.name}. Switch workspace`}
              onClick={() => setMenu((m) => !m)}
              className={cn('press group flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl pr-2 pl-2 text-left [--press-to:0.98] hover:bg-hover', menu && 'bg-hover')}
            >
              <span className="relative grid size-7 shrink-0 place-items-center">
                <Swap id={ws.id} align="center" className="size-7">
                  <span className="grid size-7 place-items-center rounded-[9px] text-[11.5px] font-semibold tracking-[0.01em] shadow-[inset_0_0_0_1px_oklch(0_0_0/0.06)]" style={tile(ws.hue)}>{initials(ws.name)}</span>
                </Swap>
                {/* Something is waiting for you in another workspace. */}
                <AnimatePresence>
                  {elsewhere > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1, transition: enter }}
                      exit={{ scale: 0, transition: exit }}
                      className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-live shadow-[0_0_0_2px_var(--wash)]"
                    />
                  )}
                </AnimatePresence>
              </span>
              <motion.span style={{ opacity: words }} className="min-w-0 flex-1">
                <Swap id={ws.id} className="grid-cols-[minmax(0,1fr)] [&>span]:max-w-full [&>span]:min-w-0">
                  <span className="block truncate text-[14px] leading-5 font-semibold tracking-[-0.01em]">{ws.name}</span>
                  {ws.note && <span className="block truncate text-[12px] leading-4 text-ink-3">{ws.note}</span>}
                </Swap>
              </motion.span>
              <motion.span style={{ opacity: words }} className="shrink-0 text-ink-3 transition-colors group-hover:text-ink-2">
                <ChevronsUpDown className="size-3.5" />
              </motion.span>
            </button>
          </div>

          <nav aria-label="Places" onKeyDown={walk} className="relative min-h-0 flex-1 overflow-x-clip overflow-y-auto pt-1 pb-3 [scrollbar-width:none]">
            {ws.groups.map((g, gi) => {
              const before = ws.groups.slice(0, gi).reduce((n, x) => n + x.items.length + (x.label ? 1 : 0), 0)
              return (
                <div key={g.label ?? gi} className={cn(gi > 0 && 'mt-3')} role="group" aria-labelledby={g.label ? `${id}-g${gi}` : undefined}>
                  {g.label && (
                    <div className="relative flex h-7 items-center px-[22px]">
                      <motion.span id={`${id}-g${gi}`} style={{ opacity: words }} className="truncate text-[12px] font-medium text-ink-3">{g.label}</motion.span>
                      {/* Collapsed, the heading becomes a short rest so the groups still read as groups. */}
                      <motion.span aria-hidden style={{ opacity: marker }} className="absolute left-[22px] h-[2px] w-4 rounded-full bg-line-2" />
                    </div>
                  )}
                  <ul className="space-y-px px-3">
                    <AnimatePresence initial={false} mode="popLayout">
                      {g.items.map((item, i) => (
                        <Place
                          key={item.id}
                          item={item}
                          current={item.id === active}
                          wave={wave ? (before + i + (g.label ? 1 : 0)) * 0.05 : 0}
                          open={open}
                          words={words}
                          collapsed={collapsed && !dragging}
                          still={still}
                          onPick={() => pick(item)}
                          onTip={(y) => setTip(collapsed && !dragging && y !== null ? { item, y } : null)}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                </div>
              )
            })}
          </nav>

          <div className="relative flex h-14 shrink-0 items-center gap-2.5 overflow-x-clip px-4">
            <Avatar name={user.name} size={28} />
            <motion.span style={{ opacity: words }} className="min-w-0 flex-1">
              <span className="block truncate text-[13px] leading-[18px] font-medium">{user.name}</span>
              {user.note && <span className="block truncate text-[12px] leading-4 text-ink-3">{user.note}</span>}
            </motion.span>
          </div>

          {/* The edge. Drag it to set the width, or past the rail to close. Double-click to toggle. */}
          <div
            aria-hidden
            {...edge}
            onDoubleClick={() => fold(!collapsed)}
            className={cn('group/edge absolute inset-y-0 -right-1.5 z-10 w-3 touch-none', dragging ? 'cursor-grabbing' : 'cursor-grab')}
          >
            <span className={cn('absolute top-1/2 left-1/2 h-10 w-[3px] -translate-1/2 rounded-full transition-[opacity,height,background-color] duration-150', dragging ? 'h-14 bg-ink-3 opacity-100' : 'bg-line-2 opacity-0 group-hover/edge:opacity-100')} />
          </div>
        </motion.aside>

        {/* On a phone the open sidebar dims the page behind it. Pressing the page closes it. */}
        {narrow && <motion.div aria-hidden onClick={() => fold(true)} style={{ opacity: scrim, pointerEvents: floating ? 'auto' : 'none' }} className="absolute inset-0 z-10 bg-[oklch(0.2_0.018_245)]" />}

        <section data-page aria-labelledby={`${id}-title`} inert={floating} className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-clip rounded-xl bg-surface shadow-1">
          <header className="flex h-12 shrink-0 items-center gap-2 pr-3 pl-2">
            <button
              ref={toggle}
              type="button"
              onClick={() => fold(!collapsed)}
              aria-label={collapsed ? 'Open sidebar' : 'Collapse sidebar'}
              aria-keyshortcuts="["
              title={`${collapsed ? 'Open' : 'Collapse'} sidebar  [`}
              className="press hit grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink"
            >
              <PanelLeft className="size-4" />
            </button>
            <h2 id={`${id}-title`} className="min-w-0 flex-1 text-[14px] font-semibold tracking-[-0.01em]">
              <Swap id={`${ws.id}:${active}`}><span className="block truncate">{here?.label ?? ''}</span></Swap>
            </h2>
            {actions}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </section>

        <AnimatePresence>
          {tip && (
            <motion.div
              key="tip"
              role="tooltip"
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0, transition: enter }}
              exit={{ opacity: 0, transition: exit }}
              style={{ top: tip.y }}
              className="pointer-events-none absolute left-[58px] z-30 flex -translate-y-1/2 items-center gap-2 rounded-lg bg-ink py-1.5 pr-2.5 pl-2.5 text-[12.5px] font-medium whitespace-nowrap text-surface shadow-2"
            >
              {tip.item.label}
              {!!tip.item.count && <span className={cn('nums', tip.item.yours ? 'text-live' : 'opacity-60')}>{tip.item.count}</span>}
            </motion.div>
          )}
        </AnimatePresence>

        <Popover anchor={switcher} open={menu} onClose={() => setMenu(false)} gap={4} className="w-[264px] p-1.5">
          <Switcher workspaces={workspaces} current={ws.id} onPick={switchTo} />
        </Popover>
        {region}
      </div>
    </Kit>
  )
}

/** One place in the sidebar. Its count rides the closing edge and lands on the icon as a badge. */
function Place({ item, current, wave, open, words, collapsed, still, onPick, onTip }: {
  item: ShellItem; current: boolean; wave: number; open: MotionValue<number>; words: MotionValue<number>; collapsed: boolean; still: boolean; onPick: () => void; onTip: (y: number | null) => void
}) {
  const Icon = item.icon
  const count = useLater(item.count ?? 0, still ? 0 : wave * 1000)
  const bump = useBump(count)
  /* Open: right-aligned, at the middle of the row. Closed: a badge on the icon's corner. */
  const x = useTransform(open, [0, 1], [item.yours ? 7 : 9, 0])
  const y = useTransform(open, [0, 1], [item.yours ? -8 : -3, 0])
  const scale = useTransform(open, [0, 1], [item.yours ? 0.84 : 1, 1])
  const figure = useTransform(open, [0.35, 0.9], [0, 1])
  const pip = useTransform(open, [0, 0.4], [1, 0])
  const ring = useTransform(open, [0, 0.6], [1, 0])
  const halo = useMotionTemplate`0 0 0 calc(2px * ${ring}) var(--wash)`
  const show = count > 0
  /* A project's dot is already its color, so collapsed it doesn't wear a second one. */
  const pipless = !item.icon && !item.yours

  const tell = (e: React.SyntheticEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const box = e.currentTarget.closest('.isle > div')?.getBoundingClientRect()
    onTip(box ? r.top + r.height / 2 - box.top : null)
  }

  return (
    <motion.li
      initial={{ opacity: 0, y: 3 }}
      animate={{ opacity: 1, y: 0, transition: { ...enter, duration: 0.24, delay: still ? 0 : wave } }}
      exit={{ opacity: 0, transition: exit }}
      className="relative"
    >
      <button
        type="button"
        data-place
        aria-current={current ? 'page' : undefined}
        aria-label={`${item.label}${show ? `, ${count}${item.yours ? ' waiting on you' : ''}` : ''}`}
        onClick={onPick}
        onPointerEnter={collapsed ? tell : undefined}
        onPointerLeave={() => onTip(null)}
        onFocus={collapsed ? tell : undefined}
        onBlur={() => onTip(null)}
        className={cn(
          'press relative flex h-9 w-full items-center gap-3 overflow-clip rounded-[10px] pr-2 pl-[10px] text-left [--press-to:0.97]',
          'transition-[background-color,box-shadow,color] duration-150',
          current ? 'bg-surface text-ink shadow-1' : 'text-ink-2 hover:bg-hover hover:text-ink',
        )}
      >
        <span className="grid size-4 shrink-0 place-items-center">
          {Icon ? <Icon className="size-4" strokeWidth={current ? 2.2 : 1.9} /> : <span className="size-2.5 rounded-full shadow-[inset_0_0_0_1px_oklch(0_0_0/0.08)]" style={{ background: dot(item.hue ?? 200) }} />}
        </span>
        <motion.span style={{ opacity: words }} className={cn('min-w-0 flex-1 truncate', current && 'font-medium')}>{item.label}</motion.span>
        {/* Keeps the label clear of the count, which floats so it can travel. */}
        {show && <span aria-hidden className="w-6 shrink-0" />}
      </button>

      <AnimatePresence initial={false}>
        {show && (
          <motion.span
            key="count"
            aria-hidden
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: enter }}
            exit={{ opacity: 0, scale: 0.6, transition: exit }}
            className="pointer-events-none absolute top-1/2 right-2 -mt-[9px] h-[18px]"
          >
            <motion.span style={{ x, y, scale }} className="relative block h-full">
              {item.yours ? (
                <motion.span
                  style={{ boxShadow: halo }}
                  className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-live px-[5px] text-[11px] leading-none font-semibold text-live-ink"
                >
                  <RollingNumber value={String(count)} />
                </motion.span>
              ) : (
                <span className="relative flex h-[18px] min-w-[18px] items-center justify-end">
                  <motion.span style={{ opacity: figure }} className="text-[12px] leading-none text-ink-3">
                    <RollingNumber value={String(count)} />
                  </motion.span>
                  {/* Collapsed, a plain count is just a quiet dot. The number is in the tooltip. */}
                  {!pipless && <motion.span style={{ opacity: pip, boxShadow: halo }} className="absolute top-[3px] right-[5px] size-[7px] rounded-full bg-ink-2" />}
                </span>
              )}
              {/* A ring spreads from the count when it goes up, like a drop landing. */}
              <AnimatePresence>
                {bump > 0 && !still && (
                  <motion.span
                    key={bump}
                    initial={{ opacity: 0.55, scale: 1 }}
                    animate={{ opacity: 0, scale: 2.1, transition: { duration: 0.9, ease } }}
                    exit={{ opacity: 0 }}
                    className={cn('absolute top-1/2 right-0 -mt-[9px] size-[18px] rounded-full', item.yours ? 'bg-live' : 'bg-ink-3/40')}
                  />
                )}
              </AnimatePresence>
            </motion.span>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.li>
  )
}

/** The workspace list. Each one says what's waiting there for you. */
function Switcher({ workspaces, current, onPick }: { workspaces: Workspace[]; current: string; onPick: (w: Workspace) => void }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { list.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus() }, [])
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return (
    <div
      ref={list}
      role="menu"
      aria-label="Workspaces"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        const all = [...list.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
        const at = all.indexOf(document.activeElement as HTMLElement)
        all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      }}
    >
      <p className="px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-ink-3">Workspaces</p>
      {workspaces.map((x, i) => {
        const n = yoursIn(x)
        const on = x.id === current
        return (
          <button
            key={x.id}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            onClick={() => onPick(x)}
            className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-offset-[-2px] hover:bg-hover focus-visible:bg-hover"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-[10px] text-[12px] font-semibold shadow-[inset_0_0_0_1px_oklch(0_0_0/0.06)]" style={tile(x.hue)}>{initials(x.name)}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] leading-5 font-medium">{x.name}</span>
              <span className="nums block truncate text-[12px] leading-4 text-ink-3">
                {n ? <><span className="text-live-ink dark:text-live">{n} waiting on you</span>{x.note && ` · ${x.note}`}</> : x.note ?? 'All caught up'}
              </span>
            </span>
            {on ? <Check className="size-4 shrink-0 text-ink" strokeWidth={2.2} /> : i < 9 && <kbd className="nums shrink-0 font-sans text-[11.5px] text-ink-3">{mac ? '⌘' : 'Ctrl '}{i + 1}</kbd>}
          </button>
        )
      })}
    </div>
  )
}

/**
 * The sidebar's color. A new workspace's color spreads from the switcher with a soft edge, over the old one.
 * Switch again halfway and a fresh drop starts on top, so it never jumps.
 */
function Wash({ hue, still }: { hue: number; still: boolean }) {
  const [base, setBase] = useState(hue)
  const [drops, setDrops] = useState<{ key: number; hue: number }[]>([])
  const last = useRef(hue)
  const n = useRef(0)
  useEffect(() => {
    if (hue === last.current) return
    last.current = hue
    if (still) { setBase(hue); setDrops([]); return }
    setDrops((d) => [...d, { key: ++n.current, hue }])
  }, [hue, still])
  return (
    <div aria-hidden className="absolute inset-0 overflow-clip">
      <div className="absolute inset-0 transition-[background-color] duration-200" style={{ background: wash(base) }} />
      {drops.map((d) => (
        <Drop key={d.key} hue={d.hue} onDone={() => { setBase(d.hue); setDrops((all) => all.filter((x) => x.key > d.key)) }} />
      ))}
    </div>
  )
}

function Drop({ hue, onDone }: { hue: number; onDone: () => void }) {
  const r = useMotionValue(0)
  const soft = useTransform(r, (v) => v + 40 + v * 0.35)
  const mask = useMotionTemplate`radial-gradient(circle at 30px 30px, #000 ${r}px, transparent ${soft}px)`
  /* A faint brighter rim travels with the edge, the way ink is darkest where it is still spreading. */
  const rim = useMotionTemplate`radial-gradient(circle at 30px 30px, transparent ${r}px, light-dark(oklch(0.9 0.05 ${hue} / 0.55), oklch(0.3 0.04 ${hue} / 0.6)) calc(${r}px + 14px), transparent ${soft}px)`
  const done = useRef(onDone)
  useLayoutEffect(() => { done.current = onDone })
  useEffect(() => {
    const a = animate(r, 820, { duration: 1.5, ease: [0.22, 0.45, 0.3, 1], onComplete: () => done.current() })
    return () => a.stop()
  }, [r])
  return (
    <>
      <motion.div className="absolute inset-0" style={{ background: wash(hue), maskImage: mask, WebkitMaskImage: mask }} />
      <motion.div className="absolute inset-0" style={{ background: rim }} />
    </>
  )
}

/** Holds a value back for a moment, so a change can arrive when the color reaches it. */
function useLater<T>(value: T, ms: number) {
  const [shown, setShown] = useState(value)
  useEffect(() => {
    if (!ms) { setShown(value); return }
    const t = setTimeout(() => setShown(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return ms ? shown : value
}

/** Counts up each time the number grows, so a ring can spread from it. */
function useBump(n: number) {
  const [bump, setBump] = useState(0)
  const was = useRef(n)
  useEffect(() => {
    if (n > was.current) setBump((b) => b + 1)
    was.current = n
  }, [n])
  return bump
}

