'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CalendarClock, FileText, Hand, Inbox } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ShellSidebar, type Workspace } from '../components/shell-sidebar'
import { Avatar } from '../components/ui/avatar'
import { Kit } from '../components/ui/kit'
import { RollingNumber } from '../components/ui/rolling-number'
import { cn } from '../components/lib/cn'
import { fold } from '../components/lib/motion'

/* Sample content. The people and companies are made up. */
type Row = { id: string; ws: string; who: string; title: string; sub: string; when: string; place?: string; unread?: boolean; yours?: boolean; draft?: boolean; later?: boolean }

const spaces = [
  { id: 'halden', name: 'Halden Studio', hue: 182, note: '14 people', projects: [['catalog', 'Spring catalog', 182], ['atlas', 'Atlas rebrand', 300], ['harbor', 'Harbor signage', 78], ['notes', 'Field notes', 245]] },
  { id: 'norrow', name: 'Norrow Press', hue: 352, note: '6 people', projects: [['autumn', 'Autumn list', 352], ['translation', 'Translation desk', 200], ['covers', 'Cover art', 52]] },
  { id: 'ashby', name: 'Ashby & Vale', hue: 248, note: '23 people', projects: [['kingsway', 'Kingsway lofts', 248], ['mill', 'Mill Lane survey', 150], ['permits', 'Planning permits', 30], ['site', 'Site photos', 200]] },
] as const

const start: Row[] = [
  { id: 'h1', ws: 'halden', who: 'Marta Okafor', title: 'Cover proofs are back from the printer', sub: 'The blue came out warmer than the screen. Two options attached.', when: '9:41', place: 'catalog', unread: true, yours: true },
  { id: 'h2', ws: 'halden', who: 'Jun Tanaka', title: 'Wayfinding sizes for the north pier', sub: 'Could you check the 1:20 drawings before Thursday?', when: '9:12', place: 'harbor', unread: true, yours: true },
  { id: 'h3', ws: 'halden', who: 'Elise Moreau', title: 'Atlas logo, round three', sub: 'I tightened the counter on the a. Feels calmer now.', when: '8:30', place: 'atlas', unread: true },
  { id: 'h4', ws: 'halden', who: 'Sam Whitlock', title: 'Paper samples arrived', sub: 'Left them on your desk. The 120gsm is lovely.', when: 'Yesterday', place: 'catalog', unread: true },
  { id: 'h5', ws: 'halden', who: 'Priya Raman', title: 'Notes from the Bergen visit', sub: 'Photos of the old ferry signs, and a few ideas.', when: 'Yesterday', place: 'notes' },
  { id: 'h6', ws: 'halden', who: 'Leo Brandt', title: 'Invoice for the March shoot', sub: 'Paid, thank you. Receipt attached.', when: 'Mon', place: 'catalog' },
  { id: 'h7', ws: 'halden', who: 'You', title: 'Catalog intro, second draft', sub: 'Every spring we go back to the harbor…', when: 'Draft', place: 'catalog', draft: true },
  { id: 'h8', ws: 'halden', who: 'You', title: 'Monthly note to the team', sub: 'Goes out Friday at 9:00', when: 'Fri', later: true },
  { id: 'n1', ws: 'norrow', who: 'Agnes Holm', title: 'Translation of chapter four is in', sub: 'Two idioms I wasn’t sure about. I’ve marked them.', when: '10:02', place: 'translation', unread: true, yours: true },
  { id: 'n2', ws: 'norrow', who: 'Ruth Abara', title: 'Autumn list running order', sub: 'Moved the poetry up. Tell me if that feels wrong.', when: '8:55', place: 'autumn', unread: true },
  { id: 'n3', ws: 'norrow', who: 'Ola Nilsen', title: 'Cover sketches for “Low Water”', sub: 'Three directions, pencil only for now.', when: 'Tue', place: 'covers' },
  { id: 'n4', ws: 'norrow', who: 'You', title: 'Letter to the booksellers', sub: 'Dear friends, this autumn…', when: 'Draft', place: 'autumn', draft: true },
  { id: 'a1', ws: 'ashby', who: 'Tom Achebe', title: 'Survey results for Mill Lane', sub: 'Ground is softer than we hoped on the east side.', when: '9:20', place: 'mill', unread: true },
  { id: 'a2', ws: 'ashby', who: 'Hana Sato', title: 'Permit drawings need a signature', sub: 'The council wants them by the 14th.', when: '8:47', place: 'permits', unread: true, yours: true },
  { id: 'a3', ws: 'ashby', who: 'Grace Lindqvist', title: 'Kingsway lofts, light study', sub: 'Morning sun reaches the third floor by 8:10.', when: 'Mon', place: 'kingsway' },
  { id: 'a4', ws: 'ashby', who: 'Felix Mora', title: 'Site photos from Tuesday', sub: '42 photos, the scaffold is up on the south face.', when: 'Tue', place: 'site', unread: true },
]

const later: Omit<Row, 'when'>[] = [
  { id: 'x1', ws: 'halden', who: 'Elise Moreau', title: 'Atlas colors, a quieter green', sub: 'Tried it on the shop front. Much better in daylight.', place: 'atlas', unread: true },
  { id: 'x2', ws: 'norrow', who: 'Ruth Abara', title: 'Could you sign off the autumn list?', sub: 'Printer needs the final order by Monday.', place: 'autumn', unread: true, yours: true },
  { id: 'x3', ws: 'halden', who: 'Sam Whitlock', title: 'Printer can do the 14th', sub: 'They’ll hold the press for us if we confirm today.', place: 'catalog', unread: true, yours: true },
  { id: 'x4', ws: 'ashby', who: 'Felix Mora', title: 'Crane booked for Thursday', sub: 'From 7:00 to 11:00. Road closure is approved.', place: 'site', unread: true },
  { id: 'x5', ws: 'halden', who: 'Priya Raman', title: 'Bergen photos, part two', sub: 'The ones from the fish market, as promised.', place: 'notes', unread: true },
]

const workspaces = (rows: Row[]): Workspace[] =>
  spaces.map((s) => {
    const mine = rows.filter((r) => r.ws === s.id)
    return {
      id: s.id,
      name: s.name,
      hue: s.hue,
      note: s.note,
      groups: [
        {
          items: [
            { id: 'inbox', label: 'Inbox', icon: Inbox, count: mine.filter((r) => r.unread).length },
            { id: 'yours', label: 'Waiting on you', icon: Hand, count: mine.filter((r) => r.yours).length, yours: true },
            { id: 'drafts', label: 'Drafts', icon: FileText },
            { id: 'later', label: 'Scheduled', icon: CalendarClock },
          ],
        },
        { label: 'Projects', items: s.projects.map(([id, label, hue]) => ({ id, label, hue, count: mine.filter((r) => r.place === id && r.unread).length })) },
      ],
    }
  })

export const Demo = () => {
  const [rows, setRows] = useState(start)
  const [ws, setWs] = useState('halden')
  const [place, setPlace] = useState('inbox')
  const [fresh, setFresh] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)

  /* New things arrive every few seconds, only while you can see it. */
  useEffect(() => {
    let seen = false
    let next = 0
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting })
    look.observe(box.current!)
    const t = setInterval(() => {
      if (!seen || document.hidden || next >= later.length) return
      const row = { ...later[next++], when: 'Now' }
      setRows((all) => [row, ...all])
      setFresh(row.id)
    }, 6500)
    return () => { clearInterval(t); look.disconnect() }
  }, [])

  const list = rows.filter((r) => r.ws === ws && (place === 'inbox' ? !r.draft && !r.later : place === 'yours' ? r.yours : place === 'drafts' ? r.draft : place === 'later' ? r.later : r.place === place && !r.draft))
  const unread = rows.filter((r) => r.ws === ws && r.unread).length
  const space = spaces.find((s) => s.id === ws)!
  const project = (id?: string) => space.projects.find((p) => p[0] === id)

  const read = (r: Row) => setRows((all) => all.map((x) => (x.id === r.id ? { ...x, unread: false } : x)))
  const done = (r: Row) => setRows((all) => all.map((x) => (x.id === r.id ? { ...x, yours: false, unread: false } : x)))

  return (
    <Kit>
      <div ref={box} className="w-full max-w-[1000px]">
        <ShellSidebar
          workspaces={workspaces(rows)}
          workspace={ws}
          onWorkspace={(id) => { setWs(id); setPlace((p) => (['inbox', 'yours', 'drafts', 'later'].includes(p) ? p : 'inbox')) }}
          active={place}
          onActive={setPlace}
          user={{ name: 'Nadia Ferreira', note: 'nadia@halden.studio' }}
          actions={<span className="nums shrink-0 text-[12.5px] text-ink-3"><RollingNumber value={String(unread)} /> unread</span>}
          className="h-[600px] max-sm:h-[580px]"
        >
          <ul className="px-2 pb-2">
            <AnimatePresence initial={false}>
              {list.map((r) => {
                const p = project(r.place)
                return (
                  <motion.li key={r.id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: { height: fold, opacity: { ...fold, delay: 0.05 } } }} exit={{ height: 0, opacity: 0, transition: fold }} className="overflow-clip">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => read(r)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); read(r) } }}
                      onAnimationEnd={() => fresh === r.id && setFresh(null)}
                      className={cn('group relative flex cursor-pointer gap-3 rounded-[10px] py-2.5 pr-3 pl-6 outline-offset-[-2px] transition-colors hover:bg-hover max-sm:pl-5', fresh === r.id && 'animate-[hv-log-fresh_2.4s_ease-out_both] [--live-soft:var(--sunken)]')}
                    >
                      <span aria-hidden className={cn('absolute top-[22px] left-2.5 size-1.5 rounded-full bg-info transition-[opacity,scale] duration-200 max-sm:left-2', r.unread ? 'opacity-100' : 'scale-50 opacity-0')} />
                      {r.who === 'You' ? <span className="grid size-8 shrink-0 place-items-center rounded-full bg-sunken text-ink-3 shadow-[inset_0_0_0_1px_var(--line)]"><FileText className="size-3.5" /></span> : <Avatar name={r.who} size={32} />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className={cn('min-w-0 flex-1 truncate text-[13.5px]', r.unread ? 'font-semibold text-ink' : 'font-medium text-ink-2')}>{r.title}</span>
                          <span className="nums shrink-0 text-[12px] text-ink-3">{r.when}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[13px] text-ink-2">{r.sub}</p>
                        <div className="mt-1.5 flex items-center gap-2 text-[12px] text-ink-3">
                          <span className="truncate max-sm:hidden">{r.who}</span>
                          {p && <><span aria-hidden className="max-sm:hidden">·</span><span className="flex min-w-0 items-center gap-1.5"><span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: `light-dark(oklch(0.72 0.1 ${p[2]}), oklch(0.74 0.1 ${p[2]}))` }} /><span className="truncate">{p[1]}</span></span></>}
                          {r.yours && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); done(r) }}
                              className="press hit ml-auto h-6 shrink-0 rounded-md bg-live-soft px-2 text-[12px] font-medium text-live-ink hover:bg-live/40 dark:text-live"
                            >
                              Mark done
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.li>
                )
              })}
            </AnimatePresence>
            {list.length === 0 && <li className="grid h-60 place-items-center text-center text-[13px] text-ink-3">Nothing here. Enjoy the quiet.</li>}
          </ul>
        </ShellSidebar>
      </div>
    </Kit>
  )
}
