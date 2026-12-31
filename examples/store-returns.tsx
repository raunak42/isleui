'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Method, type ReturnItem, StoreReturns } from '../components/store-returns'

/* Sample content. The people and companies are made up. */
const items: ReturnItem[] = [
  { id: 'shirt', name: 'Linen overshirt', variant: 'Sand, M', price: 9600, color: '#d8c6a6', sizes: { up: 'L', down: 'S' } },
  { id: 'tote', name: 'Field tote', variant: 'Cognac, large', price: 14800, color: '#a2643a' },
  { id: 'bowls', name: 'Ripple bowls, set of 4', variant: 'Celadon', price: 7200, color: '#9fbfae' },
]

const methods: Method[] = [
  { id: 'drop', kind: 'drop', label: 'Drop it at Elm St post office', detail: '6 minutes’ walk, open until 7 today' },
  { id: 'collect', kind: 'collect', label: 'We collect it', detail: 'Tomorrow, between 9 and 1' },
]

export const Demo = () => (
  <StoreReturns order="Order 4821" until="January 18" items={items} methods={methods} card="Visa ending 4412" code="KT4 9WM" />
)
