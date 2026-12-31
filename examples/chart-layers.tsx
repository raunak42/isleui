'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChartLayers } from '../components/chart-layers'

/* Sample content. The people and companies are made up. */
const N = 26

const start = new Date(2026, 5, 29)

const weeks = Array.from({ length: N }, (_, i) => new Date(start.getTime() + i * 7 * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))

const wobble = [0.012, -0.018, 0.006, 0.02, -0.01, 0.015, -0.022, 0.004, 0.017, -0.008, 0.01, -0.014]

const season = (i: number) => (i < 9 ? 0.92 + i * 0.006 : 1 + (i - 9) * 0.004)

const grow = (from: number, to: number, seed: number) => Array.from({ length: N }, (_, i) => Math.round((from + ((to - from) * i) / (N - 1)) * season(i) * (1 + wobble[(i + seed) % wobble.length])))

const layers = [
  { name: 'Web', values: grow(12400, 14100, 0) },
  /* Shrinking all along, but hidden in the middle of the stack until you pick it. */
  { name: 'Desktop app', values: grow(4300, 3150, 3) },
  { name: 'iPhone', values: grow(6100, 9300, 6) },
  { name: 'Android', values: grow(2900, 5400, 9) },
]

export const Demo = () => (
  <ChartLayers title="Weekly active people, Fieldnote" weeks={weeks} layers={layers} format={(v) => Math.round(v).toLocaleString('en-US')} short={(v) => (v >= 1000 ? `${v / 1000}k` : String(v))} />
)
