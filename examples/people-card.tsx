'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { PeopleCard, type Teammate } from '../components/people-card'

/* Sample content. The people and companies are made up. */
const people: Teammate[] = [
  { id: 'ines', name: 'Ines Carvalho', role: 'Photo editor', city: 'Lisbon', zone: 'Europe/Lisbon', hours: [9 * 60, 18 * 60], replies: '20 minutes', together: { count: 14, last: 'the Azores cover', ago: '3 days ago' } },
  { id: 'mei', name: 'Mei Okada', role: 'Writer', city: 'Osaka', zone: 'Asia/Tokyo', hours: [10 * 60, 19 * 60], replies: 'an hour', together: { count: 6, last: 'the night trains piece', ago: 'last week' } },
  { id: 'tomas', name: 'Tomás Rivera', role: 'Maps and layout', city: 'Mexico City', zone: 'America/Mexico_City', hours: [8 * 60 + 30, 17 * 60 + 30], days: [2, 3, 4, 5, 6], replies: '10 minutes', together: { count: 22, last: 'the Oaxaca walking map', ago: 'yesterday' } },
  { id: 'june', name: 'June Harlow', role: 'Copy editor', city: 'Auckland', zone: 'Pacific/Auckland', hours: [8 * 60, 16 * 60 + 30], replies: '30 minutes', together: { count: 9, last: 'the spring issue style sheet', ago: '2 weeks ago' } },
]

const hourIn = (zone: string) => +new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', hour: 'numeric' }).format(Date.now())

const brightest = () => people.reduce((a, b) => (Math.abs(hourIn(b.zone) - 12) < Math.abs(hourIn(a.zone) - 12) ? b : a)).id

export const Demo = () => <PeopleCard people={people} initial={brightest()} onSend={() => new Promise((r) => setTimeout(r, 400))} />
