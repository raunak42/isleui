'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Range, TrendChart } from '../components/trend-chart'
import { parts, toDay } from '../components/lib/dates'
import { money } from '../components/lib/format'
import type { Point } from '../components/lib/series'

/* Sample content. The people and companies are made up. */
const TODAY = toDay(2027, 0, 12)

const wave = (n: number, seed: number, base: number, swing: number, grow: number) => Array.from({ length: n }, (_, i) => { const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return Math.round((base + (r - Math.floor(r) - 0.5) * swing + Math.sin(i / 2.3 + seed) * swing * 0.35 + (grow * i) / n) * 100) })

const daysBack = (n: number, seed: number, base: number, swing: number, grow: number): Point[] => wave(n, seed, base, swing, grow).map((value, i) => { const p = parts(TODAY - n + 1 + i); return { value, label: new Date(Date.UTC(p.y, p.m, p.d)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }) } })

const MONTHS = ['Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan']

const income: Range[] = [
  { id: '7d', label: 'Last 7 days', beforeLabel: '7 days before', now: daysBack(7, 3, 2300, 1300, 700), before: daysBack(7, 8, 1900, 1200, 200) },
  { id: '30d', label: 'Last 30 days', beforeLabel: '30 days before', now: daysBack(30, 5, 2000, 1500, 900), before: daysBack(30, 2, 1850, 1300, 300) },
  { id: '12m', label: 'Last 12 months', beforeLabel: 'Year before', now: wave(12, 4, 46000, 14000, 22000).map((value, i) => ({ value, label: MONTHS[i] })), before: wave(12, 9, 41000, 12000, 9000).map((value, i) => ({ value, label: MONTHS[i] })) },
]

export function ChartDemo() {
  return <TrendChart title="Revenue" ranges={income} format={(v) => money(v, { cents: false })} short={(v) => (v >= 1e5 ? `$${+(v / 1e5).toFixed(1)}K` : money(v, { cents: false }))} />
}
