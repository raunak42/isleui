'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Calendar, FileText, Flag, Phone, Receipt, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { type Command, CommandDialog, CommandMenu } from '../components/command-menu'
import { clock } from '../components/lib/format'
import type { Job, Technician } from '../components/lib/schedule'

/* Sample content. The people and companies are made up. */
const technicians: Technician[] = [
  { id: 'priya', name: 'Priya Raman', skills: ['Backend', 'Design'] },
  { id: 'marcus', name: 'Marcus Bell', skills: ['Design'] },
  { id: 'ines', name: 'Ines Duarte', skills: ['Backend', 'Video'] },
  { id: 'tom', name: 'Tom Okafor', skills: ['Backend'] },
]

const jobs: Job[] = [
  { id: 'j1', title: 'Payments API', customer: 'Paperwing', kind: 'service', techId: 'priya', start: 480, duration: 90, needs: 'Backend', state: 'done' },
  { id: 'j2', title: 'Landing page', customer: 'Halfmoon', kind: 'repair', techId: 'priya', start: 600, duration: 120, state: 'active' },
  { id: 'j3', title: 'Billing setup', customer: 'Tidepool', kind: 'service', techId: 'priya', start: 840, duration: 90 },
  { id: 'j4', title: 'Logo refresh', customer: 'Nightjar', kind: 'install', techId: 'marcus', start: 510, duration: 90, state: 'done' },
  { id: 'j5', title: 'Dark mode', customer: 'Loopnote', kind: 'repair', techId: 'marcus', start: 735, duration: 135 },
  { id: 'j6', title: 'Launch film', customer: 'Fieldday', kind: 'install', techId: 'ines', start: 540, duration: 210, needs: 'Video', state: 'active' },
  { id: 'j7', title: 'Demo recording', customer: 'Sundial', kind: 'service', techId: 'ines', start: 900, duration: 75, needs: 'Video' },
  { id: 'j8', title: 'Help pages', customer: 'Marlow', kind: 'install', techId: 'tom', start: 720, duration: 120 },
  { id: 'j9', title: 'Sign-up bug', customer: 'Lumen', kind: 'repair', techId: null, start: 0, duration: 90, needs: 'Backend' },
  { id: 'j10', title: 'Product tour', customer: 'Pinecone', kind: 'service', techId: null, start: 0, duration: 120, needs: 'Video' },
  { id: 'j11', title: 'New icons', customer: 'Quillfish', kind: 'install', techId: null, start: 0, duration: 75, needs: 'Design' },
]

function useCommands(): Command[] {
  const [times, setTimes] = useState<Record<string, number>>({})
  const [who, setWho] = useState<Record<string, string>>({})
  return useMemo(() => {
    const name = (id: string | null) => technicians.find((t) => t.id === id)?.name
    const list = () => jobs.map((j) => ({ id: j.id, label: j.title, hint: j.customer, blocked: j.state === 'done' ? 'Already finished' : undefined }))
    const slots = [480, 570, 660, 780, 840, 930, 1020]
    return [
      {
        id: 'move', label: 'Move a job', group: 'Jobs', icon: Calendar, keywords: 'reschedule time change',
        steps: [{ ask: 'Which job?', choices: list }, { ask: 'To when?', choices: ([job]) => slots.map((s) => ({ id: String(s), label: clock(s), hint: (times[job.id] ?? jobs.find((j) => j.id === job.id)!.start) === s ? 'Now' : undefined })) }],
        sentence: ([job, at]) => (at ? `Move ${job.label} to ${at.label}` : job ? `Move ${job.label}. Next, pick a time` : 'Pick a job, then a time'),
        run: ([job, at]) => { const was = times; setTimes({ ...times, [job.id]: Number(at.id) }); return { done: `${job.label} moved to ${at.label}`, undo: () => setTimes(was) } },
      },
      {
        id: 'assign', label: 'Assign a job', group: 'Jobs', icon: UserPlus, keywords: 'give technician person',
        steps: [
          { ask: 'Which job?', choices: list },
          { ask: 'To whom?', choices: ([job]) => { const j = jobs.find((x) => x.id === job.id)!; return technicians.map((t) => ({ id: t.id, label: t.name, hint: (who[j.id] ?? j.techId) === t.id ? 'Has it now' : undefined, blocked: j.needs && !t.skills.includes(j.needs) ? `Doesn’t do ${j.needs}` : undefined })) } },
        ],
        sentence: ([job, t]) => (t ? (t.blocked ? `${t.label}: ${t.blocked.toLowerCase()}` : `Give ${job.label} to ${t.label}`) : job ? `Assign ${job.label}. Next, pick a person` : 'Pick a job, then a person'),
        run: ([job, t]) => { const was = who; setWho({ ...who, [job.id]: t.id }); return { done: `${t.label} has ${job.label}`, undo: () => setWho(was) } },
      },
      { id: 'call', label: 'Call a customer', group: 'Jobs', icon: Phone, keywords: 'phone ring', steps: [{ ask: 'Who?', choices: () => jobs.map((j) => ({ id: j.id, label: j.customer, hint: name(j.techId) ?? 'Unassigned' })) }], sentence: ([c]) => (c ? `Call ${c.label}` : 'Pick who to call'), run: ([c]) => ({ done: `Calling ${c.label}` }) },
      { id: 'invoice', label: 'New invoice', group: 'Money', icon: Receipt, keywords: 'bill create', keys: '⌘ I', sentence: () => 'Start a blank invoice', run: () => ({ done: 'Invoice started', undo: () => {} }) },
      { id: 'quote', label: 'New quote', group: 'Money', icon: FileText, keywords: 'estimate create', keys: '⌘ Q', sentence: () => 'Start a blank quote', run: () => ({ done: 'Quote started', undo: () => {} }) },
      { id: 'team', label: 'Open the team', group: 'Go to', icon: Users, keywords: 'people technicians', sentence: () => 'See everyone and their hours', run: () => ({ done: 'Team opened' }) },
      { id: 'map', label: 'Open the changelog', group: 'Go to', icon: Flag, keywords: 'shipped releases', sentence: () => 'See what shipped this week', run: () => ({ done: 'Changelog opened' }) },
    ]
  }, [times, who])
}

export function CommandDemo() {
  const commands = useCommands()
  const [open, setOpen] = useState(false)
  return <><CommandMenu commands={commands} /><CommandDialog open={open} onOpenChange={setOpen} commands={commands} /></>
}
