'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AnimatePresence, motion, motionValue, Reorder, useTransform, type MotionValue } from 'motion/react'
import { Check, Plus, RotateCcw, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { Swap } from './ui/swap'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

export type TabDoc = { id: string; title: string; paragraphs: string[] }
type Start = { /** How far through it you'd read, 0 to 1. */ read?: number; /** It has changes that aren't saved. */ unsaved?: boolean }
type Props = {
  docs: TabDoc[]
  /** Open at the start, in order. The first is in front unless `active` says otherwise. */
  open: string[]
  active?: string
  /** Where each one was left, so the first frame is already lived in. */
  start?: Record<string, Start>
  /** Return why it couldn't, or nothing. */
  onSave: (id: string, text: string) => Promise<string | void>
  className?: string
}
type Tab = { id: string; title: string; paragraphs: string[]; fresh?: boolean }
type Kept = { scroll: number; anchor: number; html?: string; unsaved: boolean }

/** The paragraph a share of the way through, by how much text lies before it. Used before a page has ever been laid out. */
const byText = (paragraphs: string[], read: number) => {
  const sizes = paragraphs.map((x) => x.length)
  const total = sizes.reduce((a, b) => a + b, 0) || 1
  let i = 0
  for (let run = 0; i < sizes.length - 1 && (run + sizes[i]) / total < read; i++) run += sizes[i]
  return i
}

/**
 * Tabs that remember where you were. Each tab fills like a glass as you read, so you can see from the strip how far
 * through each one you got. Come back to one and it opens at the same line, with the paragraph you were on gently
 * lit. A dot marks unsaved work; closing it asks right there in the tab, and a closed tab comes back with its place
 * and its unsaved words.
 */
export function ShellTabs({ docs, open, active: first, start, onSave, className }: Props) {
  const [tabs, setTabs] = useState<Tab[]>(() => open.map((id) => docs.find((d) => d.id === id)!).filter(Boolean))
  const [active, setActive] = useState(first ?? open[0])
  const [unsaved, setUnsaved] = useState<Set<string>>(() => new Set(Object.entries(start ?? {}).filter(([, s]) => s.unsaved).map(([id]) => id)))
  const [saved, setSaved] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState<string | null>(null)
  const [closed, setClosed] = useState<{ tab: Tab; kept: Kept; at: number }[]>([])
  const [glow, setGlow] = useState<{ id: string; index: number; n: number } | null>(null)
  const [problem, setProblem] = useState('')
  const [words, setWords] = useState(0)
  const [peek, setPeek] = useState<{ id: string; left: number } | null>(null)
  const peekTimer = useRef(0)
  const box = useRef<HTMLElement>(null)
  const kept = useRef(new Map<string, Kept>())
  const reads = useRef(new Map<string, MotionValue<number>>())
  const pages = useRef(new Map<string, HTMLDivElement>())
  const pane = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLUListElement>(null)
  const id = useId()
  const n = useRef(0)
  const still = useStill()
  const [say, region] = useAnnouncer()

  const read = (tab: string) => {
    let v = reads.current.get(tab)
    /* Each tab keeps its own, made once, so its level survives every render. */
    if (!v) { v = motionValue(start?.[tab]?.read ?? 0); reads.current.set(tab, v) }
    return v
  }
  const now = tabs.find((t) => t.id === active)

  /* Leaving a tab writes down where you were: the scroll, and the paragraph at the top of the page. */
  const leave = () => {
    const el = pane.current
    const page = pages.current.get(active)
    if (!el || !page) return
    const top = el.scrollTop
    const ps = [...page.querySelectorAll<HTMLElement>('[data-p]')]
    const anchor = Math.max(0, ps.findIndex((p) => p.offsetTop + p.offsetHeight > top + 48))
    kept.current.set(active, { ...kept.current.get(active), scroll: top, anchor, unsaved: unsaved.has(active) })
  }
  const show = (tab: string) => {
    if (tab === active) return
    leave()
    setAsking(null)
    setProblem('')
    setActive(tab)
  }

  /* Arriving puts you back at the same line before the first frame, then lights the paragraph you were on. */
  const mounted = useRef(false)
  useLayoutEffect(() => {
    const el = pane.current
    if (!el) return
    const k = kept.current.get(active)
    const max = el.scrollHeight - el.clientHeight
    const was = start?.[active]?.read ?? 0
    const tab = tabs.find((t) => t.id === active)
    if (k) el.scrollTop = k.scroll
    /* First time in: open at the paragraph the strip promised, a little below the top. */
    else if (was > 0 && tab) {
      const target = pages.current.get(active)?.querySelectorAll<HTMLElement>('[data-p]')[byText(tab.paragraphs, was) + 1]
      el.scrollTop = target ? target.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 40 : was * max
    } else el.scrollTop = 0
    read(active).set(max > 0 ? el.scrollTop / max : 0)
    /* Nothing to find on the first load, or when you were at the top anyway. */
    const quiet = !mounted.current || el.scrollTop < 40
    mounted.current = true
    if (quiet) { setGlow(null); return }
    const page = pages.current.get(active)
    const ps = [...(page?.querySelectorAll<HTMLElement>('[data-p]') ?? [])]
    const index = k ? k.anchor : Math.max(0, ps.findIndex((p) => p.offsetTop + p.offsetHeight > el.scrollTop + 48))
    setGlow((g) => ({ id: active, index, n: (g?.n ?? 0) + 1 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])
  const count = () => setWords(pages.current.get(active)?.innerText.trim().split(/\s+/).filter(Boolean).length ?? 0)
  useEffect(count, [active, tabs.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!glow) return
    const t = setTimeout(() => setGlow(null), 2600)
    return () => clearTimeout(t)
  }, [glow])

  const close = (tab: string, force = false) => {
    if (unsaved.has(tab) && !force) { setAsking(tab); say(`Save changes to ${tabs.find((t) => t.id === tab)?.title} before closing?`); return }
    const i = tabs.findIndex((t) => t.id === tab)
    const t = tabs[i]
    if (!t) return
    if (tab === active) leave()
    const k = kept.current.get(tab)
    const page = pages.current.get(tab)
    setClosed((c) => [...c.filter((x) => x.tab.id !== tab), { tab: t, kept: { scroll: k?.scroll ?? 0, anchor: k?.anchor ?? 0, html: unsaved.has(tab) ? page?.innerHTML : undefined, unsaved: unsaved.has(tab) && force === false }, at: ++n.current }])
    setTabs((all) => all.filter((x) => x.id !== tab))
    setAsking(null)
    if (tab === active) {
      const next = tabs[i + 1] ?? tabs[i - 1]
      if (next) setActive(next.id)
    }
    say(`Closed ${t.title}`)
  }
  const discard = (tab: string) => {
    setUnsaved((u) => { const s = new Set(u); s.delete(tab); return s })
    kept.current.delete(tab)
    const t = tabs.find((x) => x.id === tab)
    const i = tabs.findIndex((x) => x.id === tab)
    /* Thrown away means thrown away: reopening it brings back the saved version, at the same place. */
    setClosed((c) => [...c.filter((x) => x.tab.id !== tab), ...(t ? [{ tab: t, kept: { scroll: tab === active ? pane.current?.scrollTop ?? 0 : 0, anchor: 0, unsaved: false }, at: ++n.current }] : [])])
    setTabs((all) => all.filter((x) => x.id !== tab))
    setAsking(null)
    if (tab === active) { const next = tabs[i + 1] ?? tabs[i - 1]; if (next) setActive(next.id) }
    say(`Closed ${t?.title} without saving`)
  }
  const reopen = () => {
    const last = closed.at(-1)
    if (!last) return
    leave()
    setClosed((c) => c.slice(0, -1))
    kept.current.set(last.tab.id, last.kept)
    if (last.kept.unsaved) setUnsaved((u) => new Set(u).add(last.tab.id))
    setTabs((all) => [...all, last.tab])
    setActive(last.tab.id)
    say(`Reopened ${last.tab.title}${last.kept.unsaved ? ', with your unsaved changes' : ''}`)
  }
  const add = () => {
    leave()
    const tab: Tab = { id: `new-${++n.current}`, title: 'Untitled', paragraphs: [''], fresh: true }
    setTabs((all) => [...all, tab])
    setActive(tab.id)
    requestAnimationFrame(() => pages.current.get(tab.id)?.querySelector<HTMLElement>('[contenteditable]')?.focus())
  }
  const save = async (tab = active) => {
    if (!unsaved.has(tab) || saving) return
    setSaving(true)
    const text = pages.current.get(tab)?.innerText ?? ''
    const no = await onSave(tab, text).catch(() => 'Couldn’t save. Your changes are still here.')
    setSaving(false)
    if (no) { setProblem(no); say(no); return }
    setUnsaved((u) => { const s = new Set(u); s.delete(tab); return s })
    setSaved(tab)
    say('Saved')
    if (asking === tab) close(tab, true)
  }
  useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(null), 1400); return () => clearTimeout(t) }, [saved])

  /* The tab in front stays in view when the strip is too narrow for all of them. */
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: still ? 'auto' : 'smooth' })
  }, [active, still, tabs.length])

  const keys = (e: React.KeyboardEvent<HTMLElement>, tab: string) => {
    const i = tabs.findIndex((t) => t.id === tab)
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -2
    if (to !== -2) {
      e.preventDefault()
      const next = tabs[(to + tabs.length) % tabs.length]
      show(next.id)
      requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab="${next.id}"] [role="tab"]`)?.focus())
    }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); close(tab) }
  }

  const last = closed.at(-1)
  /* Where you were in a tab, in words. Tabs you haven't opened yet are measured by how much text lies before the spot. */
  const spot = (tab: Tab) => {
    const k = kept.current.get(tab.id)
    const p = read(tab.id).get()
    /* The page's own list starts with the title, so its paragraphs are one further along. */
    const index = k ? Math.max(0, k.anchor - 1) : byText(tab.paragraphs, p)
    const left = tab.paragraphs.slice(index).join(' ').split(/\s+/).filter(Boolean).length
    return { quote: tab.paragraphs[index] ?? '', read: p, minutes: Math.max(1, Math.round(left / 230)) }
  }
  const point = (tab: string, el: HTMLElement | null) => {
    clearTimeout(peekTimer.current)
    /* Sliding from one tab to the next keeps it open and it glides across; leaving lets it go after a beat. */
    if (!el) { peekTimer.current = window.setTimeout(() => setPeek(null), 140); return }
    if (tab === active) { setPeek(null); return }
    const at = () => {
      const r = el.getBoundingClientRect()
      const b = box.current!.getBoundingClientRect()
      setPeek({ id: tab, left: Math.min(Math.max(8, r.left - b.left), b.width - 296) })
    }
    if (peek) at()
    else peekTimer.current = window.setTimeout(at, 420)
  }
  useEffect(() => () => clearTimeout(peekTimer.current), [])
  const peeked = peek && tabs.find((t) => t.id === peek.id)

  return (
    <Kit>
      <section
        ref={box}
        aria-label="Documents"
        onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save() } }}
        className={cn('relative flex w-full flex-col overflow-clip rounded-2xl bg-sunken text-[13px] shadow-2', className)}
      >
        <div className="flex h-12 shrink-0 items-end gap-1 pr-2 pl-2">
          <Reorder.Group
            ref={strip}
            as="ul"
            axis="x"
            values={tabs}
            onReorder={setTabs}
            role="tablist"
            aria-label="Open documents"
            className="flex h-full min-w-0 items-end overflow-x-auto overflow-y-clip pt-2 [scrollbar-width:none] [mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)] max-sm:[mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-24px),transparent)]"
          >
            <AnimatePresence initial={false}>
              {tabs.map((t) => (
                <TabItem
                  key={t.id}
                  tab={t}
                  id={id}
                  on={t.id === active}
                  read={read(t.id)}
                  unsaved={unsaved.has(t.id)}
                  saved={saved === t.id}
                  asking={asking === t.id}
                  saving={saving}
                  onShow={() => { show(t.id); clearTimeout(peekTimer.current); setPeek(null) }}
                  onPoint={(el) => point(t.id, el)}
                  onClose={() => close(t.id)}
                  onKeys={(e) => keys(e, t.id)}
                  onSave={() => void save(t.id)}
                  onDiscard={() => discard(t.id)}
                  onStay={() => { setAsking(null); requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab="${t.id}"] [role="tab"]`)?.focus()) }}
                />
              ))}
            </AnimatePresence>
          </Reorder.Group>
          <div className="flex h-10 shrink-0 items-center gap-1 pb-1">
            <button type="button" onClick={add} aria-label="New document" title="New document" className="press hit grid size-7 place-items-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink">
              <Plus className="size-4" />
            </button>
            <AnimatePresence initial={false}>
              {last && (
                <motion.button
                  key="reopen"
                  type="button"
                  onClick={reopen}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0, transition: enter }}
                  exit={{ opacity: 0, transition: exit }}
                  aria-label={`Reopen ${last.tab.title}`}
                  title={`Reopen ${last.tab.title}`}
                  className="press flex h-7 max-w-[180px] items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-ink-2 hover:bg-hover hover:text-ink max-sm:px-1.5"
                >
                  <RotateCcw className="size-3.5 shrink-0" />
                  <span className="truncate max-sm:hidden"><Swap id={last.tab.id}>Reopen {last.tab.title}</Swap></span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="relative min-h-0 flex-1 bg-surface">
          <div
            ref={pane}
            onScroll={(e) => { const el = e.currentTarget; const max = el.scrollHeight - el.clientHeight; read(active).set(max > 0 ? el.scrollTop / max : 0) }}
            className="h-full overflow-y-auto overscroll-contain"
          >
            {tabs.map((t) => (
              <Page
                key={t.id}
                tab={t}
                hidden={t.id !== active}
                labelledBy={`${id}-${t.id}`}
                panelId={`${id}-p-${t.id}`}
                html={kept.current.get(t.id)?.html}
                glow={glow?.id === t.id ? glow : null}
                still={still}
                ref={(el) => { if (el) pages.current.set(t.id, el); else pages.current.delete(t.id) }}
                onEdit={() => { if (!unsaved.has(t.id)) setUnsaved((u) => new Set(u).add(t.id)); setProblem(''); count() }}
              />
            ))}
            {tabs.length === 0 && (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <p className="text-[14px] font-medium">Nothing open</p>
                  <p className="mt-1 text-[13px] text-ink-3">{last ? `Reopen ${last.tab.title}, or start a new one.` : 'Start a new document.'}</p>
                </div>
              </div>
            )}
          </div>
          {now && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-center justify-between bg-gradient-to-t from-surface from-55% to-transparent px-4 pt-2 text-[12px] text-ink-3">
              <span className="nums">{words} words</span>
              <span className="pointer-events-auto">
                <Swap id={problem ? 'p' : saving ? 's' : unsaved.has(now.id) ? 'u' : 'ok'} align="end">
                  {problem ? <span className="text-bad">{problem}</span>
                    : saving ? 'Saving…'
                    : unsaved.has(now.id) ? <button type="button" onClick={() => void save()} className="press hit rounded-md px-1.5 py-0.5 font-medium text-ink-2 hover:bg-hover hover:text-ink">Save <kbd className="font-sans text-ink-3">⌘S</kbd></button>
                    : 'All changes saved'}
                </Swap>
              </span>
            </div>
          )}
        </div>
        <AnimatePresence>
          {peeked && peek && (
            <motion.div
              key="peek"
              aria-hidden
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0, left: peek.left, transition: { ...enter, left: move } }}
              exit={{ opacity: 0, transition: exit }}
              style={{ left: peek.left }}
              className="pointer-events-none absolute top-[50px] z-30 w-[288px] rounded-xl bg-raised p-3 shadow-3"
            >
              <Peek tab={peeked} {...spot(peeked)} unsaved={unsaved.has(peeked.id)} />
            </motion.div>
          )}
        </AnimatePresence>
        {region}
      </section>
    </Kit>
  )
}


function TabItem({ tab, id, on, read, unsaved, saved, asking, saving, onShow, onPoint, onClose, onKeys, onSave, onDiscard, onStay }: {
  tab: Tab; id: string; on: boolean; read: MotionValue<number>; unsaved: boolean; saved: boolean; asking: boolean; saving: boolean
  onShow: () => void; onPoint: (el: HTMLElement | null) => void; onClose: () => void; onKeys: (e: React.KeyboardEvent<HTMLElement>) => void; onSave: () => void; onDiscard: () => void; onStay: () => void
}) {
  const level = useTransform(read, (v) => `${(1 - Math.min(1, Math.max(0, v))) * 100}%`)
  const [held, setHeld] = useState(false)
  const ask = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!asking) return
    ask.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    /* On a narrow strip the question may sit past the edge, so bring all of it into view. */
    ask.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [asking])
  /* Fingers scroll the strip; only a mouse or pen picks a tab up to move it. */
  const [fine, setFine] = useState(true)
  useEffect(() => setFine(matchMedia('(pointer: fine)').matches), [])

  return (
    <Reorder.Item
      value={tab}
      as="li"
      role="presentation"
      data-tab={tab.id}
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: enter }}
      exit={{ opacity: 0, width: 0, transition: { ...exit, duration: 0.18 } }}
      transition={move}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') onPoint(e.currentTarget as HTMLElement) }}
      onPointerLeave={() => onPoint(null)}
      dragListener={fine}
      onDragStart={() => { setHeld(true); onPoint(null) }}
      onDragEnd={() => setHeld(false)}
      className={cn('group relative flex h-10 shrink-0 items-end', on ? 'z-10' : 'z-0', held && 'z-20')}
      style={{ width: asking ? 'auto' : undefined }}
    >
      {/* The front tab joins the page: its lower corners curve outwards into it. */}
      {on && <>
        <span aria-hidden className="pointer-events-none absolute bottom-0 -left-2.5 size-2.5 bg-[radial-gradient(circle_at_0_0,transparent_9.5px,var(--surface)_10px)]" />
        <span aria-hidden className="pointer-events-none absolute -right-2.5 bottom-0 size-2.5 bg-[radial-gradient(circle_at_100%_0,transparent_9.5px,var(--surface)_10px)]" />
      </>}
      {asking ? (
        <motion.div
          ref={ask}
          role="group"
          aria-label={`Save changes to ${tab.title}?`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: enter }}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onStay() } }}
          className={cn('flex h-10 items-center gap-1 rounded-t-[10px] pr-1.5 pl-3', on ? 'bg-surface' : 'mb-1 h-8 rounded-lg bg-raised shadow-1')}
        >
          <span className="mr-1 text-[12.5px] whitespace-nowrap text-ink-2 max-sm:sr-only">Save changes?</span>
          <button type="button" disabled={saving} onClick={onSave} className="press h-7 rounded-md bg-ink px-2.5 text-[12.5px] font-medium whitespace-nowrap text-surface hover:bg-ink/88">{saving ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={onDiscard} className="press h-7 rounded-md px-2 text-[12.5px] font-medium whitespace-nowrap text-ink-2 hover:bg-hover hover:text-ink">Don’t save</button>
          <button type="button" onClick={onStay} aria-label="Keep it open" className="press grid size-7 place-items-center rounded-md text-ink-3 hover:bg-hover hover:text-ink"><X className="size-3.5" /></button>
        </motion.div>
      ) : (
        <div
          className={cn(
            'relative flex w-[200px] items-center overflow-clip transition-[background-color,box-shadow] duration-150 max-sm:w-[156px]',
            on ? 'h-10 rounded-t-[10px] bg-surface' : 'mx-0.5 mb-1 h-8 rounded-lg group-hover:bg-hover',
            held && !on && 'bg-raised shadow-2',
          )}
        >
          <button
            type="button"
            role="tab"
            id={`${id}-${tab.id}`}
            aria-selected={on}
            aria-controls={`${id}-p-${tab.id}`}
            aria-keyshortcuts="Delete"
            tabIndex={on ? 0 : -1}
            onClick={onShow}
            onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); onClose() } }}
            onKeyDown={onKeys}
            className={cn('relative flex h-full min-w-0 flex-1 items-center gap-2 pr-8 pl-3 text-left outline-offset-[-2px]', held ? 'cursor-grabbing' : 'cursor-pointer')}
          >
            {/* A small glass that fills as you read, so the strip shows how far through each one you got. */}
            <span aria-hidden className="relative size-[15px] shrink-0 overflow-clip rounded-full bg-surface shadow-[inset_0_0_0_1.5px_var(--line-2)]">
              <motion.span style={{ y: level }} className="absolute inset-0 bg-info/60 shadow-[inset_0_1.5px_0_color-mix(in_oklab,var(--info),white_45%)]" />
            </span>
            <span className={cn('min-w-0 flex-1 truncate', on ? 'font-medium text-ink' : 'text-ink-2')}>{tab.title}</span>
            <span className="sr-only">{`, ${Math.round(read.get() * 100)}% read`}{unsaved ? ', unsaved changes' : ''}</span>
          </button>
          {/* One spot, three meanings: a dot for unsaved work, a tick just after saving, a cross when you reach for it. */}
          <span className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center">
            <AnimatePresence initial={false}>
              {unsaved && (
                <motion.span key="dot" aria-hidden initial={{ scale: 0 }} animate={{ scale: 1, transition: enter }} exit={{ scale: 0, transition: exit }} className="absolute size-2 rounded-full bg-ink-2 transition-opacity group-hover:opacity-0 group-focus-within:opacity-0" />
              )}
              {saved && !unsaved && (
                <motion.span key="tick" aria-hidden initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} className="absolute text-ok transition-opacity group-hover:opacity-0">
                  <Check className="size-3.5" strokeWidth={2.6} />
                </motion.span>
              )}
            </AnimatePresence>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              onClick={(e) => { e.stopPropagation(); onClose() }}
              onPointerDown={(e) => e.stopPropagation()}
              className={cn('press relative grid size-6 place-items-center rounded-md text-ink-3 opacity-0 transition-opacity hover:bg-press hover:text-ink group-hover:opacity-100 group-focus-within:opacity-100', on && !unsaved && !saved && 'opacity-100')}
            >
              <X className="size-3.5" />
            </button>
          </span>
        </div>
      )}
    </Reorder.Item>
  )
}

function Page({ tab, hidden, labelledBy, panelId, html, glow, still, ref, onEdit }: {
  tab: Tab; hidden: boolean; labelledBy: string; panelId: string; html?: string; glow: { index: number; n: number } | null; still: boolean; ref: (el: HTMLDivElement | null) => void; onEdit: () => void
}) {
  const body = useRef<HTMLDivElement>(null)
  /* A reopened tab gets its unsaved words back exactly as they were. */
  useLayoutEffect(() => { if (html && body.current) body.current.innerHTML = html }, [html])
  return (
    <div ref={ref} role="tabpanel" id={panelId} aria-labelledby={labelledBy} hidden={hidden} className="relative mx-auto max-w-[640px] px-10 pt-9 pb-16 max-sm:px-5 max-sm:pt-6">
      {glow && <Glow key={glow.n} page={body} index={glow.index} still={still} />}
      <div
        ref={body}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck={false}
        aria-label={tab.title}
        aria-multiline
        role="textbox"
        onInput={onEdit}
        className="relative outline-none"
      >
        <h2 data-p className="mb-4 text-[26px] empty:before:text-ink-3 empty:before:content-['Untitled'] leading-[34px] font-semibold tracking-[-0.02em] text-balance max-sm:text-[22px] max-sm:leading-[30px]">{tab.fresh ? '' : tab.title}</h2>
        {tab.paragraphs.map((p, i) => (
          <p key={i} data-p className={cn('relative mb-4 text-[15px] leading-[26px] text-ink-2 text-pretty', tab.fresh && 'empty:before:text-ink-3 empty:before:content-["Start_writing"]')}>{p}</p>
        ))}
      </div>
    </div>
  )
}

/** A soft light on the paragraph you were reading, with a small mark in the margin, then it fades. */
function Glow({ page, index, still }: { page: React.RefObject<HTMLDivElement | null>; index: number; still: boolean }) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const p = page.current?.querySelectorAll<HTMLElement>('[data-p]')[index]
    const frame = page.current?.parentElement
    if (p && frame) setBox({ top: p.getBoundingClientRect().top - frame.getBoundingClientRect().top, height: p.offsetHeight })
  }, [page, index])
  if (!box) return null
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0], transition: { duration: still ? 2 : 2.6, times: [0, 0.1, 0.62, 1], ease: 'easeOut' } }}
      className="pointer-events-none absolute right-6 left-6 rounded-xl bg-info-soft max-sm:right-2 max-sm:left-2"
      style={{ top: box.top - 8, height: box.height + 16 }}
    >
      <span className="absolute inset-y-2.5 -left-2 w-[3px] rounded-full bg-info/50 max-sm:-left-1" />
      <span className="absolute -top-2.5 right-3 rounded-full bg-surface px-2 py-0.5 text-[11.5px] leading-4 font-medium text-info shadow-1">You were here</span>
    </motion.div>
  )
}

/** What a tab you aren't looking at would show you: how far you got, and the words you stopped at. */
function Peek({ tab, quote, read, minutes, unsaved }: { tab: Tab; quote: string; read: number; minutes: number; unsaved: boolean }) {
  const done = read > 0.985
  return (
    <>
      <div className="flex items-center gap-2.5">
        <span className="relative size-5 shrink-0 overflow-clip rounded-full bg-surface shadow-[inset_0_0_0_1.5px_var(--line-2)]">
          <span className="absolute inset-0 bg-info/60 shadow-[inset_0_1.5px_0_color-mix(in_oklab,var(--info),white_45%)]" style={{ transform: `translateY(${(1 - read) * 100}%)` }} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] leading-[18px] font-semibold">{tab.title || 'Untitled'}</p>
          <p className="nums text-[12px] leading-4 text-ink-3">{read < 0.02 ? 'Not started' : done ? 'Read to the end' : `${Math.round(read * 100)}% read · about ${minutes} min left`}</p>
        </div>
      </div>
      {read >= 0.02 && !done && quote && (
        <div className="mt-2.5 rounded-lg bg-info-soft px-3 py-2">
          <p className="text-[11.5px] leading-4 font-medium text-info">You were here</p>
          <p className="mt-0.5 line-clamp-3 text-[12.5px] leading-[18px] text-pretty text-ink-2">{quote}</p>
        </div>
      )}
      {unsaved && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-2"><span className="size-1.5 rounded-full bg-ink-2" />Unsaved changes</p>}
    </>
  )
}
