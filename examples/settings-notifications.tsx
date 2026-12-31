'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AppWindow, Mail, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { type Channel, type Event, SettingsNotifications } from '../components/settings-notifications'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const t = (h: number, m = 0) => h * 60 + m

const channels: Channel[] = [
  { id: 'app', label: 'App', icon: AppWindow },
  { id: 'email', label: 'Email', icon: Mail, each: 'email' },
  { id: 'phone', label: 'Phone', icon: Smartphone, each: 'buzz', quiet: true },
]

const events: Event[] = [
  { id: 'assigned', group: 'Your work', label: 'A job is given to you', day: [
    { at: t(7, 40), text: 'Marta gave you “Boiler service, Rua do Ouro 14”' },
    { at: t(11, 5), text: 'Marta gave you “Leaking tap, Alfama”' },
    { at: t(15, 30), text: 'Tomás gave you “Kitchen refit survey”' },
  ] },
  { id: 'mention', group: 'Your work', label: 'Someone mentions you', day: [
    { at: t(9, 12), text: 'Priya: “@Ines can you take the 2pm?”' },
    { at: t(13, 48), text: 'Tomás: “@Ines photos are in the job”' },
    { at: t(22, 40), text: 'Marta: “@Ines first thing tomorrow, the Baixa job”' },
  ] },
  { id: 'reply', group: 'Your work', label: 'A customer replies', day: [
    { at: t(8, 25), text: 'Joana Reis: “Yes, Thursday morning works”' },
    { at: t(12, 10), text: 'Hugo Matos: “Can you send the quote again?”' },
    { at: t(17, 55), text: 'Joana Reis: “The gate code is 4417”' },
    { at: t(23, 20), text: 'Ana Pires: “Sorry, late. Is Friday still on?”' },
  ] },
  { id: 'done', group: 'Your work', label: 'A job you’re on is finished', day: [
    { at: t(10, 50), text: 'Tomás finished “Radiator bleed, Graça”' },
    { at: t(16, 40), text: 'Priya finished “Fuse box check”' },
  ] },
  { id: 'paid', group: 'Money', label: 'An invoice is paid', day: [
    { at: t(6, 15), text: 'Hugo Matos paid INV-2207, €340.00' },
    { at: t(14, 2), text: 'Casa Lume paid INV-2198, €1,280.00' },
  ] },
  { id: 'failed', group: 'Money', label: 'A payment fails', day: [
    { at: t(3, 30), text: 'The card for INV-2211 was declined' },
  ] },
  { id: 'signin', group: 'Account', label: 'Sign-in from a new place', locked: { email: 'We always email you about these, so you’d know if it wasn’t you' }, day: [] },
  { id: 'summary', group: 'Account', label: 'Monday summary of the week', day: [
    { at: t(8, 0), text: 'Your week: 14 jobs, 3 overdue invoices' },
  ] },
]

const start = {
  assigned: ['app', 'email', 'phone'], mention: ['app', 'phone'], reply: ['app', 'email', 'phone'], done: ['app'],
  paid: ['app', 'email'], failed: ['app', 'email', 'phone'], signin: ['app'], summary: ['email'],
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <SettingsNotifications key={round} channels={channels} events={events} value={start} basis="last Tuesday" />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
