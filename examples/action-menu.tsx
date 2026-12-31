'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Bell, Copy, Flag, Mail, MoreHorizontal, Navigation, Phone, Trash2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { ActionMenu, type Item } from '../components/action-menu'
import { Avatar } from '../components/ui/avatar'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import type { Technician } from '../components/lib/schedule'

/* Sample content. The people and companies are made up. */
const technicians: Technician[] = [
  { id: 'priya', name: 'Priya Raman', skills: ['Backend', 'Design'] },
  { id: 'marcus', name: 'Marcus Bell', skills: ['Design'] },
  { id: 'ines', name: 'Ines Duarte', skills: ['Backend', 'Video'] },
  { id: 'tom', name: 'Tom Okafor', skills: ['Backend'] },
]

export function MenuDemo() {
  const [who, setWho] = useState('Marcus Bell')
  const [flags, setFlags] = useState({ remind: true, urgent: false })
  const [gone, setGone] = useState(false)
  const [last, setLast] = useState('Right-click works too')
  const items: Item[] = [
    { id: 'call', label: 'Call the customer', icon: Phone, onSelect: () => setLast('Calling Loopnote') },
    { id: 'go', label: 'Open the preview', icon: Navigation, onSelect: () => setLast('Preview opened') },
    { id: 'assign', label: 'Give to', icon: UserPlus, items: technicians.map((t) => ({ id: t.id, label: t.name, checked: undefined, hint: t.name === who ? 'Has it' : undefined, disabled: t.id === 'tom' ? 'Holiday' : undefined, onSelect: () => { setWho(t.name); setLast(`${t.name} has it now`) } })) },
    { id: 'send', label: 'Send', icon: Mail, items: [{ id: 'eta', label: 'Progress update', onSelect: () => setLast('Update sent') }, { id: 'report', label: 'Job report', onSelect: () => setLast('Report sent') }, { id: 'inv', label: 'Invoice', disabled: 'Not done yet' }] },
    { type: 'line' },
    { id: 'remind', label: 'Remind the customer', checked: flags.remind, icon: Bell, onSelect: () => setFlags((f) => ({ ...f, remind: !f.remind })) },
    { id: 'urgent', label: 'Mark as urgent', checked: flags.urgent, icon: Flag, onSelect: () => setFlags((f) => ({ ...f, urgent: !f.urgent })) },
    { type: 'line' },
    { id: 'copy', label: 'Duplicate', icon: Copy, keys: '⌘D', onSelect: () => setLast('Job duplicated') },
    { id: 'delete', label: 'Delete job', icon: Trash2, confirm: 'Delete for good?', onSelect: () => setGone(true) },
  ]
  return (
    <Kit>
      <div className="w-full max-w-[440px]">
        {gone ? (
          <div className="flex items-center justify-between rounded-2xl p-5 shadow-[inset_0_0_0_1px_var(--line-2)]"><span className="text-ink-2">Dark mode deleted</span><Button size="sm" onClick={() => { setGone(false); setLast('It’s back') }}>Undo</Button></div>
        ) : (
          <ActionMenu label="Job actions" items={items} trigger={<MoreHorizontal className="size-4.5" />}>
            {(button) => (
              <article className="rounded-2xl bg-surface p-5 shadow-1">
                <div className="flex items-start justify-between gap-3">
                  <div><h3 className="font-semibold">Dark mode{flags.urgent && <span className="ml-2 rounded-md bg-warn-soft px-1.5 py-0.5 text-[12px] font-medium text-warn">Urgent</span>}</h3><p className="text-ink-2">Loopnote, due today at 12:15 PM</p></div>
                  {button}
                </div>
                <div className="mt-4 flex items-center gap-2 text-[13px] text-ink-2"><Avatar name={who} size={22} />{who}<span className="ml-auto text-ink-3">{last}</span></div>
              </article>
            )}
          </ActionMenu>
        )}
      </div>
    </Kit>
  )
}
