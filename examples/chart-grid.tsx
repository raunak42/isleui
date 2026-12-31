'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChartGrid } from '../components/chart-grid'

/* Sample content. The people and companies are made up. */
const N = 56

const start = new Date(2026, 9, 25)

const days = Array.from({ length: N }, (_, i) => new Date(start.getTime() + i * 864e5).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))

const week = [1.14, 0.9, 1.04, 0.95, 1.03, 0.86, 1.16]

const wobble = [0.03, -0.04, 0.01, 0.05, -0.02, 0.04, -0.05, 0.01, 0.04, -0.03, 0.02, -0.01, -0.04]

const gym = (name: string, base: number, seed: number, event?: (i: number) => number) => ({
  name,
  values: Array.from({ length: N }, (_, i) => Math.round(base * (1 + (0.1 * i) / N) * week[i % 7] * (1 + wobble[(i * 5 + seed) % wobble.length]) * (event?.(i) ?? 1))),
})

const things = [
  gym('Old Docks', 410, 1),
  gym('Eastbank', 340, 2),
  gym('Northgate', 310, 3),
  gym('Quarry Lane', 280, 4),
  gym('Riverside', 260, 5),
  /* The heating failed on December 10 and hasn't been fixed. */
  gym('Westmoor', 235, 6, (i) => (i >= 46 ? 0.62 : 1)),
  /* A new bouldering wall opened on December 12. */
  gym('Foundry', 215, 7, (i) => (i >= 48 ? 1.4 : 1)),
  /* Closed three days in early November while every route was reset. */
  gym('Saltmarsh', 190, 8, (i) => (i >= 9 && i <= 11 ? 0.12 : 1)),
  gym('Canal Basin', 175, 9),
  gym('Hillcrest', 150, 10),
  gym('Larch Hill', 120, 11),
  gym('Fernside', 95, 12),
]

export const Demo = () => <ChartGrid title="Check-ins, twelve gyms" days={days} things={things} unit="a day" format={(v) => Math.round(v).toLocaleString('en-US')} />
