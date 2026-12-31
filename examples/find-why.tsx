'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Doc, FindWhy } from '../components/find-why'

/* Sample content. The people and companies are made up. */
const docs: Doc[] = [
  { id: 'd1', kind: 'note', title: 'Launch checklist for Tidepool 2.0', meta: 'Note · 2 days ago', by: 'Ines Duarte', tags: ['launch', 'release'], body: 'Everything that has to be true before we ship: pricing page live, emails scheduled, support briefed, rollback tested.', comments: [{ by: 'Kenji Arai', text: 'Moved the press embargo to Thursday morning, 9:00 Lisbon time.' }] },
  { id: 'd2', kind: 'task', title: 'Write release notes', meta: 'Task · due Wed', by: 'Amara Bello', tags: ['launch'], body: 'Short and plain, one line per change. Draft by Wednesday so legal can read it.' },
  { id: 'd3', kind: 'note', title: 'Pricing experiment results', meta: 'Note · last week', by: 'Kenji Arai', tags: ['pricing'], body: 'The yearly toggle lifted upgrades by 8% with no rise in refunds. Keep it for 2.0.', comments: [{ by: 'Ines Duarte', text: 'Can we show the monthly price under the yearly one?' }] },
  { id: 'p1', kind: 'person', title: 'Ines Duarte', meta: 'Product lead', body: 'Owns the roadmap, pricing and onboarding.' },
  { id: 'd4', kind: 'task', title: 'Record the onboarding video', meta: 'Task · due Fri', by: 'Amara Bello', body: 'Two minutes, no music, captions on.', comments: [{ by: 'Ines Duarte', text: 'Use the new launch screens, not the old ones.' }] },
  { id: 'd5', kind: 'note', title: 'Retro: September sprint', meta: 'Note · 3 weeks ago', by: 'Kenji Arai', body: 'What went well: the dry run of the launch. What didn’t: we found the pricing bug on Thursday, a day before freeze.' },
  { id: 'd6', kind: 'note', title: 'Roadmap sketch for spring', meta: 'Note · yesterday', by: 'Ines Duarte', body: 'Three bets: offline mode, shared spaces, and a calmer inbox.' },
  { id: 'd7', kind: 'task', title: 'Fix sign-up email typo', meta: 'Task · done', by: 'Mateo Silva', tags: ['bug'], body: 'The welcome email says “Tidpool”.' },
  { id: 'p2', kind: 'person', title: 'Kenji Arai', meta: 'Engineer', body: 'Payments, pricing and the release train.' },
  { id: 'd8', kind: 'note', title: 'Support replies', meta: 'Note · updated today', by: 'Priya Raman', tags: ['support'], body: 'Saved answers for refunds, password resets and questions about the launch.' },
  { id: 'd9', kind: 'task', title: 'Brief support on 2.0', meta: 'Task · due Thu', by: 'Priya Raman', tags: ['launch', 'support'], body: 'Walk the team through what changes for customers on Thursday.' },
  { id: 'd10', kind: 'note', title: 'Brand voice', meta: 'Note · in March', by: 'Amara Bello', body: 'Plain words. No exclamation marks. Say what happens next.' },
  { id: 'p3', kind: 'person', title: 'Amara Bello', meta: 'Designer', body: 'Brand, onboarding and the marketing site.' },
  { id: 'd11', kind: 'task', title: 'Accessibility pass on settings', meta: 'Task · due Mon', by: 'Mateo Silva', body: 'Focus rings, labels and reduced motion.', comments: [{ by: 'Kenji Arai', text: 'Thursday works for a review if you want a second pair of eyes.' }] },
]

export function Demo() {
  return <FindWhy docs={docs} initial="launch" tries={['launch', 'ines', 'rs', 'pricing thursday']} />
}
