'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Archive, FolderOpen, Users } from 'lucide-react'
import { type FileItem, FindEmpty } from '../components/find-empty'

/* Sample content. The people and companies are made up. */
const files: FileItem[] = [
  { id: 'a', place: 'drive', title: 'Ridgeway Court tenancy agreement.pdf', meta: 'PDF · 14 Jan · Rosa Lindqvist', tags: ['pdf', 'early'] },
  { id: 'b', place: 'drive', title: 'Ridgeway Court lease addendum.pdf', meta: 'PDF · 8 Apr · Rosa Lindqvist', tags: ['pdf'] },
  { id: 'c', place: 'drive', title: 'Ridgeway lease notes.docx', meta: 'Document · 20 Feb · Tomás Reyes', tags: ['docx', 'early'] },
  { id: 'd', place: 'drive', title: 'Ridgeway Court inspection, January.pdf', meta: 'PDF · 30 Jan · Tomás Reyes', tags: ['pdf', 'early'] },
  { id: 'e', place: 'drive', title: 'Lease template, residential.pdf', meta: 'PDF · 3 Feb · Rosa Lindqvist', tags: ['pdf', 'early'] },
  { id: 'f', place: 'drive', title: 'Marlow Street lease.pdf', meta: 'PDF · 11 Feb · Aiko Tanaka', tags: ['pdf', 'early'] },
  { id: 'g', place: 'drive', title: 'Harbor View service charges.xlsx', meta: 'Spreadsheet · 2 May · Aiko Tanaka', tags: ['xlsx'] },
  { id: 'h', place: 'drive', title: 'Gas safety certificates, all buildings.pdf', meta: 'PDF · 19 Mar · Tomás Reyes', tags: ['pdf'] },
  { id: 'i', place: 'archive', title: 'Ridgeway Court lease 2023.pdf', meta: 'PDF · archived · Rosa Lindqvist', tags: ['pdf', 'early'] },
  { id: 'j', place: 'archive', title: 'Ridgeway Court lease 2021.pdf', meta: 'PDF · archived · Rosa Lindqvist', tags: ['pdf', 'early'] },
  { id: 'k', place: 'shared', title: 'Ridgeway lease, signed copy.pdf', meta: 'PDF · shared by Okafor & Hale Solicitors', tags: ['pdf', 'early'] },
  { id: 'l', place: 'shared', title: 'Deposit protection, Marlow Street.pdf', meta: 'PDF · shared by Aiko Tanaka', tags: ['pdf', 'early'] },
]

export function Demo() {
  return (
    <FindEmpty
      files={files}
      places={[{ id: 'drive', label: 'Drive', icon: FolderOpen }, { id: 'archive', label: 'Archive', icon: Archive }, { id: 'shared', label: 'Shared with you', where: 'Shared with you', icon: Users }]}
      filters={[{ id: 'early', label: 'Before March', test: (f) => f.tags.includes('early') }, { id: 'pdf', label: 'PDF', test: (f) => f.tags.includes('pdf') }]}
      synonyms={{ lease: 'agreement', contract: 'agreement', tenancy: 'lease' }}
      initialQuery="ridgeway lease"
      initialFilters={['early', 'pdf']}
    />
  )
}
