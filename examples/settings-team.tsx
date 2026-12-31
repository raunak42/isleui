'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Ability, type Member, type Role, SettingsTeam } from '../components/settings-team'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const abilities: Ability[] = [
  { id: 'see', text: 'See every job and customer' },
  { id: 'edit', text: 'Edit the jobs they’re on' },
  { id: 'editAll', text: 'Edit any job' },
  { id: 'money', text: 'See invoices and payments' },
  { id: 'send', text: 'Send invoices, take payments' },
  { id: 'invite', text: 'Invite and remove people' },
  { id: 'billing', text: 'Change the plan and billing' },
  { id: 'delete', text: 'Delete the workspace' },
]

const roles: Role[] = [
  { id: 'owner', label: 'Owner', blurb: 'Everything, including billing and deleting the workspace.', can: abilities.map((a) => a.id) },
  { id: 'admin', label: 'Admin', blurb: 'Runs the day to day: every job, all the money, the team.', can: ['see', 'edit', 'editAll', 'money', 'send', 'invite'] },
  { id: 'member', label: 'Member', blurb: 'Does the work: sees everything, edits their own jobs.', can: ['see', 'edit'] },
  { id: 'viewer', label: 'Viewer', blurb: 'Looks, never touches. Good for an accountant.', can: ['see', 'money'] },
]

const members: Member[] = [
  { id: 'm1', name: 'Ines Duarte', email: 'ines@halfmoon.pt', role: 'owner', you: true },
  { id: 'm2', name: 'Marta Sousa', email: 'marta@halfmoon.pt', role: 'admin' },
  { id: 'm3', name: 'Tomás Ferreira', email: 'tomas@halfmoon.pt', role: 'member' },
  { id: 'm4', name: 'Priya Nair', email: 'priya@halfmoon.pt', role: 'member' },
  { id: 'm5', name: 'Rui Batista', email: 'rui@contasclaras.pt', role: 'viewer' },
]

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <SettingsTeam
          key={round}
          team="Halfmoon Studio"
          abilities={abilities}
          roles={roles}
          members={members}
          invites={[{ email: 'lena@studiobrisa.pt', role: 'member', sent: '2 days ago' }]}
          seat={{ price: 1200, spare: 1, from: 'Jan 3' }}
          sideEffects={(m, from, to) => m.id === 'm2' && from.can.includes('send') && !to.can.includes('send') ? ['4 invoices waiting for Marta to send move to you.', 'The 2 invites Marta sent stay open.'] : []}
          invite={async () => { await wait(700) }}
          changeRole={async () => { await wait(500) }}
        />
        <p className="max-w-[520px] text-center text-[12.5px] text-pretty text-ink-3">Try pasting: <span className="text-ink-2 select-all">nuno@halfmoon.pt, Ana Pires &lt;ana@halfmon.pt&gt;; tomas@halfmoon.pt, nuno@halfmoon.pt, sara@casalume.pt</span></p>
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
