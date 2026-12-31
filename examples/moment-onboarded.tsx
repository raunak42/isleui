'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { FileSpreadsheet, FolderPlus, PlayCircle } from 'lucide-react'
import { MomentOnboarded } from '../components/moment-onboarded'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MomentOnboarded
    workspace="Wildacre Studio"
    steps={[
      { label: 'Name your workspace', done: 'Wildacre Studio' },
      { label: 'Pick how you plan', done: 'By project' },
      { label: 'Connect your calendar', done: 'Connected' },
    ]}
    last={{ label: 'Invite your team', note: 'We found three people from your calendar. They’ll get an email to join.', action: 'Send invites', people: ['Hana Okoro', 'Leo Barrett', 'Sofia Marsh'] }}
    next={[
      { icon: FolderPlus, title: 'Start your first project', note: 'Start from the Fenwick garden plan' },
      { icon: FileSpreadsheet, title: 'Bring in a spreadsheet', note: 'Each row becomes a task' },
      { icon: PlayCircle, title: 'Watch the two-minute tour', note: 'See a project from plan to done' },
    ]}
  />
)
