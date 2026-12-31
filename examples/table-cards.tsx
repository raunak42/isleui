'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { type Candidate, type Stage, TableCards } from '../components/table-cards'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { cn } from '../components/lib/cn'
import { dice } from '../components/lib/dice'

/* Sample content. The people and companies are made up. */
const first = ['Aiko', 'Bastien', 'Carmen', 'Darius', 'Elif', 'Femi', 'Gwen', 'Hamid', 'Isla', 'Joaquín', 'Kirsi', 'Luca', 'Mirela', 'Nnamdi', 'Oona', 'Priya', 'Rasmus', 'Saoirse', 'Tariq', 'Ulla', 'Valentina', 'Wendell', 'Ximena', 'Yosef', 'Zainab', 'Anouk', 'Bodhi', 'Celeste', 'Dev', 'Esther', 'Florian', 'Greer', 'Hiro', 'Ingrid', 'Jae', 'Kalani', 'Lior', 'Marisol', 'Nadia', 'Orla']

const last = ['Achebe', 'Bergström', 'Cabrera', 'Desai', 'Eklund', 'Fournier', 'Gutiérrez', 'Hoffmann', 'Ishikawa', 'Jovanović', 'Keane', 'Lund', 'Mbeki', 'Nieminen', "O'Hara", 'Park', 'Quintero', 'Rahman', 'Silva', 'Takeda', 'Uribe', 'Vasquez', 'Whitfield', 'Yamada', 'Zielinski', 'Amari', 'Brennan', 'Castellano', 'Dubois', 'Ferraro']

const roles = [
  ['Product designer', 92], ['Senior engineer', 138], ['Staff engineer', 172], ['Data analyst', 84], ['Support lead', 72], ['Engineering manager', 165], ['Content designer', 88], ['Mobile engineer', 128],
] as const

const cities = ['Lisbon', 'Berlin', 'Toronto', 'Nairobi', 'Remote', 'Melbourne', 'Mexico City', 'Seoul', 'Dublin', 'Oslo']

const recruiters = ['Maya Lindqvist', 'Tomás Reyes', 'Hannah Osei']

const roll = dice(23)

const used = new Set<string>()

const people: Candidate[] = Array.from({ length: 264 }, (_, i) => {
  let name = ''
  do name = `${first[Math.floor(roll() * first.length)]} ${last[Math.floor(roll() * last.length)]}`
  while (used.has(name))
  used.add(name)
  const [role, base] = roles[Math.floor(roll() * roles.length)]
  const r = roll()
  const stage: Stage = r < 0.42 ? 'applied' : r < 0.68 ? 'screen' : r < 0.88 ? 'interview' : r < 0.96 ? 'offer' : 'hired'
  const [f, l] = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '').split(' ')
  return {
    id: `c${i}`,
    name,
    email: `${f}.${l}@${['mail.example', 'inbox.example', 'post.example'][i % 3]}`,
    role,
    stage,
    score: Math.min(5, Math.round((2.6 + roll() * 2.1 + (stage === 'offer' || stage === 'hired' ? 0.15 : 0)) * 10) / 10),
    city: cities[Math.floor(roll() * cities.length)],
    /* Further along means they applied longer ago, so nobody has an offer the day they applied. */
    applied: Math.floor({ applied: 0, screen: 5, interview: 12, offer: 24, hired: 34 }[stage] + roll() ** 1.1 * { applied: 18, screen: 20, interview: 26, offer: 30, hired: 30 }[stage]),
    ask: Math.round((base * (0.85 + roll() * 0.35)) / 2) * 2,
    owner: recruiters[i % 3],
  }
})

const SIZES = [
  { name: 'Desk', w: 1040 },
  { name: 'Tablet', w: 700 },
  { name: 'Phone', w: 380 },
]

const MIN = 340

export const Demo = () => {
  const [round, setRound] = useState(0)
  const stage = useRef<HTMLDivElement>(null)
  const width = useMotionValue(1040)
  const [max, setMax] = useState(1040)
  const [shown, setShown] = useState(1040)
  const [dragging, setDragging] = useState(false)
  const [touch, setTouch] = useState(false)
  useMotionValueEvent(width, 'change', (v) => setShown(Math.round(v)))
  useEffect(() => {
    const el = stage.current!
    const fit = () => {
      /* Room for the handle beside it. */
      const m = el.clientWidth - 48
      setMax(m)
      if (width.get() > m) width.set(m)
    }
    fit()
    const o = new ResizeObserver(fit)
    o.observe(el)
    setTouch(matchMedia('(hover: none)').matches)
    return () => o.disconnect()
  }, [width])
  const clamp = (v: number) => Math.max(MIN, Math.min(max, v))
  const small = max < 520
  const go = (w: number) => animate(width, clamp(w), { type: 'spring', visualDuration: 0.6, bounce: 0 })
  const now = shown >= 800 ? 'Desk' : shown >= 520 ? 'Tablet' : 'Phone'

  return (
    <Kit>
      <div className="flex w-full max-w-[1040px] flex-col items-center gap-4">
        {!small && !touch && (
          <div className="flex items-center gap-3">
            <div role="group" aria-label="Try a width" className="relative flex rounded-[10px] bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--line)]">
              {/* One pill that slides along the row; it lives in the group itself so it never drifts when the page reflows. */}
              <motion.span
                aria-hidden
                initial={false}
                animate={{ x: Math.max(0, SIZES.findIndex((s) => s.name === now)) * 72, opacity: SIZES.some((s) => s.name === now) ? 1 : 0 }}
                transition={{ type: 'spring', visualDuration: 0.26, bounce: 0 }}
                className="absolute top-0.5 left-0.5 h-8 w-[72px] rounded-lg bg-raised shadow-1"
              />
              {SIZES.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  aria-pressed={now === s.name}
                  onClick={() => go(s.w)}
                  className={cn('press relative h-8 w-[72px] rounded-lg text-[13px] font-medium transition-colors', now === s.name ? 'text-ink' : 'text-ink-3 hover:text-ink')}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <span className="nums w-[64px] text-[12.5px] text-ink-3">{shown} px</span>
          </div>
        )}
        <div ref={stage} className="flex w-full justify-center">
          <motion.div style={{ width: small || touch ? '100%' : width }} className="relative">
            <TableCards key={round} title="Hiring, spring round" people={people} />
            {!small && !touch && (
              <motion.div
                role="separator"
                aria-orientation="vertical"
                aria-label="Width of the list. Drag, or use the arrow keys"
                aria-valuemin={MIN}
                aria-valuemax={max}
                aria-valuenow={shown}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.preventDefault()
                  e.currentTarget.setPointerCapture(e.pointerId)
                  setDragging(true)
                  const start = e.clientX
                  const from = width.get()
                  const el = e.currentTarget
                  /* Both edges move, because the list stays centered. */
                  const move = (m: PointerEvent) => width.set(clamp(from + (m.clientX - start) * 2))
                  const up = () => {
                    setDragging(false)
                    el.removeEventListener('pointermove', move)
                    el.removeEventListener('pointerup', up)
                    el.removeEventListener('pointercancel', up)
                  }
                  el.addEventListener('pointermove', move)
                  el.addEventListener('pointerup', up)
                  el.addEventListener('pointercancel', up)
                }}
                onKeyDown={(e) => {
                  const by = e.key === 'ArrowLeft' ? -40 : e.key === 'ArrowRight' ? 40 : 0
                  if (!by) return
                  e.preventDefault()
                  go(width.get() + by)
                }}
                className={cn('group/handle absolute top-1/2 -right-5 grid h-24 w-4 -translate-y-1/2 touch-none place-items-center rounded-full focus-visible:outline-offset-0', dragging ? 'cursor-grabbing' : 'cursor-grab')}
              >
                <span className={cn('h-12 w-1.5 rounded-full transition-[background-color,height] duration-150', dragging ? 'h-16 bg-ink-2' : 'bg-line-2 group-hover/handle:h-14 group-hover/handle:bg-ink-3')} />
              </motion.div>
            )}
          </motion.div>
        </div>
        <Button data-reset size="sm" variant="ghost" onClick={() => { go(1040); setRound((r) => r + 1) }}>Reset demo</Button>
      </div>
    </Kit>
  )
}
