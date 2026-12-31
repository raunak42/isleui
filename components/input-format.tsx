'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Bold, Check, Heading2, Italic, Link2, Quote, Strikethrough, Unlink } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'
import { enter, exit, move } from './lib/motion'
import { useStill } from './lib/still'

type Ink = 'butter' | 'petal' | 'aqua'
type Props = {
  title: string
  meta: string
  /** The document, as simple HTML: p, h2, blockquote, b, i, s, a, and mark with data-c="butter|petal|aqua". */
  html: string
  /** A phrase to show selected before anyone touches it, so the toolbar can be seen at rest. */
  preview?: string
  onChange?: (html: string) => void
}
type Bar = { x: number; y: number; below: boolean }
type Now = { bold: boolean; italic: boolean; strike: boolean; ink: Ink | null; link: string | null; block: 'p' | 'h2' | 'blockquote' }

const INKS: { id: Ink; name: string; swatch: string }[] = [
  { id: 'butter', name: 'Yellow', swatch: 'oklch(0.9 0.12 95)' },
  { id: 'petal', name: 'Pink', swatch: 'oklch(0.86 0.08 8)' },
  { id: 'aqua', name: 'Aquamarine', swatch: 'oklch(0.86 0.08 190)' },
]
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * A toolbar that rises out of whatever you select, and follows it as the selection changes instead of jumping.
 * Every format arrives the way it would on paper: bold thickens, a highlighter sweeps across line by line, a
 * link draws its underline. It uses the browser’s own editing, so Undo and Redo work exactly as people expect.
 */
export function FormatEditor({ title, meta, html, preview, onChange }: Props) {
  const page = useRef<HTMLDivElement>(null)
  const editor = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const saved = useRef<Range | null>(null)
  const down = useRef(false)
  const [at, setAt] = useState<Bar | null>(null)
  const [now, setNow] = useState<Now>({ bold: false, italic: false, strike: false, ink: null, link: null, block: 'p' })
  const [linking, setLinking] = useState<string | null>(null)
  const [fresh, setFresh] = useState(!!preview)
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()

  /* The document is the browser's from here on. React writes it once and never again, so typing is never interrupted. */
  useLayoutEffect(() => {
    const el = editor.current!
    el.innerHTML = preview ? html.replace(preview, `<span data-preview>${preview}</span>`) : html
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Formats arrive like ink: whatever an action adds is animated in from nothing. */
  useEffect(() => {
    const el = editor.current!
    const seen = new MutationObserver((records) => {
      if (still) return
      for (const r of records) r.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return
        const tag = n.tagName
        if (tag === 'B' || tag === 'STRONG') n.animate([{ fontWeight: 400 }, { fontWeight: 650 }], { duration: 420, easing: EASE })
        else if (tag === 'MARK') n.animate([{ backgroundSize: '0% 0.92em' }, { backgroundSize: '100% 0.92em' }], { duration: 560, easing: 'cubic-bezier(0.55, 0.1, 0.25, 1)' })
        else if (tag === 'A' || tag === 'S' || tag === 'STRIKE') n.animate([{ backgroundSize: '0% 1.5px' }, { backgroundSize: '100% 1.5px' }], { duration: 420, easing: EASE })
        else if (tag === 'H2' || tag === 'BLOCKQUOTE' || tag === 'P') n.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260, easing: EASE })
      })
    })
    seen.observe(el, { childList: true, subtree: true })
    return () => seen.disconnect()
  }, [still])

  const range = () => {
    const s = getSelection()
    if (!s || !s.rangeCount) return null
    const r = s.getRangeAt(0)
    return editor.current?.contains(r.commonAncestorContainer) ? r : null
  }
  const read = (r: Range): Now => {
    const node = r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement!
    const mark = node.closest('mark')
    const block = node.closest('h2, blockquote, p')?.tagName.toLowerCase() as Now['block'] | undefined
    return {
      bold: document.queryCommandState('bold'), italic: document.queryCommandState('italic'), strike: document.queryCommandState('strikeThrough'),
      ink: (mark?.getAttribute('data-c') as Ink) ?? null, link: node.closest('a')?.getAttribute('href') ?? null, block: block ?? 'p',
    }
  }
  /** Where the toolbar goes: above the first line of the selection, centered on it, kept inside the page. */
  const place = (r: Range | Element) => {
    const lines = [...r.getClientRects()].filter((q) => q.width > 1)
    if (!lines.length || !page.current) return null
    const first = lines[0], last = lines.at(-1)!
    const box = page.current.getBoundingClientRect()
    const w = bar.current?.offsetWidth ?? 300
    /* On touch screens the phone puts its own menu above the selection, so ours goes below. */
    const below = matchMedia('(pointer: coarse)').matches || first.top - box.top < 64
    const anchor = below ? last : first
    const mid = lines.length > 1 && !below ? (Math.min(...lines.map((q) => q.left)) + Math.max(...lines.map((q) => q.right))) / 2 : (anchor.left + anchor.right) / 2
    /* Keep it over the text column when it fits there, otherwise just inside the page. */
    const col = editor.current!.getBoundingClientRect()
    const fits = w <= col.width + 12
    const lo = fits ? col.left - box.left - 6 : 8, hi = fits ? col.right - box.left + 6 - w : box.width - w - 8
    const x = Math.min(Math.max(mid - box.left - w / 2, lo), hi)
    return { x, y: below ? anchor.bottom - box.top + 10 : anchor.top - box.top - 8 - 44, below }
  }
  const sync = () => {
    if (linking !== null) return
    const r = range()
    if (!r || r.collapsed || !r.toString().trim()) { setAt(null); return }
    setNow(read(r))
    setAt(place(r))
  }
  useEffect(() => {
    let t = 0
    const change = () => { if (down.current) return; clearTimeout(t); t = window.setTimeout(sync, 60) }
    const up = () => { if (!down.current) return; down.current = false; sync() }
    document.addEventListener('selectionchange', change)
    document.addEventListener('pointerup', up)
    addEventListener('resize', change)
    return () => { clearTimeout(t); document.removeEventListener('selectionchange', change); document.removeEventListener('pointerup', up); removeEventListener('resize', change) }
  })
  /* The preview selection, until someone touches the page. */
  useLayoutEffect(() => {
    if (!fresh) return
    const p = editor.current?.querySelector('[data-preview]')
    if (!p) return
    const pos = place(p)
    if (pos) setAt(pos)
    setNow({ bold: false, italic: false, strike: false, ink: null, link: null, block: 'p' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh])
  /* The first placement guessed the toolbar's width. Now it's on screen, place it again with the real one. */
  const showing = at !== null
  useLayoutEffect(() => {
    if (!showing) return
    const p = fresh ? editor.current?.querySelector('[data-preview]') : (range() ?? saved.current)
    const pos = p && place(p)
    if (pos) setAt(pos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing, linking === null])
  const wake = () => {
    if (!fresh) return
    const p = editor.current?.querySelector('[data-preview]')
    if (p) p.replaceWith(...p.childNodes)
    setFresh(false)
    setAt(null)
  }
  /* Bring the preview phrase to life as a real selection, so the first press of a button works on it. */
  const adopt = () => {
    const p = editor.current?.querySelector('[data-preview]')
    if (!p) return
    const r = document.createRange()
    r.selectNodeContents(p)
    const first = p.firstChild!, lastN = p.lastChild!
    p.replaceWith(...p.childNodes)
    r.setStartBefore(first)
    r.setEndAfter(lastN)
    editor.current!.focus({ preventScroll: true })
    const s = getSelection()!
    s.removeAllRanges()
    s.addRange(r)
    setFresh(false)
  }

  const run = (fn: () => void, message: string) => {
    if (fresh) adopt()
    const r = range()
    if (!r) return
    fn()
    say(message)
    onChange?.(editor.current!.innerHTML)
    requestAnimationFrame(sync)
  }
  const select = (n: Node) => { const r = document.createRange(); r.selectNodeContents(n); const s = getSelection()!; s.removeAllRanges(); s.addRange(r) }
  const toggle = (cmd: 'bold' | 'italic' | 'strikeThrough', label: string) => run(() => {
    /* Taking bold off thins it out first, so it never snaps. */
    if (cmd === 'bold' && document.queryCommandState('bold') && !still) {
      const r = range()!
      const all = [...editor.current!.querySelectorAll('b, strong')].filter((b) => r.intersectsNode(b))
      Promise.all(all.map((b) => b.animate([{ fontWeight: 650 }, { fontWeight: 400 }], { duration: 200, easing: EASE, fill: 'forwards' }).finished)).then(() => {
        document.execCommand('bold')
        all.forEach((b) => b.getAnimations().forEach((a) => a.cancel()))
        onChange?.(editor.current!.innerHTML)
        sync()
      })
      return
    }
    document.execCommand(cmd)
  }, `${label} ${now[cmd === 'strikeThrough' ? 'strike' : cmd] ? 'off' : 'on'}`)
  const ink = (c: Ink) => run(() => {
    const r = range()!
    const node = r.startContainer.nodeType === 1 ? (r.startContainer as Element) : r.startContainer.parentElement!
    const mark = node.closest('mark')
    if (mark && mark.getAttribute('data-c') === c) {
      /* Same color again takes it off. The sweep runs backwards first. */
      const off = () => { select(mark); document.execCommand('insertHTML', false, mark.innerHTML); sync() }
      if (still) off()
      else mark.animate([{ backgroundSize: '100% 0.92em' }, { backgroundSize: '0% 0.92em' }], { duration: 260, easing: EASE, fill: 'forwards' }).onfinish = off
      return
    }
    if (mark) { mark.setAttribute('data-c', c); if (!still) mark.animate([{ backgroundSize: '0% 0.92em' }, { backgroundSize: '100% 0.92em' }], { duration: 480, easing: EASE }); return }
    const holder = document.createElement('div')
    holder.append(r.cloneContents())
    holder.querySelectorAll('mark').forEach((m) => m.replaceWith(...m.childNodes))
    const tag = `m${Date.now()}`
    /* Chrome turns a mark inserted at the start of a paragraph into a plain styled span, and turns the space after
       it into a hard one. Carrying the next letter along inside the same insert keeps both as they were. */
    let tail = ''
    let end = r.endContainer, at = r.endOffset
    if (end.nodeType === 1 && end.childNodes[at]?.nodeType === 3) { end = end.childNodes[at]; at = 0 }
    if (end.nodeType === 3) {
      const next = end.textContent!.slice(at).match(/^\s*\S/)
      if (next) {
        tail = next[0]
        r.setEnd(end, at + tail.length)
        const s = getSelection()!
        s.removeAllRanges()
        s.addRange(r)
      }
    }
    const esc = tail.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    /* insertHTML keeps it on the browser's undo stack. The caret lands after it and the toolbar steps away, so
       nothing covers the highlighter while it sweeps. Select it again to change the color. */
    document.execCommand('insertHTML', false, `<mark data-c="${c}" data-t="${tag}">${holder.innerHTML}</mark>${esc}`)
    const made = editor.current!.querySelector(`[data-t="${tag}"]`)
    made?.removeAttribute('data-t')
    if (made && tail) getSelection()!.collapse(made.parentNode!, [...made.parentNode!.childNodes].indexOf(made) + 1)
  }, `Highlighted ${INKS.find((i) => i.id === c)!.name.toLowerCase()}`)
  const block = (b: 'h2' | 'blockquote') => run(() => document.execCommand('formatBlock', false, now.block === b ? 'p' : b), now.block === b ? 'Back to text' : b === 'h2' ? 'Heading' : 'Quote')

  const openLink = () => {
    if (fresh) adopt()
    const r = range()
    if (!r) return
    saved.current = r.cloneRange()
    setLinking(now.link ?? '')
  }
  const closeLink = (url?: string) => {
    const r = saved.current
    setLinking(null)
    editor.current!.focus({ preventScroll: true })
    if (r) { const s = getSelection()!; s.removeAllRanges(); s.addRange(r) }
    if (url === undefined) return requestAnimationFrame(sync)
    const href = url.trim() ? (/^[a-z]+:/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`) : ''
    run(() => document.execCommand(href ? 'createLink' : 'unlink', false, href), href ? 'Link added' : 'Link removed')
  }

  /* Arrow keys move along the toolbar, Escape goes back to the text with the same selection. */
  const roam = (e: React.KeyboardEvent) => {
    const items = [...bar.current!.querySelectorAll<HTMLElement>('button')]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key]
    if (to !== undefined && linking === null) { e.preventDefault(); items[(to + items.length) % items.length]?.focus() }
    if (e.key === 'Escape') {
      e.preventDefault()
      if (linking !== null) return closeLink()
      editor.current!.focus({ preventScroll: true })
      if (saved.current) { const s = getSelection()!; s.removeAllRanges(); s.addRange(saved.current) }
    }
  }

  const shown = at !== null || linking !== null
  const key = (k: string) => (mac ? `⌘${k}` : `Ctrl ${k}`)

  return (
    <Kit>
      <article ref={page} className="ifmt relative w-full max-w-[640px] rounded-[24px] bg-surface px-11 pt-10 pb-11 shadow-2 max-sm:px-5 max-sm:pt-7 max-sm:pb-8">
        <p className="text-[12.5px] text-ink-3">{meta}</p>
        <h2 className="mt-2 text-[28px] leading-[34px] font-semibold tracking-[-0.022em] text-balance max-sm:text-[23px] max-sm:leading-[29px]">{title}</h2>
        <div
          ref={editor}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline
          aria-label={title}
          aria-describedby={`${id}-help`}
          spellCheck={false}
          onPointerDown={() => { down.current = true; wake() }}
          onFocus={wake}
          onInput={() => onChange?.(editor.current!.innerHTML)}
          onKeyDown={(e) => {
            const mod = mac ? e.metaKey : e.ctrlKey
            if ((e.altKey && e.key === 'F10') || (e.key === 'F10' && e.altKey)) {
              e.preventDefault()
              saved.current = range()?.cloneRange() ?? null
              bar.current?.querySelector('button')?.focus()
            } else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); openLink() }
            else if (mod && e.shiftKey && e.key.toLowerCase() === 'h') { e.preventDefault(); ink(now.ink ?? 'butter') }
            else if (mod && e.key.toLowerCase() === 'b' && document.queryCommandState('bold')) { e.preventDefault(); toggle('bold', 'Bold') }
          }}
          className="mt-[52px] text-[15.5px] leading-[27px] text-ink outline-none max-sm:text-[15px] max-sm:leading-[25px]"
        />
        <p id={`${id}-help`} className="sr-only">Select text to format it. Press Alt F10 to reach the formatting toolbar.</p>

        <AnimatePresence>
          {shown && at && (
            <motion.div
              key="bar"
              ref={bar}
              role="toolbar"
              aria-label="Format"
              onKeyDown={roam}
              onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault() }}
              initial={{ opacity: 0, scale: 0.92, x: at.x, y: at.y + (at.below ? -6 : 6) }}
              animate={{ opacity: 1, scale: 1, x: at.x, y: at.y, transition: { ...move, opacity: enter } }}
              exit={{ opacity: 0, scale: 0.96, transition: exit }}
              style={{ originX: 0.5, originY: at.below ? 0 : 1, borderRadius: 14 }}
              layout
              className="absolute top-0 left-0 z-10 flex h-11 items-center gap-0.5 bg-raised/92 p-1 shadow-3 backdrop-blur-md select-none"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {linking === null ? (
                  <motion.div key="tools" layout="position" className="flex items-center gap-0.5" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }}>
                    <Tool label="Bold" keys={key('B')} on={now.bold} onClick={() => toggle('bold', 'Bold')}><Bold className="size-4" strokeWidth={2.5} /></Tool>
                    <Tool label="Italic" keys={key('I')} on={now.italic} onClick={() => toggle('italic', 'Italic')}><Italic className="size-4" /></Tool>
                    <Tool label="Strike through" on={now.strike} onClick={() => toggle('strikeThrough', 'Strike through')} className="max-[380px]:hidden"><Strikethrough className="size-4" /></Tool>
                    <Gap />
                    {INKS.map((c) => (
                      <button key={c.id} type="button" tabIndex={-1} aria-pressed={now.ink === c.id} aria-label={`Highlight ${c.name.toLowerCase()}${now.ink === c.id ? ', press to remove' : ''}`} title={`${c.name}${c.id === 'butter' ? ` · ${key('⇧H')}` : ''}`} onClick={() => ink(c.id)} className="press grid size-8 place-items-center rounded-[10px] hover:bg-hover focus-visible:outline-offset-0">
                        <span className={cn('grid size-[18px] place-items-center rounded-full shadow-[inset_0_0_0_1px_oklch(0_0_0/0.08)] transition-[box-shadow,scale] duration-150', now.ink === c.id && 'scale-110 shadow-[inset_0_0_0_1px_oklch(0_0_0/0.08),0_0_0_2px_var(--raised),0_0_0_3.5px_var(--ink-2)]')} style={{ background: c.swatch }} />
                      </button>
                    ))}
                    <Gap />
                    <Tool label={now.link ? 'Edit link' : 'Link'} keys={key('K')} on={!!now.link} onClick={openLink}><Link2 className="size-4" /></Tool>
                    <Gap />
                    <Tool label="Heading" on={now.block === 'h2'} onClick={() => block('h2')}><Heading2 className="size-4" /></Tool>
                    <Tool label="Quote" on={now.block === 'blockquote'} onClick={() => block('blockquote')}><Quote className="size-4" /></Tool>
                  </motion.div>
                ) : (
                  <motion.form key="link" layout="position" className="flex items-center gap-1 pl-2" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: enter }} exit={{ opacity: 0, transition: exit }} onSubmit={(e) => { e.preventDefault(); closeLink(linking) }}>
                    <Link2 aria-hidden className="size-4 shrink-0 text-ink-3" />
                    <input autoFocus aria-label="Link address" placeholder="Paste or type a link" value={linking} onChange={(e) => setLinking(e.target.value)} onBlur={(e) => { if (!bar.current?.contains(e.relatedTarget)) closeLink() }} className="h-8 w-[200px] min-w-0 bg-transparent px-1 text-[13.5px] outline-none max-sm:w-[150px]" />
                    {now.link && <Tool label="Remove link" onClick={() => closeLink('')}><Unlink className="size-4" /></Tool>}
                    <button type="submit" aria-label="Save link" className="press grid size-8 place-items-center rounded-[10px] bg-ink text-surface hover:bg-ink/88"><Check className="size-4" /></button>
                  </motion.form>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        {region}
      </article>
      <style>{CSS}</style>
    </Kit>
  )
}

function Tool({ label, keys, on, onClick, children, className }: { label: string; keys?: string; on?: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      aria-pressed={on}
      title={keys ? `${label} · ${keys}` : label}
      onClick={onClick}
      className={cn('press grid size-8 place-items-center rounded-[10px] transition-colors duration-100 focus-visible:outline-offset-0', on ? 'bg-ink text-surface' : 'text-ink-2 hover:bg-hover hover:text-ink', className)}
    >
      {children}
    </button>
  )
}
const Gap = () => <span aria-hidden className="mx-1 h-4 w-px bg-line-2" />

/* The document's own type. Highlights are drawn as a background, so they can sweep across a line break. */
const CSS = `
.isle .ifmt { --mk: 70%; }
.isle[data-theme='dark'] .ifmt, [data-theme='dark'] .isle:not([data-theme='light']) .ifmt { --mk: 30%; }
.isle .ifmt [contenteditable] p { margin: 0 0 14px; }
.isle .ifmt [contenteditable] > :last-child { margin-bottom: 0; }
.isle .ifmt [contenteditable] h2 { font-size: 19px; line-height: 26px; font-weight: 600; letter-spacing: -0.01em; margin: 22px 0 8px; }
.isle .ifmt [contenteditable] blockquote { margin: 18px 0; padding: 2px 0 2px 16px; color: var(--ink-2); box-shadow: inset 3px 0 0 color-mix(in oklab, var(--surface), oklch(0.75 0.08 190) 55%); }
.isle .ifmt [contenteditable] :is(b, strong) { font-weight: 650; }
.isle .ifmt [contenteditable] :is(i, em) { font-style: oblique 9deg; }
.isle .ifmt [contenteditable] mark { color: inherit; background: none; background-image: linear-gradient(var(--m), var(--m)); background-repeat: no-repeat; background-size: 100% 0.92em; background-position: 0 72%; border-radius: 0.2em; padding: 0 0.06em; margin: 0 -0.06em; }
.isle .ifmt [contenteditable] mark[data-c='butter'] { --m: color-mix(in oklab, var(--surface), oklch(0.9 0.13 95) var(--mk)); }
.isle .ifmt [contenteditable] mark[data-c='petal'] { --m: color-mix(in oklab, var(--surface), oklch(0.85 0.09 8) var(--mk)); }
.isle .ifmt [contenteditable] mark[data-c='aqua'] { --m: color-mix(in oklab, var(--surface), oklch(0.85 0.09 190) var(--mk)); }
.isle .ifmt [contenteditable] a { color: var(--info); text-decoration: none; background-image: linear-gradient(currentColor, currentColor); background-repeat: no-repeat; background-size: 100% 1.5px; background-position: 0 100%; cursor: text; }
.isle .ifmt [contenteditable] :is(s, strike) { text-decoration: none; color: var(--ink-3); background-image: linear-gradient(currentColor, currentColor); background-repeat: no-repeat; background-size: 100% 1.5px; background-position: 0 58%; }
/* The selection is see-through here, so a highlight sweeping in underneath it can be seen. */
.isle .ifmt [contenteditable] ::selection, .isle .ifmt [contenteditable]::selection { background: color-mix(in oklab, var(--live) 48%, transparent); color: var(--ink); }
/* The resting selection, with the two handles a selection has on a phone, so it reads as held rather than highlighted. */
.isle .ifmt [data-preview] { position: relative; background: color-mix(in oklab, var(--live) 42%, transparent); border-radius: 1px; }
.isle .ifmt [data-preview]::before, .isle .ifmt [data-preview]::after { content: ''; position: absolute; top: -5px; bottom: -5px; width: 9px; pointer-events: none; background: linear-gradient(var(--live), var(--live)) center / 2px calc(100% - 8px) no-repeat; }
.isle .ifmt [data-preview]::before { left: -5.5px; background-image: radial-gradient(circle at 50% 4.5px, var(--live) 4px, transparent 4.6px), linear-gradient(var(--live), var(--live)); background-size: 100% 100%, 2px calc(100% - 4px); background-position: 0 0, 50% 100%; }
.isle .ifmt [data-preview]::after { right: -5.5px; background-image: radial-gradient(circle at 50% calc(100% - 4.5px), var(--live) 4px, transparent 4.6px), linear-gradient(var(--live), var(--live)); background-size: 100% 100%, 2px calc(100% - 4px); background-position: 0 0, 50% 0; }
`
