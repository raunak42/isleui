'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChartVersus } from '../components/chart-versus'

/* Sample content. The people and companies are made up. */
const rows = [
  { name: 'Harbor Street', now: 1312, before: 1240 },
  { name: 'Mill Lane', now: 1186, before: 1214 },
  { name: 'Old Market', now: 1094, before: 902 },
  { name: 'Station Road', now: 968, before: 1061 },
  { name: 'Riverside', now: 905, before: 846 },
  { name: 'Canal Yard', now: 812, before: 795 },
  { name: 'Hilltop', now: 640, before: 718 },
  { name: 'Elm Park', now: 577, before: 498 },
]

export const Demo = () => <ChartVersus title="Loaves sold, Larkspur Bakehouse" rows={rows} now="this week" before="last week" format={(v) => Math.round(v).toLocaleString('en-US')} />
