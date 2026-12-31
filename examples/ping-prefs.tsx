'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Feather } from 'lucide-react'
import { type Kind, PingPrefs } from '../components/ping-prefs'

/* Sample content. The people and companies are made up. */
const kinds: Kind[] = [
  { id: 'mention', label: 'Someone mentions you', level: 'alert', sample: { title: 'Ines Duarte', body: 'Can you read the second paragraph before 3? It still feels long.', when: 'now' } },
  { id: 'reply', label: 'Replies to your comments', level: 'alert', sample: { title: 'Tomás Reyes replied', body: 'Agreed, cutting the bit about the ferns.', when: '4m ago' } },
  { id: 'remind', label: 'Reminders you set', level: 'alert', sample: { title: 'Reminder', body: 'Send the spring chapter to Hana', when: '2:00 pm' } },
  { id: 'follow', label: 'Changes to docs you follow', level: 'quiet', sample: { title: 'Spring field guide', body: 'Priya made 4 edits to “Mosses and lichens”', when: '18m ago' } },
  { id: 'news', label: 'Tips and product news', level: 'off', sample: { title: 'Margin', body: 'You can now export a doc as an ebook.', when: 'Yesterday' } },
]

export const Demo = () => <PingPrefs app="Margin" icon={Feather} kinds={kinds} time="9:41" date="Tuesday 14 May" />
