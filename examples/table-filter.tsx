'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { anyFilter, type Order, type OrderState, type SavedView, TableFilter } from '../components/table-filter'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { dice } from '../components/lib/dice'

/* Sample content. The people and companies are made up. */
const cities = ['Lisbon', 'Porto', 'Braga', 'Coimbra', 'Évora', 'Faro']

const customers: [string, string][] = [
  ['Casa Lume', 'Lisbon'], ['Hotel Miradouro', 'Lisbon'], ['Florista Jasmim', 'Lisbon'], ['Café Ribeira', 'Porto'], ['Atelier Peónia', 'Porto'],
  ['Quinta do Vale', 'Braga'], ['Restaurante Alecrim', 'Lisbon'], ['Pátio das Camélias', 'Porto'], ['Hotel Sete Pontes', 'Coimbra'], ['Mercado Azul', 'Faro'],
  ['Estúdio Margarida', 'Lisbon'], ['Livraria Bruma', 'Coimbra'], ['Herdade Oliveira', 'Évora'], ['Casa de Chá Lírio', 'Porto'], ['Galeria Salgueiro', 'Braga'],
  ['Bistro Maré', 'Faro'], ['Igreja de São Roque events', 'Lisbon'], ['Clínica Serena', 'Braga'], ['Hotel Palmeira', 'Faro'], ['Padaria Trigo Novo', 'Évora'],
  ['Eventos Laranjeira', 'Lisbon'], ['Spa Água Viva', 'Porto'], ['Escola Primavera', 'Coimbra'], ['Florista Rosa Brava', 'Braga'], ['Adega Montado', 'Évora'],
  ['Hotel Cais Velho', 'Porto'], ['Café Glicínia', 'Lisbon'], ['Teatro Pequeno', 'Coimbra'], ['Casamentos Hera', 'Lisbon'], ['Restaurante Figo', 'Faro'],
]

const roll = dice(7)

const orders: Order[] = Array.from({ length: 364 }, (_, i) => {
  const [customer, city] = customers[Math.floor(roll() ** 1.3 * customers.length)]
  const day = roll() < 0.035 ? 0 : Math.round(12 - roll() ** 0.62 * 44)
  const big = roll()
  const stems = big > 0.93 ? 400 + Math.round(roll() * 900) : 24 + Math.round(roll() ** 1.6 * 260)
  const total = Math.round(stems * (180 + roll() * 210)) * 1
  const r = roll()
  let state: OrderState = day > 0 ? 'scheduled' : day === 0 ? (r < 0.35 ? 'late' : 'out') : day >= -2 && r < 0.3 ? 'late' : 'delivered'
  if (r > 0.965) state = 'canceled'
  return { id: `o${i}`, number: 4120 + i, customer, city, stems, total: Math.round(total / 100) * 100, state, day }
}).sort((a, b) => a.day - b.day || a.number - b.number)

orders.forEach((o, i) => (o.number = 4120 + i))

const views: SavedView[] = [
  { id: 'all', name: 'All orders', filter: anyFilter },
  { id: 'late', name: 'Running late', filter: { ...anyFilter, state: 'late' } },
  { id: 'today', name: 'Out today', filter: { ...anyFilter, state: 'out', sort: 'customer' } },
  { id: 'north', name: 'Big ones up north', filter: { ...anyFilter, cities: ['Porto', 'Braga'], worth: 'over500', when: 'next7', sort: 'biggest' } },
]

const base = new Date(2026, 2, 12)

const dayName = (d: number) => {
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  const t = new Date(base)
  t.setDate(t.getDate() + d)
  return t.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <TableFilter key={round} orders={orders} cities={cities} views={views} dayName={dayName} />
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
