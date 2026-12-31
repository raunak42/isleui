'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Chapter, MediaVideo } from '../components/media-video'

/* Sample content. The people and companies are made up. */
const chapters: Chapter[] = [
  { title: 'First light on the water', scene: 'lake', seconds: 34, seed: 21, move: { pan: -4, tilt: 1, dolly: 5 } },
  { title: 'Above the cloud line', scene: 'clouds', seconds: 31, seed: 8, move: { pan: 16, tilt: 2.5, dolly: 3, crane: 0.4 } },
  { title: 'Lanterns at dusk', scene: 'lanterns', seconds: 38, seed: 30, move: { pan: 0, tilt: 0, dolly: 6, truck: -1.5 } },
  { title: 'The lake after dark', scene: 'night', seconds: 37, seed: 44, move: { pan: 6, tilt: 4, dolly: 3 } },
]

export const Demo = () => <MediaVideo title="The long way round Lake Aoi" meta="A day on the water, filmed by Ines Moreau" chapters={chapters} />
