'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Caption, PlayVideo, type Shot } from '../components/play-video'

/* Sample content. The people and companies are made up. */
const shots: Shot[] = [
  { scene: 'lake', move: { pan: 4, tilt: 0, dolly: 1.6 }, seconds: 16, seed: 11 },
  { scene: 'lanterns', move: { pan: -6, tilt: 2, dolly: 0.8 }, seconds: 15, seed: 4 },
  { scene: 'night', move: { pan: 0, tilt: 1.5, dolly: 1.2, crane: 0.3 }, seconds: 14, seed: 9 },
]

const captions: Caption[] = [
  { start: 1.2, end: 5.4, text: 'Every summer the lake goes still for about an hour after six.' },
  { start: 6.0, end: 10.6, text: 'The boats come in, and the water holds the whole sky.' },
  { start: 11.2, end: 15.2, text: 'My grandmother called it the quiet hour.' },
  { start: 17.0, end: 21.8, text: 'When the light goes, people bring lanterns down to the shore.' },
  { start: 22.4, end: 27.6, text: 'Nobody organizes it. Somebody lights the first one and the rest follow.' },
  { start: 28.2, end: 30.6, text: 'They drift out over the reeds.' },
  { start: 32.0, end: 36.6, text: 'By nine the lanterns have gone and the stars take over.' },
  { start: 37.4, end: 43.0, text: 'Same lake, same hour, every year. I keep coming back for it.' },
]

export const Demo = () => <PlayVideo title="The quiet hour" meta="Lake Sora · 45 sec" shots={shots} captions={captions} />
