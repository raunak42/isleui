'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { PeoplePicker, type Person } from '../components/people-picker'

/* Sample content. The people and companies are made up. */
const crew: Person[] = [
  { id: 'priya', name: 'Priya Raman', role: 'Engineer' }, { id: 'marcus', name: 'Marcus Bell', role: 'Designer' }, { id: 'ines', name: 'Ines Duarte', role: 'Video' },
  { id: 'tom', name: 'Tom Okafor', role: 'Backend', busy: 'On holiday until Monday' }, { id: 'dana', name: 'Dana Whitfield', role: 'Finance' }, { id: 'leo', name: 'Leo Brandt', role: 'Finance' }, { id: 'elena', name: 'Elena Marsh', role: 'Founder' }, { id: 'priyanka', name: 'Priyanka Shah', role: 'Intern' },
]

export function PeopleDemo() {
  const [people, setPeople] = useState(crew)
  const [value, setValue] = useState(['ines', 'marcus'])
  return <PeoplePicker label="Who’s on this launch?" people={people} value={value} onChange={setValue} max={6} onInvite={(email) => { const p: Person = { id: email, name: email, role: 'Invited just now', invited: true }; setPeople((all) => [...all, p]); return p }} />
}
