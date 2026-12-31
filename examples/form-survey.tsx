'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { FormSurvey, type Topic } from '../components/form-survey'

/* Sample content. The people and companies are made up. */
const theo = { name: 'Theo Okafor', role: 'Search and sync' }

const nia = { name: 'Nia Brandt', role: 'Phone app' }

const topics: Topic[] = [
  { id: 'search', label: 'Search', owner: theo, doing: 'He’s making search on long notes faster this month.' },
  { id: 'sync', label: 'Sync', owner: theo },
  { id: 'phone', label: 'Writing on my phone', about: 'The phone editor', owner: nia, doing: 'She’s rebuilding the phone editor for February.' },
  { id: 'sharing', label: 'Sharing' },
  { id: 'else', label: 'Something else' },
]

export const Demo = () => (
  <FormSurvey
    product="Marram"
    reader={{ name: 'Maya Chen', role: 'Designs Marram' }}
    you={{ name: 'Ines Moreau', email: 'ines@moreau.studio' }}
    scale={['Hard going', 'Mixed', 'Fine', 'Good', 'Lovely']}
    topics={topics}
    replyBy="Wednesday"
  />
)
