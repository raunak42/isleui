'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Column, type Problem, type Row, StateError } from '../components/state-error'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const first = ['Mara', 'Teo', 'Ines', 'Kofi', 'Hana', 'Lucas', 'Priya', 'Owen', 'Ruth', 'Jonas', 'Ana', 'Dev', 'Clara', 'Nadia', 'Sam', 'Elena', 'Joel', 'Maya', 'Leo', 'Ama']

const last = ['Lind', 'Brandt', 'Duarte', 'Mensah', 'Sato', 'Weber', 'Nair', 'Price', 'Adeyemi', 'Berg', 'Ribeiro', 'Kapoor', 'Moss', 'Haddad', 'Okoye', 'Varga', 'Marsh', 'Lindqvist', 'Reyes', 'Osei']

const plans = ['Studio', 'Solo', 'Team', 'Studio', 'Solo']

const pad = (n: number) => String(n).padStart(2, '0')

const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

const rows: Row[] = Array.from({ length: 1200 }, (_, i) => {
  const f = first[(i * 7) % first.length], l = last[(i * 13 + 5) % last.length]
  const d = new Date(2024, 0, 3 + ((i * 37) % 900))
  return { name: `${f} ${l}`, email: `${f}.${l}`.toLowerCase() + '@' + ['fieldnote.co', 'harborhall.org', 'northfold.com', 'figthistle.shop'][i % 4], joined: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, plan: plans[i % plans.length] }
})

rows[213] = { ...rows[213], name: 'Teo Brandt', email: 'teo@brandtjoinery.com', joined: '31/02/2026' }

rows[610] = { ...rows[610], joined: '30/02/2025' }

rows[867] = { ...rows[867], name: 'Hana Sato', email: 'hana.sato@@fieldnote.co' }

const columns: Column[] = [{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email', wide: true }, { key: 'joined', label: 'Joined' }, { key: 'plan', label: 'Plan', wide: true }]

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const daysIn = (m: number, y: number) => new Date(y, m, 0).getDate()

const parse = (v: string) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v); return m ? { d: +m[1], m: +m[2], y: +m[3] } : null }

const dateWhy = (v: string) => {
  const p = parse(v)
  if (!p) return 'Write it as day/month/year, like 28/02/2026'
  if (p.m < 1 || p.m > 12) return 'The month should be between 1 and 12'
  if (p.d < 1 || p.d > daysIn(p.m, p.y)) return `${months[p.m - 1]} ${p.y} has ${daysIn(p.m, p.y)} days`
}

const emailWhy = (v: string) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? undefined : (v.split('@').length > 2 ? 'There’s more than one @' : 'This doesn’t look like an email address'))

const check = (r: Row): Problem | undefined => {
  if (dateWhy(r.joined)) {
    const p = parse(r.joined)
    const end = p && p.m >= 1 && p.m <= 12 ? `${daysIn(p.m, p.y)}/${pad(p.m)}/${p.y}` : ''
    return {
      column: 'joined', code: 'invalid_date',
      title: 'this date doesn’t exist',
      why: p && p.m >= 1 && p.m <= 12 ? `“${r.joined}” would be the ${nth(p.d)} of ${months[p.m - 1]}, and ${months[p.m - 1]} ${p.y} only has ${daysIn(p.m, p.y)} days.` : `We can’t read “${r.joined}” as a date.`,
      suggest: end ? [end, `${pad(Math.min(p!.d, 31))}/${pad(p!.m + 1)}/${p!.y}`] : [],
      test: dateWhy,
      /* If you moved it to the last day of the month, do the same for the others. */
      same: (other, fixed) => { const f = parse(fixed), o = parse(other.joined); if (!f || !o || f.d !== daysIn(f.m, f.y) || dateWhy(other.joined) === undefined || o.m < 1 || o.m > 12) return undefined; return `${daysIn(o.m, o.y)}/${pad(o.m)}/${o.y}` },
    }
  }
  if (emailWhy(r.email)) return {
    column: 'email', code: 'invalid_email',
    title: 'this email has two @ signs',
    why: `“${r.email}” can’t receive mail as it is. It’s probably a slip of the finger.`,
    suggest: [r.email.replace(/@+/g, '@')],
    test: emailWhy,
  }
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <StateError key={round} file="clients-from-old-system.csv" rows={rows} columns={columns} name="name" check={check} noun={['row', 'rows']} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Start over</Button>
      </div>
    </Kit>
  )
}
