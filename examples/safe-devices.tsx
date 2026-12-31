'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { SafeDevices, type Session } from '../components/safe-devices'

/* Sample content. The people and companies are made up. */
const sessions: Session[] = [
  { id: 'a', name: 'Maya’s laptop', kind: 'laptop', app: 'Browser', place: 'Lisbon, Portugal', zone: 'Europe/Lisbon', seen: 'Active now', current: true },
  { id: 'b', name: 'Phone', kind: 'phone', app: 'Fernway app', place: 'Lisbon, Portugal', zone: 'Europe/Lisbon', seen: '20 minutes ago' },
  { id: 'c', name: 'Studio desktop', kind: 'desktop', app: 'Browser', place: 'Toronto, Canada', zone: 'America/Toronto', seen: 'Yesterday' },
  { id: 'd', name: 'Tablet', kind: 'tablet', app: 'Fernway app', place: 'Kyoto, Japan', zone: 'Asia/Tokyo', seen: '3 weeks ago' },
]

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const now = new Date('2026-12-26T18:42:00Z')

export const Demo = () => <SafeDevices account="maya.okafor@hey.mail" sessions={sessions} now={now} signOut={async () => { await wait(350); return undefined }} />
