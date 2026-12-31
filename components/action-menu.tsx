'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, ChevronRight, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Popover } from './ui/popover'
import { Swap } from './ui/swap'
import { Kit } from './ui/kit'
import { cn } from './lib/cn'

export type Item =
  | { type: 'line' }
  | {
      type?: 'item'
      id: string
      label: string
      icon?: LucideIcon
      keys?: string
      hint?: string
      /** Asks once more, in place, before doing it. */
      confirm?: string
      checked?: boolean
      disabled?: string
      items?: Item[]
      onSelect?: () => void
    }
type Entry = Exclude<Item, { type: 'line' }>

/**
 * Click it, right-click it, or press, slide and let go in one move. Slide
 * diagonally into a submenu and the items you cross on the way don't steal it.
 */
export function ActionMenu({ items, label, trigger, children }: { items: Item[]; label: string; /** Drawn inside the button. */ trigger: ReactNode; /** Right-clicking anywhere in here opens the same menu at the pointer. */ children: (button: ReactNode) => ReactNode }) {
  const [open, setOpen] = useState<null | 'button' | { x: number; y: number }>(null)
  const [keyed, setKeyed] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  /* Set while the press that opened the menu is still down. */
  const press = useRef<{ x: number; y: number; at: number } | null>(null)
  const close = (refocus = true) => {
    setOpen(null)
    if (refocus) button.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    if (!open) return
    const up = (e: PointerEvent) => {
      const p = press.current
      press.current = null
      if (!p || (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8 && e.timeStamp - p.at < 400)) return
      const item = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[role^=menuitem]')
      if (item) item.click()
      else if (!button.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerup', up)
    return () => document.removeEventListener('pointerup', up)
  }, [open])

  return (
    <Kit>
      <div
        className="contents"
        onContextMenu={(e) => {
          if ((e.target as HTMLElement).closest('[popover]')) return e.preventDefault()
          e.preventDefault()
          setKeyed(e.detail === 0 && e.clientX === 0)
          press.current = e.button === 2 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null
          setOpen(e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : 'button')
        }}
      >
        {children(
          <button
            ref={button}
            type="button"
            aria-label={label}
            aria-haspopup="menu"
            aria-expanded={!!open}
            onPointerDown={(e) => {
              if (e.button !== 0 || e.pointerType === 'touch') return
              e.preventDefault()
              setKeyed(false)
              if (open) return close()
              e.currentTarget.releasePointerCapture?.(e.pointerId)
              press.current = { x: e.clientX, y: e.clientY, at: e.timeStamp }
              setOpen('button')
            }}
            onClick={(e) => {
              /* Mouse presses were handled on the way down. This is touch, or the keyboard. */
              const native = e.nativeEvent as PointerEvent
              if (e.detail !== 0 && native.pointerType !== 'touch') return
              setKeyed(e.detail === 0)
              setOpen(open ? null : 'button')
            }}
            onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setKeyed(true); setOpen('button') } }}
            className="press hit grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-hover hover:text-ink aria-expanded:bg-press aria-expanded:text-ink"
          >
            {trigger}
          </button>,
        )}
        <Popover anchor={open && open !== 'button' ? open : button} open={!!open} onClose={() => close()} align="end">
          <List items={items} label={label} focusFirst={keyed} onDone={() => close()} />
        </Popover>
      </div>
    </Kit>
  )
}

function List({ items, label, focusFirst, onDone, onBack }: { items: Item[]; label: string; focusFirst: boolean; onDone: () => void; onBack?: () => void }) {
  const [active, setActive] = useState<number | null>(null)
  const [sub, setSub] = useState<number | null>(null)
  const [subKeyed, setSubKeyed] = useState(false)
  const [asking, setAsking] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const subPanel = useRef<HTMLDivElement>(null)
  const subAnchor = useRef<HTMLElement | null>(null)
  const typed = useRef({ text: '', at: 0 })
  const last = useRef({ x: 0, y: 0 })
  const settle = useRef(0)
  const isEntry = (i: Item): i is Entry => i.type !== 'line'
  const spots = items.flatMap((item, i) => (isEntry(item) ? [i] : []))

  const focusAt = (i: number) => {
    setActive(i)
    box.current?.querySelector<HTMLElement>(`:scope > [data-i="${i}"]`)?.focus({ preventScroll: true })
  }
  /* After the panel is on screen: a hidden element can't take focus. */
  useEffect(() => {
    if (focusFirst) focusAt(spots[0])
    else box.current?.focus({ preventScroll: true })
    return () => clearTimeout(settle.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (asking === null) return
    const t = setTimeout(() => setAsking(null), 4000)
    return () => clearTimeout(t)
  }, [asking])

  const openSub = (i: number, viaKeys: boolean) => {
    subAnchor.current = box.current!.querySelector<HTMLElement>(`:scope > [data-i="${i}"]`)
    setSubKeyed(viaKeys)
    setSub(i)
  }
  const enterItem = (i: number) => {
    clearTimeout(settle.current)
    focusAt(i)
    if (asking !== i) setAsking(null)
    const item = items[i] as Entry
    if (sub !== null && sub !== i) setSub(null)
    if (item.items && !item.disabled) settle.current = window.setTimeout(() => openSub(i, false), 60)
  }
  /* Is the pointer inside the triangle from where it just was to the submenu's near edge? */
  const heading = (x: number, y: number) => {
    const r = subPanel.current?.getBoundingClientRect()
    if (sub === null || !r) return false
    const near = r.left > last.current.x ? r.left : r.right
    const from = last.current
    const toward = Math.sign(near - from.x) === Math.sign(x - from.x)
    if (!toward) return false
    const k = (x - from.x) / (near - from.x)
    return k >= 0 && k <= 1 && y >= from.y + (r.top - 12 - from.y) * k && y <= from.y + (r.bottom + 12 - from.y) * k
  }
  const select = (i: number, viaKeys: boolean) => {
    const item = items[i] as Entry
    if (item.disabled) return
    if (item.items) return openSub(i, viaKeys)
    if (item.confirm && asking !== i) return setAsking(i)
    item.onSelect?.()
    /* A tick can be changed several times in a row, so the menu stays. */
    if (item.checked === undefined) onDone()
  }

  return (
    <div
      ref={box}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      className="w-60 p-1.5 outline-none select-none"
      onKeyDown={(e) => {
        if (subPanel.current?.contains(e.target as Node)) return
        const here = active === null ? -1 : spots.indexOf(active)
        const to = e.key === 'ArrowDown' ? (here + 1) % spots.length : e.key === 'ArrowUp' ? (here <= 0 ? spots.length : here) - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? spots.length - 1 : null
        if (to !== null) { e.preventDefault(); setSub(null); setAsking(null); focusAt(spots[to]) }
        else if (e.key === 'ArrowRight' && active !== null && (items[active] as Entry).items) { e.preventDefault(); openSub(active, true) }
        else if (e.key === 'ArrowLeft' && onBack) { e.preventDefault(); e.stopPropagation(); onBack() }
        else if (e.key === 'Escape' && asking !== null) { e.preventDefault(); setAsking(null) }
        else if (e.key === 'Tab') { e.preventDefault(); onDone() }
        else if ((e.key === 'Enter' || e.key === ' ') && active !== null) { e.preventDefault(); select(active, true) }
        else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
          const now = e.timeStamp
          typed.current = { text: (now - typed.current.at > 600 ? '' : typed.current.text) + e.key.toLowerCase(), at: now }
          const word = typed.current.text
          const start = word.length === 1 ? here + 1 : Math.max(0, here)
          const hit = [...spots.slice(start), ...spots.slice(0, start)].find((i) => (items[i] as Entry).label.toLowerCase().startsWith(word))
          if (hit !== undefined) { setSub(null); focusAt(hit) }
        }
      }}
      onPointerLeave={() => { if (sub === null) { setActive(null); setAsking(null); box.current?.focus({ preventScroll: true }) } clearTimeout(settle.current) }}
    >
      {items.map((item, i) => {
        if (!isEntry(item)) return <div key={`line${i}`} role="separator" className="mx-2 my-1.5 h-px bg-line" />
        const Icon = item.icon
        const ask = asking === i
        return (
          <div
            key={item.id}
            data-i={i}
            role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked}
            aria-haspopup={item.items ? 'menu' : undefined}
            aria-expanded={item.items ? sub === i : undefined}
            aria-disabled={!!item.disabled || undefined}
            tabIndex={-1}
            onPointerMove={(e) => {
              /* They made it across, so forget the item they brushed past. */
              if (subPanel.current?.contains(e.target as Node)) return clearTimeout(settle.current)
              const { clientX: x, clientY: y } = e
              if (active !== i || (sub !== null && sub !== i)) {
                if (heading(x, y)) {
                  /* On the way to the submenu. If they stop here instead, this is what they wanted. */
                  clearTimeout(settle.current)
                  settle.current = window.setTimeout(() => enterItem(i), 140)
                } else enterItem(i)
              } else if (sub === i) { clearTimeout(settle.current) }
              last.current = { x, y }
            }}
            onClick={(e) => { if (!subPanel.current?.contains(e.target as Node)) select(i, false) }}
            className={cn(
              'relative flex h-8.5 cursor-default items-center gap-2.5 rounded-lg px-2.5 outline-none',
              active === i || sub === i ? 'bg-press' : '',
              item.confirm && (active === i || ask) && 'bg-bad-soft text-bad',
              ask && 'bg-bad text-surface',
              item.disabled && 'text-ink-3',
            )}
          >
            {item.checked !== undefined ? (
              <Check aria-hidden className={cn('size-4 shrink-0 transition-[opacity,scale] duration-120', item.checked ? 'opacity-100' : 'scale-75 opacity-0')} />
            ) : (
              Icon && <Icon aria-hidden className={cn('size-4 shrink-0', !(item.confirm && active === i) && 'text-ink-3')} />
            )}
            <Swap id={ask ? 'ask' : 'label'} className="min-w-0 flex-1"><span className={cn('whitespace-nowrap', ask && 'font-medium')}>{ask ? item.confirm : item.label}</span></Swap>
            <span className={cn('ml-auto text-[12.5px]', !ask && 'text-ink-3')}>{item.disabled ?? (ask ? '' : (item.hint ?? item.keys))}</span>
            {item.items && <ChevronRight aria-hidden className="-mr-1 size-4 text-ink-3" />}
            {item.items && (
              <Popover anchor={subAnchor as RefObject<HTMLElement | null>} open={sub === i} onClose={(why) => { if (why === 'escape') { setSub(null); focusAt(i) } }} side="beside" gap={4} panel={subPanel}>
                <List items={item.items} label={item.label} focusFirst={subKeyed} onDone={onDone} onBack={() => { setSub(null); focusAt(i) }} />
              </Popover>
            )}
          </div>
        )
      })}
    </div>
  )
}
