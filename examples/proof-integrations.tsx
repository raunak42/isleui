'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { CalendarDays, Camera, CodeXml, FolderClosed, Globe, ListChecks, Mail, MessagesSquare, NotebookText } from 'lucide-react'
import { type Link, ProofIntegrations } from '../components/proof-integrations'

/* Sample content. The people and companies are made up. */
const links: Link[] = [
  { name: 'Almanac', kind: 'Calendar', hue: 28, icon: CalendarDays, into: 'Each meeting becomes a note, with the time and the people already filled in.', reads: ['Event titles', 'times', 'guest names'], never: ['Event descriptions', 'attachments', 'other calendars'] },
  { name: 'Postbox', kind: 'Email', hue: 236, icon: Mail, into: 'Forward an email to your Folio address and it lands as a note.', back: 'Share a note by email, from your own address.', reads: ['Only emails you forward'], never: ['Your inbox', 'contacts', 'anything you didn’t send to Folio'] },
  { name: 'Driftwood', kind: 'File storage', hue: 70, icon: FolderClosed, into: 'Drop a file into a note and it stays linked to the original.', back: 'Notes can be saved to a folder you choose as plain text.', reads: ['Files you attach', 'the folder you pick'], never: ['The rest of your drive'] },
  { name: 'Harbor', kind: 'Team chat', hue: 160, icon: MessagesSquare, back: 'When a shared note changes, the channel you pick gets one line saying so.', reads: ['Channel names'], never: ['Messages', 'direct chats', 'files'] },
  { name: 'Lantern', kind: 'Tasks', hue: 205, icon: ListChecks, into: 'Tasks due today show at the top of your daily note.', back: 'Tick a box in a note and the task is ticked in Lantern too.', reads: ['Task names', 'due dates'], never: ['Projects you don’t share', 'comments'] },
  { name: 'Shutter', kind: 'Photos', hue: 345, icon: Camera, into: 'Photos you pick go into a note, with the date and place they were taken.', reads: ['Photos you pick'], never: ['Your library', 'faces', 'albums'] },
  { name: 'Kiln', kind: 'Code', hue: 260, icon: CodeXml, into: 'Paste a link to a file and the note shows the lines, kept up to date.', reads: ['Files in repositories you allow'], never: ['Write access', 'secrets', 'private repositories you didn’t allow'] },
  { name: 'Pressroom', kind: 'Websites', hue: 115, icon: Globe, back: 'Publish a note as a page on your site, and unpublish it the same way.', reads: ['Site name', 'page list'], never: ['Visitor data', 'other pages'] },
]

export const Demo = () => (
  <ProofIntegrations
    title="Eight connections, and exactly what each one moves."
    line="Pick a tool to see which way your notes travel, what it can read and what it never gets."
    product={{ name: 'Folio', icon: NotebookText }}
    links={links}
    undo="Takes about a minute. Disconnect at any time and the copy is deleted within a day."
  />
)
