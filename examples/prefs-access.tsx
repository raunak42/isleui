'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { PrefsAccess, type SampleNote } from '../components/prefs-access'

/* Sample content. The people and companies are made up. */
const note: SampleNote = {
  book: 'Recipes',
  title: 'Lemon cake, Nan’s way',
  meta: 'Edited Sunday by Ines',
  body: [
    'Rub the zest into the sugar first, with your fingers, until it smells like summer. Two eggs, not three, whatever the card says.',
    'Bake at 170 degrees for 40 minutes. Pull it out while the middle still trembles a little, and pour the syrup over while it is warm.',
  ],
  link: 'See the original card',
  saved: 'Saved to Recipes',
}

export const Demo = () => <PrefsAccess note={note} />
