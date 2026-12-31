'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ShopCheckout } from '../components/shop-checkout'

/* Sample content. The people and companies are made up. */
const places: Record<string, { city: string; state: string }> = {
  '11201': { city: 'Brooklyn', state: 'NY' }, '11215': { city: 'Brooklyn', state: 'NY' }, '10001': { city: 'New York', state: 'NY' },
  '28801': { city: 'Asheville', state: 'NC' }, '94110': { city: 'San Francisco', state: 'CA' }, '97201': { city: 'Portland', state: 'OR' },
  '60601': { city: 'Chicago', state: 'IL' }, '78701': { city: 'Austin', state: 'TX' },
}

export const Demo = () => (
  <ShopCheckout
    shop={{ name: 'Hollow Pine Pottery', from: 'Asheville, NC' }}
    summary="Tide mug, Fig leaf candle, Linen napkin"
    lines={[{ label: 'Subtotal', cents: 6000 }, { label: 'Shipping', cents: 0 }, { label: 'Tax, 8.875%', cents: 533 }]}
    total={6533}
    place={(zip) => places[zip] ?? null}
    initial={{ email: 'maya.lindqvist@example.com', name: 'Maya Lindqvist', street: '48 Pineapple Street', unit: 'Apt 3B', city: 'New York', state: 'NY', zip: '11201' }}
    storageKey="isle-demo-shop-checkout"
  />
)
