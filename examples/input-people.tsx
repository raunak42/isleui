'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { PeopleInput, type Person } from '../components/input-people'

/* Sample content. The people and companies are made up. */
const people: Person[] = [
  { id: 'priya', name: 'Priya Shah', email: 'priya@tidewater.co', role: 'Design lead' },
  { id: 'leo', name: 'Leo Park', email: 'leo.park@tidewater.co', role: 'Architect' },
  { id: 'elena', name: 'Elena Ruiz', email: 'elena@tidewater.co', role: 'Interiors' },
  { id: 'samo', name: 'Sam Okafor', email: 'sam.okafor@tidewater.co', role: 'Structural engineer' },
  { id: 'saml', name: 'Sam Lindqvist', email: 'sam.l@tidewater.co', role: 'Finance' },
  { id: 'marcus', name: 'Marcus Bell', email: 'marcus@tidewater.co', role: 'Site manager' },
  { id: 'hana', name: 'Hana Mori', email: 'hana@tidewater.co', role: 'Landscape' },
  { id: 'dev', name: 'Dev Patel', email: 'dev@tidewater.co', role: 'Planning' },
  { id: 'ana', name: 'Ana Costa', email: 'ana@tidewater.co', role: 'Lighting' },
  { id: 'tomas', name: 'Tomás Reyes', email: 'tomas@tidewater.co', role: 'Model maker' },
]

const example = 'Priya Shah <priya@tidewater.co>, leo.park@tidewater.co; Elena Ruiz, Sam, Marcus and hana@tidewater.co, Priya Shah, jordan@fieldnote.studio'

export const Demo = () => <PeopleInput title="Share “Harbor Street library”" label="People" people={people} value={['ana']} example={example} />
