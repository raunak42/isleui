'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AskShare, type Turn } from '../components/ask-share'

/* Sample content. The people and companies are made up. */
const turns: Turn[] = [
  { who: 'me', text: 'Three days in Lisbon with a two-year-old in April. What should we skip?', file: { name: 'Flight and hotel booking.pdf', size: '240 KB' } },
  { who: 'assistant', text: 'Skip the steep tram queues in Alfama; take the lift up to the castle instead. Your hotel is near Príncipe Real, so the garden there makes an easy first morning.' },
  { who: 'me', text: 'And somewhere for lunch near the river?' },
  { who: 'assistant', text: 'The market hall at Cais do Sodré has high chairs and short queues before noon.' },
]

export const Demo = () => (
  <AskShare
    title="Lisbon with a toddler"
    me="Mira Okafor"
    team="Larkspur"
    url="https://larkspur.chat/s/k7Qm2vRa"
    date="Dec 26"
    turns={turns}
  />
)
