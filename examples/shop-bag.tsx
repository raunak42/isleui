'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type BagItem, type Extra, ShopBag } from '../components/shop-bag'

/* Sample content. The people and companies are made up. */
const Mug = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <defs>
      <linearGradient id="sb-mug" x1="0" x2="1"><stop offset="0" stopColor="#77b2a3" /><stop offset=".33" stopColor="#acd8cc" /><stop offset=".72" stopColor="#8cc3b5" /><stop offset="1" stopColor="#64a090" /></linearGradient>
      <linearGradient id="sb-clay" x1="0" x2="1"><stop offset="0" stopColor="#cdb79a" /><stop offset=".4" stopColor="#e3d3bb" /><stop offset="1" stopColor="#c4ad8f" /></linearGradient>
    </defs>
    <rect width="64" height="64" fill="#e4f3ee" />
    <ellipse cx="32" cy="50.5" rx="17" ry="3" fill="#2a4a44" opacity=".1" />
    <path d="M44.5 26.5c6.5 0 8 3.6 8 7.5s-1.8 7.6-8 7.6" fill="none" stroke="#7fb9ab" strokeWidth="3.6" strokeLinecap="round" />
    <path d="M17.5 20h29v25.5c0 3-6.5 5-14.5 5s-14.5-2-14.5-5z" fill="url(#sb-mug)" />
    <path d="M17.5 42c2.2.9 3.6-.6 5.6.6 1.7 1 2.6-1.8 4.6.2 1.6 1.5 3.5-.4 5.4.4 2 .8 3.4-1.4 5.5-.2 1.6 1 3.5-1.3 5-.3 1.4.9 2.4.3 2.9-.4v3.2c0 3-6.5 5-14.5 5s-14.5-2-14.5-5z" fill="url(#sb-clay)" />
    <ellipse cx="32" cy="20" rx="14.5" ry="3.7" fill="#c3e6dc" />
    <ellipse cx="32" cy="20.5" rx="12.2" ry="2.7" fill="#6aa393" />
    <rect x="21.5" y="24" width="2.4" height="15" rx="1.2" fill="#fff" opacity=".45" />
  </svg>
)

const Candle = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <defs>
      <linearGradient id="sb-amber" x1="0" x2="1"><stop offset="0" stopColor="#b8742c" /><stop offset=".3" stopColor="#e2aa5c" /><stop offset=".75" stopColor="#c98a3e" /><stop offset="1" stopColor="#a8682a" /></linearGradient>
    </defs>
    <rect width="64" height="64" fill="#f7ecdc" />
    <ellipse cx="32" cy="50" rx="15" ry="2.8" fill="#5a3a14" opacity=".12" />
    <rect x="19" y="18" width="26" height="31" rx="4.5" fill="url(#sb-amber)" />
    <ellipse cx="32" cy="23" rx="11.4" ry="2.6" fill="#f3e5c4" />
    <path d="M32 23v-3.6" stroke="#3d2f22" strokeWidth="1.2" strokeLinecap="round" />
    <ellipse cx="32" cy="18.2" rx="13" ry="2.9" fill="none" stroke="#f0cf98" strokeWidth=".9" opacity=".8" />
    <rect x="22" y="30" width="20" height="12" rx="1.6" fill="#fbf6ec" />
    <rect x="25.5" y="33.6" width="13" height="1.7" rx=".85" fill="#c4a274" />
    <rect x="27.5" y="37" width="9" height="1.3" rx=".65" fill="#dcc5a2" />
    <rect x="21" y="21" width="2.2" height="24" rx="1.1" fill="#fff" opacity=".35" />
  </svg>
)

const Napkin = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <defs>
      <linearGradient id="sb-fold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#efe6d6" /><stop offset="1" stopColor="#ddd0bb" /></linearGradient>
    </defs>
    <rect width="64" height="64" fill="#f2eee7" />
    <ellipse cx="32" cy="47" rx="19" ry="3" fill="#4a3b22" opacity=".1" />
    <path d="M13 22.5 49 19l2 25.5-36 2.5z" fill="#e8ddcb" />
    <path d="M13 22.5 49 19 33 33z" fill="url(#sb-fold)" />
    <path d="M13 22.5 33 33" stroke="#cdbea6" strokeWidth=".8" />
    <path d="M15.5 44.5 49 42" stroke="#b9a283" strokeWidth=".7" strokeDasharray="1.2 1.4" opacity=".7" />
  </svg>
)

const Towel = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <defs>
      <linearGradient id="sb-towel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".12" /><stop offset="1" stopColor="#000" stopOpacity="0" /></linearGradient>
    </defs>
    <rect width="64" height="64" fill="#eaf0f5" />
    <ellipse cx="32" cy="48" rx="19" ry="2.8" fill="#23384d" opacity=".1" />
    <rect x="13" y="19" width="38" height="28" rx="3" fill="#f8f5ef" />
    <rect x="37.5" y="19" width="2.6" height="28" fill="#6f92b6" />
    <rect x="42" y="19" width="1.3" height="28" fill="#6f92b6" />
    <rect x="13" y="32" width="38" height="5" fill="url(#sb-towel)" />
    <path d="M13 32h38" stroke="#d9d3c8" strokeWidth=".8" />
  </svg>
)

const Tealights = () => (
  <svg viewBox="0 0 64 64" className="size-full">
    <rect width="64" height="64" fill="#f6f0e3" />
    {[[22, 36], [42, 36], [32, 26]].map(([x, y]) => (
      <g key={`${x}${y}`}>
        <ellipse cx={x} cy={y + 8} rx="9" ry="2" fill="#4a3b22" opacity=".1" />
        <path d={`M${x - 8} ${y}v6c0 1.6 3.6 2.6 8 2.6s8-1 8-2.6v-6`} fill="#cfd3d6" />
        <ellipse cx={x} cy={y} rx="8" ry="2.4" fill="#f3e4b6" />
        <path d={`M${x} ${y}v-2.6`} stroke="#3d2f22" strokeWidth="1" strokeLinecap="round" />
      </g>
    ))}
  </svg>
)

const items: BagItem[] = [
  { id: 'mug', name: 'Tide mug', detail: 'Sea glass · 10 oz', price: 3800, qty: 1, image: <Mug /> },
  { id: 'candle', name: 'Fig leaf candle', detail: 'Amber glass · 40 hours', price: 1600, qty: 1, image: <Candle />, max: 3 },
]

const extras: Extra[] = [
  { id: 'napkin', name: 'Linen napkin', detail: 'Oat', price: 600, image: <Napkin /> },
  { id: 'tealights', name: 'Beeswax tealights', detail: 'Set of 6', price: 1200, image: <Tealights /> },
  { id: 'towel', name: 'Striped tea towel', detail: 'Cornflower', price: 1800, image: <Towel /> },
]

const zips: Record<string, [string, number]> = {
  '28801': ['Asheville', 0.07], '10001': ['New York', 0.08875], '94110': ['San Francisco', 0.08625],
  '97201': ['Portland', 0], '60601': ['Chicago', 0.1025], '30303': ['Atlanta', 0.089], '78701': ['Austin', 0.0825],
}

const byRegion: [string, number][] = [['MA', 0.0625], ['NY', 0.08], ['VA', 0.053], ['FL', 0.06], ['OH', 0.0575], ['MN', 0.06875], ['IL', 0.0625], ['TX', 0.0625], ['CO', 0.029], ['CA', 0.0725]]

const taxFor = (zip: string) => {
  if (zip === '00000') return null
  const [place, rate] = zips[zip] ?? byRegion[+zip[0]]
  return { place, rate }
}

export const Demo = () => <ShopBag items={items} extras={extras} freeOver={6000} shipping={{ label: 'Standard, 3 to 5 days', price: 650 }} zip="28801" taxFor={taxFor} />
