'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { AddressField, type Place } from '../components/input-address'

/* Sample content. The people and companies are made up. */
const places: Place[] = [
  { street: '18 Harbor Row', town: 'Port Ellis', postcode: 'PE4 7RT', flats: true, at: [182, 128] },
  { street: '22 Harbor Row', town: 'Port Ellis', postcode: 'PE4 7RU', at: [184, 150] },
  { street: '3 Salt Lane', town: 'Port Ellis', postcode: 'PE4 2AB', at: [236, 84] },
  { street: '41 Rope Walk', town: 'Port Ellis', postcode: 'PE4 3HD', flats: true, at: [262, 214] },
  { street: '9 Chandler Street', town: 'Port Ellis', postcode: 'PE4 3JL', at: [300, 150] },
  { street: '120 High Street', town: 'Larkspur', postcode: 'LK2 9QP', flats: true, at: [492, 86] },
  { street: '7 Orchard Close', town: 'Larkspur', postcode: 'LK2 4EW', at: [548, 140] },
  { street: '55 Mill Road', town: 'Larkspur', postcode: 'LK2 6NS', at: [430, 178] },
  { street: '2 Quayside', town: 'Fenwick Quay', postcode: 'FQ1 1AA', at: [206, 338] },
  { street: '14 Lantern Yard', town: 'Fenwick Quay', postcode: 'FQ1 5TT', flats: true, at: [330, 360] },
]

const areas = { PE4: 'Port Ellis', LK2: 'Larkspur', FQ1: 'Fenwick Quay' }

export const Demo = () => <AddressField title="Where should it go?" note="Delivery for order 4182, a walnut side table" places={places} areas={areas} />
