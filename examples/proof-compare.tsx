'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Choice, ProofCompare, type Row } from '../components/proof-compare'

/* Sample content. The people and companies are made up. */
const choices: Choice[] = [
  { name: 'Folio', wins: 'Folio is the best fit of the three' },
  { name: 'All-in-one workspaces', short: 'Workspaces', wins: 'an all-in-one workspace will suit you better than Folio' },
  { name: 'Plain text files', short: 'Text files', wins: 'plain text files will suit you better than Folio' },
]

const rows: Row[] = [
  { id: 'offline', chip: 'Working offline', label: 'Does it work with no signal?', cells: [{ text: 'Fully, on every device', fit: 2 }, { text: 'Only pages you opened recently, read only', fit: 1 }, { text: 'Always, they live on your disk', fit: 2 }] },
  { id: 'find', chip: 'Finding old notes', label: 'Can I find a note from three years ago?', cells: [{ text: 'Search reads photos and PDFs too, in under a second', fit: 2 }, { text: 'Good search, slower in big spaces', fit: 1 }, { text: 'Depends on the editor you use', fit: 0 }] },
  { id: 'team', chip: 'Sharing with a team', label: 'Can my team work in it together?', cells: [{ text: 'Shared notebooks with live edits', fit: 2 }, { text: 'Their strength: pages, comments, permissions', fit: 2 }, { text: 'Only through a shared folder', fit: 0 }] },
  { id: 'later', chip: 'Keeping it for decades', label: 'Will I still open it in 20 years?', cells: [{ text: 'Exports everything as Markdown, any time', fit: 1 }, { text: 'Export exists, layouts often break', fit: 0 }, { text: 'Yes. There is nothing to export', fit: 2 }] },
  { id: 'cost', chip: 'Paying little', label: 'What does it cost for five people?', cells: [{ text: '$40 a month', fit: 1 }, { text: 'Usually $50 to $75 a month', fit: 0 }, { text: 'Nothing', fit: 2 }] },
  { id: 'big', chip: 'Big projects', label: 'Can it run a project with tables and boards?', cells: [{ text: 'No. It is built for notes, not databases', fit: 0 }, { text: 'Yes: tables, boards, linked records', fit: 2 }, { text: 'No', fit: 0 }] },
]

export const Demo = () => (
  <ProofCompare
    title="How Folio compares, honestly."
    line="Pick what matters to you. Sometimes the right answer isn’t us."
    choices={choices}
    rows={rows}
    start={['offline', 'find']}
  />
)
