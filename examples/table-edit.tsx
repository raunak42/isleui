'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useRef, useState } from 'react'
import { type StockRow, type StockStatus, TableEdit } from '../components/table-edit'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { dice } from '../components/lib/dice'

/* Sample content. The people and companies are made up. */
const things = [
  { name: 'Mug', code: 'MUG', sizes: ['8 oz', '12 oz'], price: 2600 },
  { name: 'Cup', code: 'CUP', sizes: ['6 oz'], price: 2200 },
  { name: 'Bowl', code: 'BWL', sizes: ['small', 'large'], price: 3400 },
  { name: 'Plate', code: 'PLT', sizes: ['8 in', '10 in'], price: 3800 },
  { name: 'Vase', code: 'VAS', sizes: ['bud', 'tall'], price: 5200 },
  { name: 'Jug', code: 'JUG', sizes: ['1 pint'], price: 4600 },
  { name: 'Teapot', code: 'TPT', sizes: ['4 cup'], price: 9200 },
  { name: 'Planter', code: 'PLN', sizes: ['5 in', '8 in'], price: 4400 },
  { name: 'Spoon rest', code: 'SPR', sizes: [''], price: 1800 },
  { name: 'Serving dish', code: 'SRV', sizes: ['oval'], price: 6800 },
]

const glazes = ['Oat', 'Ash', 'Tide', 'Moss', 'Clay', 'Ink', 'Salt', 'Plum', 'Fog', 'Rust', 'Honey', 'Shell', 'Pine', 'Slate', 'Milk', 'Sage', 'Ember']

const roll = dice(11)

const rows: StockRow[] = []

for (const g of glazes)
  for (const t of things)
    for (const size of t.sizes) {
      if (roll() < 0.12) continue
      const reorder = [6, 8, 10, 12, 20][Math.floor(roll() * 5)]
      const r = roll()
      const status: StockStatus = r < 0.06 ? 'draft' : r < 0.1 ? 'sold' : 'live'
      const stock = status === 'sold' ? 0 : status === 'draft' ? Math.floor(roll() * 20) : Math.max(0, Math.round(reorder * (0.4 + roll() * 4)))
      rows.push({
        id: `${t.code}-${g}-${size}`.toLowerCase().replace(/\s+/g, ''),
        name: `${g} ${t.name.toLowerCase()}${size ? `, ${size}` : ''}`.replace(/^./, (c) => c.toUpperCase()),
        sku: `${t.code}-${g.slice(0, 3).toUpperCase()}${size ? `-${size.replace(/\D+/g, '') || size.slice(0, 1).toUpperCase()}` : ''}`,
        stock,
        reorder,
        price: t.price + (size === 'large' || size === '12 oz' || size === '10 in' || size === 'tall' || size === '8 in' ? 600 : 0),
        status,
      })
    }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const Demo = () => {
  const [round, setRound] = useState(0)
  const count = useRef(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <TableEdit
          key={round}
          title="Kiln & Tide · spring stock"
          rows={rows}
          save={async () => {
            count.current += 1
            await wait(520 + Math.random() * 380)
            /* The third save of the session loses its connection, so you can see what that looks like. */
            if (count.current === 3) throw new Error('Lost the connection')
          }}
        />
        <Button data-reset size="sm" variant="ghost" onClick={() => { count.current = 0; setRound((r) => r + 1) }}>Reset demo</Button>
      </div>
    </Kit>
  )
}
