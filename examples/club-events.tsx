'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type ClubEvent, ClubEvents } from '../components/club-events'

/* Sample content. The people and companies are made up. */
const events: ClubEvent[] = [
  { id: 'market', title: 'Sketch walk through the old market', day: 'Sat', date: '14', month: 'Jun', where: '10:00 · Meet at the clock tower', going: ['Mei Tanaka', 'Tomás Reyes', 'Lena Vogt', 'Ade Bello', 'Rosa Quint', 'Kit Moran', 'Pia Ström', 'Joel Amadi', 'Nora Fenn'], spots: 15 },
  { id: 'ink', title: 'Ink night at Hollow Pine café', day: 'Wed', date: '18', month: 'Jun', where: '19:00 · Back room, bring a pen', going: ['Ade Bello', 'Sara Holm', 'Felix Ward', 'Ivy Chen'], spots: 12 },
  { id: 'water', title: 'Watercolor basics with Mei', day: 'Sun', date: '22', month: 'Jun', where: '14:00 · Community hall, paints provided', going: ['Mei Tanaka', 'Lena Vogt', 'Rosa Quint', 'Joel Amadi', 'Sara Holm', 'Kit Moran', 'Ivy Chen', 'Nora Fenn'], spots: 8, waiting: 2 },
]

export const Demo = () => (
  <ClubEvents
    group="Saturday Sketchers"
    you="Alex Rowan"
    known={['Mei Tanaka', 'Tomás Reyes', 'Ade Bello']}
    events={events}
  />
)
