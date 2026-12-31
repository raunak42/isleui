'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Comment, PeopleThread } from '../components/people-thread'

/* Sample content. The people and companies are made up. */
const people = { me: 'Rae Lindqvist', ines: 'Ines Carvalho', theo: 'Theo Marsh', mei: 'Mei Okada', june: 'June Harlow' }

const comments: Comment[] = [
  { id: 'c1', who: 'ines', at: '2 h ago', text: 'Should the Azores piece open on the whale or on the tea fields? I keep changing my mind.' },
  { id: 'c2', who: 'theo', at: '2 h ago', text: 'Whale. Nobody turns the page past a whale.' },
  { id: 'c3', who: 'me', at: '1 h ago', text: 'Is the whale photo sharp enough to run across both pages?' },
  { id: 'c4', who: 'mei', at: '1 h ago', text: 'The tea fields are quieter, and so is the writing. I’d open there.' },
  { id: 'c5', who: 'theo', at: '58 min ago', text: 'Then the whale to open, and the tea fields as the closing spread?' },
  { id: 'c6', who: 'mei', at: '41 min ago', text: 'I can live with that, as long as the tea fields get the whole last page.' },
  { id: 'c7', who: 'june', at: '30 min ago', text: 'The whale caption needs the name of the boat. Ines, do you have it?' },
  { id: 'c8', who: 'ines', at: '12 min ago', replyTo: 'c3', text: 'Sharp enough, yes. The original is 42 megapixels. The soft look was only the preview.' },
  { id: 'c9', who: 'june', at: '4 min ago', replyTo: 'c5', text: 'Agreed. I’ll swap the order in the layout tonight.' },
]

export const Demo = () => <PeopleThread title="Azores feature · Opening photo" you="me" people={people} comments={comments} onSend={() => new Promise((r) => setTimeout(r, 250))} />
