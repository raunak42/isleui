'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Check, MapPin, Search } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useAnnouncer } from './ui/announcer'
import { Button } from './ui/button'
import { Fold } from './ui/fold'
import { Kit } from './ui/kit'
import { Marked } from './ui/marked'
import { cn } from './lib/cn'
import { ease } from './lib/motion'
import { match } from './lib/search'
import { useStill } from './lib/still'

export type Place = { street: string; town: string; postcode: string; /** This building has flats, so a flat number is needed. */ flats?: boolean; /** Where it is on the map, 0 to 600 across and 0 to 400 down. */ at: [number, number] }
export type Address = { street: string; flat: string; town: string; postcode: string }
type Field = keyof Address
type Props = {
  title: string
  note: string
  places: Place[]
  /** Postcode beginnings and the town each belongs to, to catch a postcode from somewhere else. */
  areas: Record<string, string>
  onSave?: (a: Address) => void
}
type Flight = { key: string; field: Field; text: string; x: number; y: number }

const FIELDS: { key: Field; label: string; auto: string }[] = [
  { key: 'street', label: 'Street address', auto: 'address-line1' },
  { key: 'flat', label: 'Flat', auto: 'address-line2' },
  { key: 'town', label: 'Town', auto: 'address-level2' },
  { key: 'postcode', label: 'Postcode', auto: 'postal-code' },
]
const EMPTY: Address = { street: '', flat: '', town: '', postcode: '' }
const POSTCODE = /\b([A-Z]{1,2}\d{1,2}[A-Z]?)\s?(\d[A-Z]{2})\b/i
const FLAT = /\b(?:flat|apt|apartment|unit|suite|#)\s*([\w-]+)/i
const area = (pc: string) => pc.match(/^[A-Z]{1,2}\d{1,2}/i)?.[0].toUpperCase() ?? ''

/**
 * One line in, a whole address out. Type or paste it the way you’d say it and each part flies down into its own
 * box, so you can see what went where. It notices the two things couriers hate: a building with flats and no
 * flat number, and a postcode that belongs to a different town. The map shows where it will actually go.
 */
export function AddressField({ title, note, places, areas, onSave }: Props) {
  const [line, setLine] = useState('')
  const [value, setValue] = useState<Address>(EMPTY)
  const [place, setPlace] = useState<Place | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [flights, setFlights] = useState<Flight[]>([])
  const [glow, setGlow] = useState<Field[]>([])
  const [saved, setSaved] = useState(false)
  const card = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const mirror = useRef<HTMLSpanElement>(null)
  const boxes = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const id = useId()
  const still = useStill()
  const [say, region] = useAnnouncer()

  const q = line.trim()
  const found = q.length > 1 && !place
    ? places.flatMap((p) => { const text = `${p.street}, ${p.town} ${p.postcode}`; const hit = match(q.replace(/,/g, ' '), text); return hit ? [{ p, text, hit }] : [] }).sort((a, b) => b.hit.score - a.hit.score).slice(0, 5)
    : []
  const at = Math.min(active, Math.max(0, found.length - 1))

  /** Works out which part of a line is which, and fills the gaps from what it knows. */
  const parse = (raw: string, known?: Place) => {
    let rest = raw
    const out: Address = { ...EMPTY }
    const pc = rest.match(POSTCODE)
    if (pc) { out.postcode = `${pc[1]} ${pc[2]}`.toUpperCase(); rest = rest.replace(pc[0], ' ') }
    const flat = rest.match(FLAT)
    if (flat) { out.flat = `Flat ${flat[1]}`; rest = rest.replace(flat[0], ' ') }
    const parts = rest.split(/[,\n]+/).map((s) => s.trim()).filter(Boolean)
    const towns = [...new Set(places.map((p) => p.town))]
    const town = parts.find((s) => towns.some((t) => t.toLowerCase() === s.toLowerCase()))
    if (town) { out.town = towns.find((t) => t.toLowerCase() === town.toLowerCase())!; parts.splice(parts.indexOf(town), 1) }
    /* What's left that starts with a number is the street. A bare number before it is a flat. */
    const st = parts.findIndex((s) => /^\d+[a-z]?\s+\D/i.test(s))
    if (st >= 0) { out.street = parts[st]; parts.splice(st, 1) }
    if (!out.flat) { const n = parts.findIndex((s) => /^\d+[a-z]?$/i.test(s)); if (n >= 0) { out.flat = `Flat ${parts[n]}`; parts.splice(n, 1) } }
    if (!out.town && parts.length) out.town = parts.pop()!
    if (!out.street && parts.length) out.street = parts.shift()!
    const hit = known ?? places.find((p) => out.street && p.street.toLowerCase() === out.street.toLowerCase().replace(/\s+/g, ' '))
    if (hit) { out.street = hit.street; out.town ||= hit.town; out.postcode ||= hit.postcode }
    return { out, hit: hit ?? null }
  }

  /** The text of each part, measured where it sits in the line, so it can fly from exactly there. */
  const from = (text: string, whole: string) => {
    const m = mirror.current, base = card.current?.getBoundingClientRect()
    if (!m || !base || !text) return null
    const i = whole.toLowerCase().indexOf(text.toLowerCase().replace(/^flat /, ''))
    if (i < 0) return null
    m.textContent = ''
    const before = document.createTextNode(whole.slice(0, i)), word = document.createElement('span')
    word.textContent = whole.slice(i, i + text.replace(/^flat /i, '').length)
    m.append(before, word)
    const r = word.getBoundingClientRect(), field = input.current!
    if (r.right > field.getBoundingClientRect().right || r.left < field.getBoundingClientRect().left) return null
    return { x: r.left - base.left, y: r.top - base.top }
  }

  const fill = (raw: string, known?: Place) => {
    const { out, hit } = parse(raw, known)
    const shown = known ? `${known.street}, ${known.town} ${known.postcode}` : raw
    if (known) setLine(shown)
    /* Fly after the line has its final text, so the words leave from where you can see them. */
    requestAnimationFrame(() => {
      const fl: Flight[] = []
      if (!still) for (const f of FIELDS) {
        const text = out[f.key]
        const o = text ? from(text, input.current?.value ?? shown) : null
        if (o) fl.push({ key: `${f.key}-${Date.now()}`, field: f.key, text: out[f.key], ...o })
      }
      setFlights(fl)
      setValue(out)
      setPlace(hit)
      setOpen(false)
      setSaved(false)
      const filled = FIELDS.filter((f) => out[f.key])
      setGlow(filled.map((f) => f.key))
      setTimeout(() => setGlow([]), 1400)
      say(`Filled ${filled.map((f) => f.label.toLowerCase()).join(', ')}${hit?.flats && !out.flat ? '. This building has flats. Add your flat number' : ''}`)
    })
  }

  /* Each part flies from its place in the line down into its box, and lands where its text will sit. */
  const sky = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!flights.length) return
    const base = card.current!.getBoundingClientRect()
    sky.current!.querySelectorAll<HTMLElement>('[data-fly]:not([data-off])').forEach((el, i) => {
      el.dataset.off = ''
      const f = flights.find((x) => x.key === el.dataset.fly)!
      const box = boxes.current[f.field]
      const done = () => setFlights((all) => all.filter((x) => x.key !== f.key))
      if (!box) return done()
      const r = box.getBoundingClientRect()
      const pad = parseFloat(getComputedStyle(box).paddingLeft)
      const dx = r.left + pad - base.left - f.x, dy = r.top + (r.height - el.offsetHeight) / 2 - base.top - f.y
      el.animate([
        { transform: 'translate(0, 0)', opacity: 1, offset: 0 },
        { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 14}px)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${dx}px, ${dy}px)`, opacity: 1 },
      ], { duration: 620, delay: i * 70, easing: 'cubic-bezier(0.45, 0.05, 0.2, 1)', fill: 'both' }).onfinish = done
    })
  }, [flights])
  const flying = (f: Field) => flights.some((x) => x.field === f)

  const mismatch = value.postcode && value.town && areas[area(value.postcode)] && areas[area(value.postcode)].toLowerCase() !== value.town.toLowerCase() ? areas[area(value.postcode)] : null
  const needsFlat = !!place?.flats && !value.flat.trim()
  const complete = !!(value.street && value.town && value.postcode) && !mismatch
  const set = (k: Field, v: string) => { setValue((a) => ({ ...a, [k]: v })); setSaved(false) }

  return (
    <Kit>
      <section ref={card} aria-labelledby={`${id}-t`} className="relative grid w-full max-w-[880px] overflow-hidden rounded-[26px] bg-surface shadow-2 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="p-7 max-sm:p-5">
          <h3 id={`${id}-t`} className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
          <p className="mt-0.5 text-[13px] text-ink-3">{note}</p>

          <label htmlFor={`${id}-line`} className="mt-5 block text-[13px] text-ink-2">The whole address, on one line</label>
          <div className="relative mt-1.5">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-3" />
            <input
              ref={input}
              id={`${id}-line`}
              role="combobox"
              aria-expanded={open && found.length > 0}
              aria-controls={`${id}-list`}
              aria-activedescendant={open && found.length ? `${id}-o${at}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              placeholder="Start typing, or paste it"
              value={line}
              onChange={(e) => { setLine(e.target.value); setPlace(null); setOpen(true); setActive(0) }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text').replace(/\s*\n\s*/g, ', ').trim()
                if (!/,/.test(text) && !POSTCODE.test(text)) return
                e.preventDefault()
                setLine(text)
                fill(text)
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  if (found.length) setActive((at + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length)
                  setOpen(true)
                } else if (e.key === 'Enter') {
                  e.preventDefault()
                  if (open && found.length) fill(found[at].text, found[at].p)
                  else if (q) fill(q)
                } else if (e.key === 'Escape') setOpen(false)
              }}
              className="h-12 w-full rounded-[14px] bg-surface pr-4 pl-10 text-[15px] shadow-[inset_0_0_0_1px_var(--line-2)] transition-shadow duration-150 outline-none focus:shadow-[inset_0_0_0_1.5px_var(--ink),0_0_0_4px_var(--hover)]"
            />
            {/* An invisible copy of the line, laid over it, to find where each word sits. */}
            <span aria-hidden className="pointer-events-none invisible absolute inset-y-0 right-4 left-10 flex items-center overflow-hidden text-[15px] whitespace-pre">
              <span ref={mirror} />
            </span>
            <AnimatePresence>
              {open && found.length > 0 && (
                <motion.div
                  id={`${id}-list`}
                  role="listbox"
                  aria-label="Addresses"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease } }}
                  exit={{ opacity: 0, transition: { duration: 0.1, ease } }}
                  className="absolute inset-x-0 top-full z-20 mt-1.5 rounded-[14px] bg-raised p-1.5 shadow-3"
                  onPointerDown={(e) => e.preventDefault()}
                >
                  {found.map((f, i) => (
                    <div key={f.text} id={`${id}-o${i}`} role="option" aria-selected={i === at} onPointerMove={() => setActive(i)} onClick={() => fill(f.text, f.p)} className={cn('flex h-11 cursor-pointer items-center gap-3 rounded-[10px] px-2.5', i === at && 'bg-press')}>
                      <MapPin aria-hidden className="size-4 shrink-0 text-ink-3" />
                      <span className="min-w-0 truncate text-[14px]"><Marked text={f.text} marks={f.hit.marks} /></span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-5 grid grid-cols-6 gap-x-3 gap-y-3.5 max-sm:grid-cols-1">
            {FIELDS.map((f) => (
              <label key={f.key} className={cn('block max-sm:col-span-1', f.key === 'street' || f.key === 'town' ? 'col-span-4' : 'col-span-2')}>
                <span className="block text-[12.5px] text-ink-3">{f.label}</span>
                <input
                  ref={(el) => { boxes.current[f.key] = el }}
                  autoComplete={f.auto}
                  value={value[f.key]}
                  onChange={(e) => set(f.key, e.target.value)}
                  aria-invalid={(f.key === 'postcode' && !!mismatch) || undefined}
                  className={cn(
                    'mt-1 h-11 w-full rounded-[12px] px-3.5 text-[15px] outline-none transition-[background-color,box-shadow,color] duration-500',
                    glow.includes(f.key) ? 'bg-[color-mix(in_oklab,var(--surface),oklch(0.82_0.08_190)_22%)]' : 'bg-sunken',
                    'shadow-[inset_0_0_0_1px_var(--line)] focus:bg-surface focus:shadow-[inset_0_0_0_1.5px_var(--ink),0_0_0_4px_var(--hover)] focus:duration-150',
                    flying(f.key) && 'text-transparent transition-[background-color,box-shadow]',
                    f.key === 'flat' && needsFlat && 'shadow-[inset_0_0_0_1.5px_var(--warn)]',
                    f.key === 'postcode' && mismatch && 'shadow-[inset_0_0_0_1.5px_var(--warn)]',
                  )}
                />
              </label>
            ))}
          </div>

          <div aria-live="polite">
            <AnimatePresence initial={false}>
              {needsFlat && (
                <Fold key="flat">
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-[12px] bg-warn-soft py-2 pr-2 pl-3.5 text-[13px] text-warn">
                    <span className="text-pretty">{place!.street} has flats. Add yours so the courier can find you.</span>
                    <Button size="sm" onClick={() => boxes.current.flat?.focus()}>Add flat</Button>
                  </div>
                </Fold>
              )}
              {mismatch && (
                <Fold key="pc">
                  <div className="mt-4 flex items-center justify-between gap-3 rounded-[12px] bg-warn-soft py-2 pr-2 pl-3.5 text-[13px] text-warn">
                    <span className="text-pretty">{value.postcode} is in {mismatch}, not {value.town}.</span>
                    <Button size="sm" onClick={() => { set('town', mismatch); say(`Town changed to ${mismatch}`) }}>Use {mismatch}</Button>
                  </div>
                </Fold>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-5 flex items-center justify-end gap-3 border-t border-line pt-4">
            <span className="mr-auto text-[12.5px] text-ink-3">{saved ? 'Saved for this order' : place ? 'Found on the map' : value.street ? 'Not on our map, but it can still be delivered' : ' '}</span>
            <Button variant="solid" disabled={!complete} className={cn('h-9 px-4', !complete && 'bg-sunken text-ink-3 opacity-100 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-sunken')} onClick={() => { onSave?.(value); setSaved(true); say('Address saved') }}>{saved ? <><Check className="size-4" /> Saved</> : 'Use this address'}</Button>
          </div>
        </div>

        <Map place={place} still={still} />

        <div ref={sky} aria-hidden className="pointer-events-none absolute inset-0 z-30">
          {flights.map((f) => (
            <span key={f.key} data-fly={f.key} className="absolute rounded-[5px] bg-[color-mix(in_oklab,var(--surface),oklch(0.82_0.08_190)_30%)] px-0.5 text-[15px] leading-6 whitespace-nowrap text-ink shadow-1" style={{ left: f.x - 2, top: f.y }}>{f.text}</span>
          ))}
        </div>
        {region}
      </section>
    </Kit>
  )
}

/* The town of the demo, drawn once. Water on the west, a river through the middle, a high street running
   inland, blocks of houses in between. Everything is soft and low in contrast, so the pin is what you see. */
const coast = (y: number) => 150 + Math.sin(y / 60) * 18 + Math.sin(y / 23) * 4
const river = (x: number) => 175 + Math.sin((x - 160) / 90) * 26 - (x - 160) * 0.18
const high = (x: number) => 330 - (x - 200) * 0.66
const BLOCKS = (() => {
  const out: [number, number, number, number][] = []
  for (let x = 160; x < 900; x += 40) for (let y = -200; y < 640; y += 36) {
    /* A cheap, steady scatter, so the blocks vary without changing between renders. */
    const r = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
    if (r < 0.12) continue
    const w = r > 0.82 ? 34 : 24 + Math.round(r * 10), h = r > 0.9 ? 30 : 20 + Math.round(((r * 7) % 1) * 8)
    if (x < coast(y + h / 2) + 30) continue
    if (Math.abs(y + h / 2 - river(x + w / 2)) < 28) continue
    if (Math.abs(y + h / 2 - high(x + w / 2)) < 20) continue
    if ((x > 360 && x < 460 && y > 40 && y < 130) || (x > 228 && x < 310 && y > 280 && y < 370)) continue
    out.push([x, y, w, h])
  }
  return out
})()
const line = (f: (t: number) => [number, number], a: number, b: number, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = f(a + ((b - a) * i) / n); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` }).join(' ')
const TREES = [[384, 70], [404, 92], [428, 66], [440, 104], [396, 112], [252, 300], [276, 326], [258, 348], [290, 296]]

/** A small map that glides to the address and drops a pin, with a ring of ripples where it lands. */
function Map({ place, still }: { place: Place | null; still: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 320, h: 400 })
  useLayoutEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize({ w: el.offsetWidth, h: el.offsetHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const zoom = place ? 1.7 : 0.82
  const cx = place ? place.at[0] : 300, cy = place ? place.at[1] : 215
  const spring = { visualDuration: 0.9, bounce: 0 }
  /* The drawing starts 300 to the left of and 200 above the town's origin. */
  const x = useSpring(size.w / 2 - (cx + 300) * zoom, spring)
  const y = useSpring(size.h / 2 - (cy + 200) * zoom, spring)
  const s = useSpring(zoom, spring)
  useEffect(() => {
    const to = [size.w / 2 - (cx + 300) * zoom, size.h / 2 - (cy + 200) * zoom, zoom]
    if (still) { x.jump(to[0]); y.jump(to[1]); s.jump(to[2]) } else { x.set(to[0]); y.set(to[1]); s.set(to[2]) }
  }, [cx, cy, zoom, size, still, x, y, s])
  const drop = useMotionValue(0)
  useEffect(() => { if (place && !still) { drop.set(0); const a = animate(drop, 1, { duration: 0.6, delay: 0.55, ease: [0.5, 0, 0.75, 0] }); return () => a.stop() } drop.set(1) }, [place, still, drop])
  /* The pin falls the last 60px and stops dead, like something set down rather than bounced. */
  const pinY = useTransform(drop, (v) => -60 * (1 - v))
  const water = 'color-mix(in oklab, var(--surface), oklch(0.8 0.08 195) 38%)'
  const deep = 'color-mix(in oklab, var(--surface), oklch(0.7 0.09 205) 46%)'
  const road = 'color-mix(in oklab, var(--surface), white 75%)'
  return (
    <div ref={box} aria-hidden className="relative min-h-[300px] overflow-hidden bg-[color-mix(in_oklab,var(--surface),oklch(0.9_0.03_85)_42%)] max-md:order-first max-md:min-h-[200px] in-data-[theme=dark]:bg-[color-mix(in_oklab,var(--surface),oklch(0.55_0.03_85)_12%)]">
      <motion.svg width={1200} height={840} viewBox="-300 -200 1200 840" className="absolute top-0 left-0 origin-top-left" style={{ x, y, scale: s }}>
        <defs>
          <linearGradient id="ia-sea" x1="1" x2="0"><stop offset="0" stopColor={water} /><stop offset="1" stopColor={deep} /></linearGradient>
        </defs>
        <path d={`${line((t) => [coast(t), t], -220, 660)} L-320 660 L-320 -220 Z`} fill="url(#ia-sea)" />
        {/* A pale band of sand along the shore. */}
        <path d={line((t) => [coast(t) + 2, t], -220, 660)} fill="none" stroke="color-mix(in oklab, var(--surface), oklch(0.93 0.04 85) 70%)" strokeWidth={9} className="in-data-[theme=dark]:opacity-25" />
        <g fill="oklch(1 0 0 / 0.22)" className="in-data-[theme=dark]:opacity-30">
          <ellipse cx={60} cy={120} rx={46} ry={5} /><ellipse cx={20} cy={300} rx={60} ry={6} /><ellipse cx={100} cy={420} rx={36} ry={4} />
        </g>
        <g fill="color-mix(in oklab, var(--surface), white 55%)" className="in-data-[theme=dark]:opacity-[0.13]">
          {BLOCKS.map(([bx, by, w, h], i) => <rect key={i} x={bx} y={by} width={w} height={h} rx={6} />)}
        </g>
        <g fill="color-mix(in oklab, var(--surface), oklch(0.8 0.08 150) 40%)">
          <rect x={364} y={48} width={92} height={78} rx={18} />
          <rect x={232} y={284} width={74} height={82} rx={18} />
        </g>
        <g fill="color-mix(in oklab, var(--surface), oklch(0.62 0.09 150) 45%)">
          {TREES.map(([tx, ty], i) => <circle key={i} cx={tx} cy={ty} r={6 + (i % 3)} />)}
        </g>
        <path d={line((t) => [t, river(t)], 140, 900)} fill="none" stroke={water} strokeWidth={18} strokeLinecap="round" />
        <path d={line((t) => [t, high(t)], 178, 900, 2)} fill="none" stroke={road} strokeWidth={9} strokeLinecap="round" className="in-data-[theme=dark]:opacity-[0.16]" />
        <path d={line((t) => [coast(t) + 24, t], -220, 660)} fill="none" stroke={road} strokeWidth={7} strokeLinecap="round" className="in-data-[theme=dark]:opacity-[0.16]" />
        <g className="fill-ink-2" fontSize={11} fontWeight={600} letterSpacing="0.02em">
          <text x={600} y={40}>Larkspur</text>
          <text x={250} y={250}>Port Ellis</text>
          <text x={350} y={430}>Fenwick Quay</text>
        </g>
        <g className="fill-ink-3" fontSize={9.5} fontWeight={500}>
          <text transform={`translate(${coast(60) + 30} 40) rotate(86)`}>Harbor Row</text>
          <text transform={`translate(520 ${high(520) - 7}) rotate(-33.4)`}>High Street</text>
          <text x={-30} y={240} className="fill-[color-mix(in_oklab,var(--ink-3),oklch(0.45_0.08_205)_50%)]" fontStyle="oblique 8deg" fontSize={11}>Ellis Sound</text>
        </g>
      </motion.svg>

      {/* The pin stays in the middle; the town moves under it. */}
      <AnimatePresence>
        {place && (
          <motion.div key={place.street} className="absolute top-1/2 left-1/2" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
            {[0, 1].map((k) => (
              <motion.span key={k} className="absolute size-16 -translate-1/2 rounded-full border-2 border-[oklch(0.72_0.09_195)]" initial={{ scale: 0.1, opacity: 0 }} animate={still ? { opacity: 0 } : { scale: [0.1, 1], opacity: [0, 0.7, 0] }} transition={{ duration: 1.2, delay: 1.1 + k * 0.25, ease: 'easeOut' }} />
            ))}
            <motion.span className="absolute h-[6px] w-4 -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[oklch(0_0_0/0.25)] blur-[1.5px]" style={{ scale: drop, opacity: drop }} />
            <motion.svg width={30} height={40} viewBox="0 0 30 40" className="absolute -translate-x-1/2 -translate-y-full drop-shadow-[0_6px_8px_oklch(0_0_0/0.25)]" style={{ y: pinY, opacity: drop }}>
              <path d="M15 39 C15 39 2 24 2 15 A13 13 0 0 1 28 15 C28 24 15 39 15 39 Z" className="fill-ink" />
              <circle cx={15} cy={15} r={5} className="fill-surface" />
            </motion.svg>
          </motion.div>
        )}
      </AnimatePresence>
      {!place && <p className="absolute top-4 left-1/2 -translate-x-1/2 rounded-full bg-surface/85 px-3 py-1 text-[12.5px] whitespace-nowrap text-ink-2 shadow-1 backdrop-blur-sm">The map follows what you type</p>}
    </div>
  )
}
