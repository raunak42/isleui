'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Look, PrefsAppearance, type SampleNote } from '../components/prefs-appearance'

/* Sample content. The people and companies are made up. */
const looks: Look[] = [
  {
    id: 'light', name: 'Light', note: 'Clear and bright, for daytime and well-lit rooms.',
    room: 'linear-gradient(160deg, oklch(0.93 0.03 200), oklch(0.86 0.04 190))',
    bg: 'oklch(1 0 0)', side: 'oklch(0.975 0.003 200)', ink: 'oklch(0.22 0.01 230)', ink2: 'oklch(0.48 0.01 230)', line: 'oklch(0.2 0.01 230 / 0.1)',
    accent: 'oklch(0.55 0.09 190)', accentInk: 'oklch(1 0 0)',
  },
  {
    id: 'dark', name: 'Dark', note: 'Easy on the eyes at night. Photos keep their color.',
    room: 'linear-gradient(160deg, oklch(0.32 0.04 250), oklch(0.2 0.03 260))',
    bg: 'oklch(0.2 0.006 250)', side: 'oklch(0.17 0.006 250)', ink: 'oklch(0.95 0.004 250)', ink2: 'oklch(0.72 0.01 250)', line: 'oklch(1 0 0 / 0.09)',
    accent: 'oklch(0.8 0.09 190)', accentInk: 'oklch(0.2 0.02 200)', photo: 'brightness(0.82)',
  },
  {
    id: 'calm', name: 'Calm', note: 'Warm paper, softer contrast and quieter color, for long reading.',
    room: 'linear-gradient(160deg, oklch(0.93 0.03 75), oklch(0.87 0.04 60))',
    bg: 'oklch(0.975 0.012 85)', side: 'oklch(0.955 0.016 80)', ink: 'oklch(0.36 0.025 60)', ink2: 'oklch(0.53 0.02 65)', line: 'oklch(0.4 0.03 60 / 0.12)',
    accent: 'oklch(0.58 0.06 140)', accentInk: 'oklch(0.98 0.01 85)', photo: 'saturate(0.55) sepia(0.18)',
  },
  {
    id: 'contrast', name: 'High contrast', note: 'Solid edges, firmer type and underlined links. Nothing relies on color alone.',
    room: 'linear-gradient(160deg, oklch(0.84 0 0), oklch(0.74 0 0))',
    bg: 'oklch(1 0 0)', side: 'oklch(1 0 0)', ink: 'oklch(0 0 0)', ink2: 'oklch(0.25 0 0)', line: 'oklch(0 0 0 / 0.9)',
    accent: 'oklch(0.42 0.16 255)', accentInk: 'oklch(1 0 0)', photo: 'contrast(1.08)', weight: 500, edges: true, underline: true,
  },
]

const note: SampleNote = {
  notebooks: [{ name: 'Garden', count: 24 }, { name: 'Travel', count: 11 }, { name: 'Recipes', count: 38 }, { name: 'Reading', count: 7 }],
  title: 'Spring planting plan',
  meta: 'Edited 2 hours ago by Ines and Tomás',
  tasks: [{ text: 'Order seed potatoes', done: true }, { text: 'Turn the compost before the frost lifts' }, { text: 'Move the rhubarb to the back bed' }],
  body: 'Beans along the south fence again, since they did well there. Leave the corner by the pond wild for the frogs.',
  photo: 'The pond, last April',
  tags: ['Allotment', 'Spring', 'Shared'],
}

export const Demo = () => <PrefsAppearance looks={looks} note={note} />
