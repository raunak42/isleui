'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChartTarget, type Goal } from '../components/chart-target'

/* Sample content. The people and companies are made up. */
const goals: Goal[] = [
  { id: 'members', label: 'New members', unit: 'members', target: 400, done: 268 },
  { id: 'routes', label: 'Routes reset', unit: 'routes', target: 120, done: 106 },
  { id: 'kids', label: 'Kids club', unit: 'places filled', target: 60, done: 60, reached: 'Dec 2' },
]

export const Demo = () => <ChartTarget title="Winter goals, Overhang Climbing" goals={goals} days={92} today={80} end="Dec 31" />
