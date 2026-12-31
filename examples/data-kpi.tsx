'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { DataKpi, type Kpi } from '../components/data-kpi'

/* Sample content. The people and companies are made up. */
const N = 24

const days = Array.from({ length: N }, (_, i) => `Nov ${i + 1}`)

const daysBefore = Array.from({ length: N }, (_, i) => `Oct ${i + 1}`)

const rhythm = {
  revenue: [0.8, 1.04, 1.08, 1.1, 1.06, 0.98, 0.82],
  signups: [0.66, 1.12, 1.16, 1.06, 1.0, 0.92, 0.7],
  seats: [0.45, 1.35, 1.22, 1.1, 1.0, 0.86, 0.55],
  tickets: [0.55, 1.4, 1.18, 1.05, 0.98, 0.92, 0.62],
}

const wobble = [0.4, -0.7, 0.9, -0.2, 0.6, -1, 0.3, 0.8, -0.5, 0.1, -0.8, 0.5]

const series = (base: number, growth: number, start: number, seed: number, week: number[]) =>
  Array.from({ length: N }, (_, i) => Math.round(base * (1 + (growth * i) / (N - 1)) * week[(start + i) % 7] * (1 + wobble[(i * 5 + seed) % wobble.length] * 0.035)))

const add = (...s: number[][]) => s[0].map((_, i) => s.reduce((t, x) => t + x[i], 0))

const plans = (week: number[], now: [number, number][], was: [number, number][]) =>
  ['Starter', 'Team', 'Business'].map((label, k) => ({ label, now: series(now[k][0], now[k][1], 0, k * 3, week), was: series(was[k][0], was[k][1], 4, k * 3 + 1, week) }))

const money = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

const moneyShort = (v: number) => (v >= 1000 ? `$${v / 1000}k` : `$${v}`)

const count = (v: number) => Math.round(v).toLocaleString('en-US')

const countShort = (v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))

const revenue = plans(rhythm.revenue, [[1350, 0.02], [3650, 0.16], [2300, 0.04]], [[1420, 0], [3300, 0.05], [2240, 0.02]])

const signups = ['Search', 'Referrals', 'Partners'].map((label, k) => ({
  label,
  now: series([24, 18, 11][k], [0.02, 0.3, -0.05][k], 0, k * 2, rhythm.signups),
  was: series([25, 13, 12][k], [0, 0.04, 0][k], 4, k * 2 + 5, rhythm.signups),
}))

const seats = plans(rhythm.seats, [[38, 0.05], [72, 0.08], [41, 0.1]], [[40, 0], [66, 0.04], [30, 0.02]])

const tickets = ['Billing', 'Sync', 'Everything else'].map((label, k) => ({
  label,
  /* A sync bug on Nov 15 to 17 sent a wave of tickets. */
  now: series([22, 30, 28][k], [-0.04, 0.2, 0.02][k], 0, k * 4, rhythm.tickets).map((v, i) => (k === 1 && i >= 14 && i <= 16 ? Math.round(v * [2.1, 1.8, 1.4][i - 14]) : v)),
  was: series([23, 26, 27][k], [0, 0.02, 0][k], 4, k * 4 + 2, rhythm.tickets),
}))

const kpis: Kpi[] = [
  { id: 'revenue', label: 'Revenue', kind: 'sum', up: 'good', format: money, short: moneyShort, by: 'plan', parts: revenue, now: add(...revenue.map((p) => p.now)), was: add(...revenue.map((p) => p.was)) },
  { id: 'signups', label: 'New accounts', kind: 'sum', up: 'good', format: count, short: countShort, by: 'channel', parts: signups, now: add(...signups.map((p) => p.now)), was: add(...signups.map((p) => p.was)) },
  { id: 'seats', label: 'Seats added', kind: 'sum', up: 'good', format: count, short: countShort, by: 'plan', parts: seats, now: add(...seats.map((p) => p.now)), was: add(...seats.map((p) => p.was)) },
  { id: 'tickets', label: 'Support tickets', kind: 'sum', up: 'bad', format: count, short: countShort, by: 'topic', parts: tickets, now: add(...tickets.map((p) => p.now)), was: add(...tickets.map((p) => p.was)) },
]

export const Demo = () => (
  <DataKpi
    title="November so far"
    sub="The first 24 days, against the same days in October."
    days={days}
    daysBefore={daysBefore}
    before="October"
    kpis={kpis}
    open="revenue"
  />
)
