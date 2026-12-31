'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ChevronRight, FileImage, FileSpreadsheet, FileText, MoreHorizontal } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Popover } from './ui/popover'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { clamp } from './lib/format'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type FileItem = { id: string; name: string; kind: 'pdf' | 'image' | 'sheet'; size: string; edited: string }
export type Folder = { id: string; name: string; /** 0–360, for its little folder. */ hue?: number; folders?: Folder[]; files?: FileItem[] }
type Props = {
  root: Folder
  /** Folder ids from the root's first child down to where you start. */
  start?: string[]
  onOpen?: (path: Folder[]) => void
  className?: string
}

const folderColor = (h = 220) => ({
  back: `light-dark(oklch(0.86 0.06 ${h}), oklch(0.42 0.06 ${h}))`,
  front: `light-dark(oklch(0.92 0.045 ${h}), oklch(0.5 0.06 ${h}))`,
})
const walk = (root: Folder, ids: string[]) => {
  const out = [root]
  for (const id of ids) {
    const next = out.at(-1)!.folders?.find((f) => f.id === id)
    if (!next) break
    out.push(next)
  }
  return out
}
const items = (f: Folder) => (f.folders?.length ?? 0) + (f.files?.length ?? 0)
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

/**
 * Where you are, as a path you can travel. Press anywhere on it and slide: it opens out into a line of stops, the
 * folder below changes to show each one as you pass it, and letting go takes you there. Let go where you started
 * and nothing changes. Each arrow between names lists the folders beside that one, so you can step sideways too.
 * When it's too long to fit, the middle folds into one button.
 */
export function ShellBreadcrumb({ root, start = [], onOpen, className }: Props) {
  const [path, setPath] = useState(() => walk(root, start))
  const [past, setPast] = useState<Folder[][]>([])
  const [ahead, setAhead] = useState<Folder[][]>([])
  const [scrub, setScrub] = useState<{ at: number; x: number } | null>(null)
  const [menu, setMenu] = useState<{ index: number; anchor: RefObject<HTMLElement | null> } | null>(null)
  const [hidden, setHidden] = useState<number[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [near, setNear] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLOListElement>(null)
  const rest = useRef<number[]>([])
  const press = useRef<{ x: number; y: number; id: number } | null>(null)
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()

  const here = path.at(-1)!
  const shown = scrub ? path[scrub.at] : here

  const go = (next: Folder[], how: 'jump' | 'back' | 'forward' = 'jump') => {
    if (next.at(-1) === here) return
    if (how === 'jump') { setPast((p) => [...p, path]); setAhead([]) }
    setPath(next)
    setPicked(null)
    onOpen?.(next)
    say(`Opened ${next.at(-1)!.name}`)
  }
  const back = () => { const prev = past.at(-1); if (!prev) return; setPast((p) => p.slice(0, -1)); setAhead((a) => [path, ...a]); go(prev, 'back') }
  const forward = () => { const next = ahead[0]; if (!next) return; setAhead((a) => a.slice(1)); setPast((p) => [...p, path]); go(next, 'forward') }

  /* Fits what it can. The first and last always show; the middle folds into "…" from the top down. */
  useLayoutEffect(() => {
    const el = bar.current
    const r = ruler.current
    if (!el || !r) return
    const fit = () => {
      const widths = [...r.children].map((c) => (c as HTMLElement).offsetWidth)
      const room = el.clientWidth
      const more = 36
      const fold: number[] = []
      let total = widths.reduce((a, b) => a + b, 0)
      for (let i = 1; i < path.length - 1 && total > room; i++) {
        if (!fold.length) total += more
        fold.push(i)
        total -= widths[i]
      }
      setHidden((h) => (h.join() === fold.join() ? h : fold))
    }
    fit()
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    return () => seen.disconnect()
  }, [path])

  /* Stops sit evenly along the bar. */
  const stops = () => {
    const w = bar.current?.clientWidth ?? 0
    const pad = 16
    return path.map((_, i) => (path.length === 1 ? w / 2 : pad + (i * (w - pad * 2)) / (path.length - 1)))
  }
  const nearest = (x: number) => {
    const s = stops()
    return s.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(s[best] - x) ? i : best), 0)
  }
  const local = (clientX: number) => clientX - (bar.current?.getBoundingClientRect().left ?? 0)

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || path.length < 2) return
    press.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const slide = (e: React.PointerEvent) => {
    const p = press.current
    if (!p) return
    if (!scrub) {
      if (Math.abs(e.clientX - p.x) < 6 || Math.abs(e.clientX - p.x) < Math.abs(e.clientY - p.y)) return
      /* Note where each name sat, so the stops can glide out from there. */
      const box = bar.current!.getBoundingClientRect()
      rest.current = path.map((_, i) => {
        const el = bar.current!.querySelector<HTMLElement>(`[data-crumb="${i}"]`) ?? bar.current!.querySelector<HTMLElement>('[data-more]')
        const r = el?.getBoundingClientRect()
        return r ? r.left + r.width / 2 - box.left : 0
      })
      e.currentTarget.setPointerCapture(e.pointerId)
      setMenu(null)
    }
    const x = clamp(local(e.clientX), 0, bar.current!.clientWidth)
    setScrub({ at: nearest(x), x })
  }
  const up = () => {
    press.current = null
    if (!scrub) return
    const to = scrub.at
    setScrub(null)
    if (to !== path.length - 1) go(path.slice(0, to + 1))
  }

  /* Escape lets go without going anywhere, wherever focus happens to be. */
  const scrubbing = !!scrub
  useEffect(() => {
    if (!scrubbing) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); press.current = null; setScrub(null) } }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [scrubbing])

  const crumbKeys = (e: React.KeyboardEvent<HTMLElement>, i: number) => {
    const all = [...bar.current!.querySelectorAll<HTMLElement>('[data-crumb], [data-more]')]
    const at = all.indexOf(e.currentTarget)
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); all[clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, all.length - 1)]?.focus() }
    if (e.key === 'ArrowDown' && i < path.length - 1 && path[i].folders?.length) { e.preventDefault(); setMenu({ index: i, anchor: { current: e.currentTarget } }) }
  }

  const visible = path.map((f, i) => ({ f, i })).filter(({ i }) => !hidden.includes(i))
  const menuFolders = menu ? (menu.index === -1 ? hidden.map((i) => path[i]) : path[menu.index].folders ?? []) : []

  return (
    <Kit>
      <section
        aria-label="Files"
        onKeyDown={(e) => {
          if (e.altKey && e.key === 'ArrowUp' && path.length > 1) { e.preventDefault(); go(path.slice(0, -1)) }
        }}
        className={cn('flex w-full flex-col overflow-clip rounded-2xl bg-surface text-[13px] shadow-2', className)}
      >
        <header className="flex h-[60px] shrink-0 items-center gap-2 border-b border-line pr-4 pl-3 max-sm:gap-1 max-sm:pr-3 max-sm:pl-2">
          <div className="flex shrink-0 items-center">
            <button type="button" onClick={back} disabled={!past.length} aria-label="Back" className="press grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink disabled:text-ink-3 disabled:opacity-50 disabled:hover:bg-transparent"><ArrowLeft className="size-4" /></button>
            <button type="button" onClick={forward} disabled={!ahead.length} aria-label="Forward" className="press grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink disabled:text-ink-3 disabled:opacity-50 disabled:hover:bg-transparent max-sm:hidden"><ArrowRight className="size-4" /></button>
          </div>

          <div
            ref={bar}
            onPointerDown={down}
            onPointerMove={slide}
            onPointerUp={up}
            onPointerCancel={() => { press.current = null; setScrub(null) }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(true)}
            onPointerLeave={() => setNear(false)}
            className={cn('relative h-11 min-w-0 flex-1 touch-pan-y select-none', scrub ? 'cursor-grabbing' : '')}
          >
            {/* The same names laid out in full, out of sight, to measure what fits. */}
            <ol ref={ruler} aria-hidden className="pointer-events-none invisible absolute top-0 left-0 flex whitespace-nowrap">
              {path.map((f, i) => <li key={f.id} className="flex items-center">{i > 0 && <span className="w-5" />}<span className={cn('px-2 text-[13.5px]', i === path.length - 1 && 'font-semibold')}>{i === 0 ? <RootMark name={f.name} /> : f.name}</span></li>)}
            </ol>

            <motion.nav
              aria-label="You are here"
              animate={{ opacity: scrub ? 0 : 1, transition: scrub ? exit : { ...enter, delay: 0.04 } }}
              className={cn('absolute inset-0 flex items-center', scrub && 'pointer-events-none')}
              inert={!!scrub}
            >
              <ol className="flex min-w-0 items-center">
                <AnimatePresence initial={false} mode="popLayout">
                  {visible.map(({ f, i }, k) => {
                    const last = i === path.length - 1
                    const foldBefore = hidden.length > 0 && k === 1
                    return (
                      <motion.li
                        key={f.id}
                        layout={still ? false : 'position'}
                        initial={{ opacity: 0, x: 8 }}
                        animate={{ opacity: 1, x: 0, transition: enter }}
                        exit={{ opacity: 0, transition: exit }}
                        transition={move}
                        className={cn('flex items-center', last ? 'min-w-0' : 'shrink-0')}
                      >
                        {foldBefore && (
                          <>
                            <Arrow label={`Folders in ${path[0].name}`} onOpen={(a) => setMenu({ index: 0, anchor: a })} open={menu?.index === 0} />
                            <button
                              type="button"
                              data-more
                              aria-label={`${plural(hidden.length, 'more folder')}: ${hidden.map((h) => path[h].name).join(', ')}`}
                              aria-haspopup="menu"
                              onClick={(e) => setMenu({ index: -1, anchor: { current: e.currentTarget } })}
                              onKeyDown={(e) => crumbKeys(e, -1)}
                              className={cn('press grid h-8 w-8 place-items-center rounded-lg text-ink-3 hover:bg-hover hover:text-ink', menu?.index === -1 && 'bg-hover text-ink')}
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </>
                        )}
                        {k > 0 && <Arrow label={`Folders in ${path[i - 1].name}`} onOpen={(a) => setMenu({ index: i - 1, anchor: a })} open={menu?.index === i - 1} />}
                        <button
                          type="button"
                          data-crumb={i}
                          aria-current={last ? 'page' : undefined}
                          onClick={() => !last && go(path.slice(0, i + 1))}
                          onKeyDown={(e) => crumbKeys(e, i)}
                          className={cn(
                            'press flex h-8 min-w-0 items-center rounded-lg px-2 text-[13.5px] whitespace-nowrap',
                            last ? 'cursor-default font-semibold text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
                          )}
                        >
                          {i === 0 ? <RootMark name={f.name} /> : <span className="truncate">{f.name}</span>}
                        </button>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ol>
            </motion.nav>

            <AnimatePresence>
              {scrub && <Track key="track" path={path} stops={stops()} rest={rest.current} at={scrub.at} x={scrub.x} still={still} />}
            </AnimatePresence>
          </div>

          <span className="nums w-[72px] shrink-0 text-right text-[12.5px] text-ink-3 max-sm:hidden">{plural(items(here), 'item')}</span>
        </header>

        <div className="relative min-h-0 flex-1">
          {/* Says what letting go will do, over the folder it is showing you. Pointing at the path first explains the gesture. */}
          <AnimatePresence>
            {(scrub || (near && path.length > 1 && !menu)) && (
              <motion.div
                key="say"
                aria-hidden
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 select-none"
              >
                <span className={cn('flex h-7 items-center rounded-full px-3 text-[12.5px] whitespace-nowrap shadow-2', scrub ? 'bg-ink text-surface' : 'bg-raised text-ink-2')}>
                  <Swap id={scrub ? (scrub.at === path.length - 1 ? 'stay' : `go${scrub.at}`) : 'hint'} align="center">
                    {scrub ? (scrub.at === path.length - 1 ? 'Let go to stay here' : <>Let go to open <span className="font-semibold">{path[scrub.at].name}</span></>) : 'Press and slide along the path'}
                  </Swap>
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="h-full overflow-y-auto">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={shown.id}
              initial={{ opacity: 0, y: scrub ? 0 : 6 }}
              animate={{ opacity: 1, y: 0, transition: { ...enter, duration: scrub ? 0.14 : 0.22 } }}
              exit={{ opacity: 0, transition: { ...exit, duration: 0.08 } }}
              className="p-4 max-sm:p-3"
            >
              <Contents folder={shown} preview={!!scrub && shown !== here} picked={picked} onPick={setPicked} onOpen={(f) => go([...path, f])} id={id} />
            </motion.div>
          </AnimatePresence>
          </div>
        </div>

        <Popover anchor={menu?.anchor ?? bar} open={!!menu} onClose={() => setMenu(null)} gap={4} className="max-h-[320px] w-[240px] overflow-y-auto p-1.5">
          <Menu
            title={menu?.index === -1 ? 'Also on the way' : `In ${menu ? path[menu.index].name : ''}`}
            folders={menuFolders}
            current={menu?.index === -1 ? undefined : path[(menu?.index ?? 0) + 1]?.id}
            onPick={(f) => {
              const index = menu!.index
              setMenu(null)
              if (index === -1) go(path.slice(0, path.indexOf(f) + 1))
              else if (path[index + 1]?.id !== f.id) go([...path.slice(0, index + 1), f])
              requestAnimationFrame(() => bar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus())
            }}
          />
        </Popover>
        {region}
      </section>
    </Kit>
  )
}

function RootMark({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden className="grid size-5 place-items-center rounded-md bg-[light-dark(oklch(0.87_0.065_182),oklch(0.4_0.065_182))] text-[9.5px] font-semibold text-[light-dark(oklch(0.33_0.07_182),oklch(0.94_0.035_182))]">
        {name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}
      </span>
      <span className="max-sm:sr-only">{name}</span>
    </span>
  )
}

function Arrow({ label, onOpen, open }: { label: string; onOpen: (a: RefObject<HTMLElement | null>) => void; open: boolean }) {
  const ref = useRef<HTMLButtonElement>(null)
  return (
    <button
      ref={ref}
      type="button"
      tabIndex={-1}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={() => onOpen(ref)}
      className={cn('grid h-8 w-5 shrink-0 place-items-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink', open && 'bg-hover text-ink')}
    >
      <ChevronRight className={cn('size-3.5 transition-transform duration-150', open && 'rotate-90')} />
    </button>
  )
}

/** The bar as a line of stops. Each one glides out from where its name sat. */
function Track({ path, stops, rest, at, x, still }: { path: Folder[]; stops: number[]; rest: number[]; at: number; x: number; still: boolean }) {
  const first = stops[0]
  const lastX = stops.at(-1)!
  const slot = path.length > 1 ? (lastX - first) / (path.length - 1) : 120
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: enter }}
      exit={{ opacity: 0, transition: exit }}
    >
      {/* The way you came, and how far back you're reaching. */}
      <span className="absolute top-[14px] h-[3px] rounded-full bg-line-2" style={{ left: first, width: lastX - first }} />
      <motion.span
        className="absolute top-[14px] h-[3px] rounded-full bg-ink-3"
        style={{ left: first }}
        initial={{ width: lastX - first }}
        animate={{ width: Math.max(0, clamp(x, first, lastX) - first), transition: still ? { duration: 0 } : { type: 'spring', visualDuration: 0.12, bounce: 0 } }}
      />
      {path.map((f, i) => {
        const on = i === at
        const ahead = i > at
        return (
          <motion.div
            key={f.id}
            className="absolute top-0 flex flex-col items-center"
            style={{ left: stops[i], width: 0 }}
            initial={{ x: still ? 0 : (rest[i] ?? stops[i]) - stops[i] }}
            animate={{ x: 0, transition: move }}
          >
            {/* Each stop is the folder itself, a stepping stone in its own color. The one under your finger lifts. */}
            <motion.span
              className="relative mt-[6px] grid h-[18px] w-[22px] place-items-center"
              animate={{ scale: on ? 1.35 : 1, y: on ? -1 : 0, opacity: ahead ? 0.5 : 1, transition: move }}
              style={{ filter: on ? 'drop-shadow(0 2px 3px oklch(0 0 0 / 0.18))' : undefined }}
            >
              <span className="absolute inset-x-0 inset-y-[1px] rounded-[5px] bg-surface" />
              {i === 0 ? <span className="relative grid size-[16px] place-items-center rounded-[5px] bg-[light-dark(oklch(0.87_0.065_182),oklch(0.4_0.065_182))] text-[7.5px] font-bold text-[light-dark(oklch(0.33_0.07_182),oklch(0.94_0.035_182))]">{f.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('')}</span> : <span className="relative"><FolderGlyph hue={f.hue} size={20} /></span>}
            </motion.span>
            <span
              className={cn(
                'absolute top-[27px] rounded-md px-1.5 text-center text-[12px] leading-4 whitespace-nowrap transition-[color,opacity] duration-150',
                on ? 'z-10 bg-surface font-semibold text-ink shadow-1' : 'truncate',
                !on && (ahead ? 'text-ink-3 opacity-60' : 'text-ink-2'),
              )}
              style={on ? undefined : { maxWidth: Math.max(28, slot - 8) }}
            >
              {i === 0 ? f.name.split(/\s+/)[0] : f.name}
            </span>
          </motion.div>
        )
      })}
    </motion.div>
  )
}

function Menu({ title, folders, current, onPick }: { title: string; folders: Folder[]; current?: string; onPick: (f: Folder) => void }) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => { (list.current?.querySelector<HTMLElement>('[aria-checked="true"]') ?? list.current?.querySelector<HTMLElement>('[role^="menuitem"]'))?.focus() }, [])
  return (
    <div
      ref={list}
      role="menu"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        const all = [...list.current!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
        const at = all.indexOf(document.activeElement as HTMLElement)
        all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      }}
    >
      <p className="truncate px-2.5 pt-1.5 pb-1 text-[12px] font-medium text-ink-3">{title}</p>
      {folders.map((f) => (
        <button
          key={f.id}
          type="button"
          role={current === undefined ? 'menuitem' : 'menuitemradio'}
          aria-checked={current === undefined ? undefined : f.id === current}
          onClick={() => onPick(f)}
          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left outline-offset-[-2px] hover:bg-hover focus-visible:bg-hover"
        >
          <FolderGlyph hue={f.hue} size={18} />
          <span className="min-w-0 flex-1 truncate text-[13px]">{f.name}</span>
          <span className="nums shrink-0 text-[12px] text-ink-3">{f.id === current ? <Check className="size-3.5 text-ink" strokeWidth={2.4} /> : items(f) || ''}</span>
        </button>
      ))}
    </div>
  )
}

function FolderGlyph({ hue, size = 36 }: { hue?: number; size?: number }) {
  const c = folderColor(hue)
  return (
    <svg aria-hidden width={size} height={size * 0.8} viewBox="0 0 40 32" className="shrink-0">
      <path d="M3 6a3 3 0 0 1 3-3h9.2a3 3 0 0 1 2.2 1l2.6 2.8H34a3 3 0 0 1 3 3V26a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={c.back} />
      <path d="M3 12.5a3 3 0 0 1 3-3h28a3 3 0 0 1 3 3V26a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={c.front} />
      <path d="M3.5 12.6a3 3 0 0 1 2.9-2.6h27.2a3 3 0 0 1 2.9 2.6" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="1" />
    </svg>
  )
}

const kinds = { pdf: FileText, image: FileImage, sheet: FileSpreadsheet }

function Contents({ folder, preview, picked, onPick, onOpen, id }: { folder: Folder; preview: boolean; picked: string | null; onPick: (id: string) => void; onOpen: (f: Folder) => void; id: string }) {
  const folders = folder.folders ?? []
  const files = folder.files ?? []
  if (!folders.length && !files.length) return <p className="grid h-48 place-items-center text-[13px] text-ink-3">Nothing in here yet.</p>
  return (
    <div className={cn('transition-opacity duration-150', preview && 'opacity-90')}>
      {folders.length > 0 && (
        <>
          <h3 id={`${id}-f`} className="px-1 pb-2 text-[12px] font-medium text-ink-3">Folders</h3>
          <ul aria-labelledby={`${id}-f`} className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2 max-sm:grid-cols-2">
            {folders.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  tabIndex={preview ? -1 : 0}
                  onClick={() => onOpen(f)}
                  className="press group flex w-full items-center gap-3 rounded-xl bg-sunken px-3 py-3 text-left shadow-[inset_0_0_0_1px_var(--line)] [--press-to:0.98] hover:bg-hover"
                >
                  <FolderGlyph hue={f.hue} size={32} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13.5px] font-medium">{f.name}</span>
                    <span className="nums block text-[12px] text-ink-3">{items(f) ? plural(items(f), 'item') : 'Empty'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {files.length > 0 && (
        <>
          <h3 id={`${id}-d`} className={cn('px-1 pb-1.5 text-[12px] font-medium text-ink-3', folders.length && 'mt-5')}>Files</h3>
          <ul aria-labelledby={`${id}-d`}>
            {files.map((d) => {
              const Icon = kinds[d.kind]
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    tabIndex={preview ? -1 : 0}
                    aria-pressed={picked === d.id}
                    onClick={() => onPick(d.id)}
                    className={cn('flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left outline-offset-[-2px] transition-colors', picked === d.id ? 'bg-info-soft' : 'hover:bg-hover')}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sunken text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]"><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px]">{d.name}</span>
                    <span className="nums w-16 shrink-0 text-right text-[12px] text-ink-3 max-sm:hidden">{d.size}</span>
                    <span className="nums w-24 shrink-0 text-right text-[12px] text-ink-3">{d.edited}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
