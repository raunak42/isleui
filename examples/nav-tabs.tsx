'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { NavTabs, type WaterTab } from '../components/nav-tabs'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
type Row = { name: string; detail: string; meta: string }

const beds: Row[] = [
  { name: 'Bed 1, brassicas', detail: 'Kale, purple sprouting broccoli', meta: 'Netted' },
  { name: 'Bed 2, roots', detail: 'Carrots, beetroot, parsnips', meta: 'Sown Mar 9' },
  { name: 'Bed 3, legumes', detail: 'Broad beans, sweet peas on the fence', meta: 'Sown Mar 2' },
  { name: 'Bed 4, alliums', detail: 'Red onion sets, garlic from autumn', meta: 'Growing' },
]

const sowing: Row[] = [
  { name: 'Lettuce, Little Gem', detail: 'Module trays in the cold frame', meta: 'This week' },
  { name: 'Tomatoes, Sungold', detail: 'Indoors on the kitchen sill', meta: 'This week' },
  { name: 'Courgettes', detail: 'Two per pot, thin to the strongest', meta: 'Apr 6' },
  { name: 'French beans', detail: 'Direct, once the soil is warm', meta: 'May 4' },
]

const watering: Row[] = [
  { name: 'Cold frame', detail: 'Little and often, mornings only', meta: 'Daily' },
  { name: 'Bed 2, roots', detail: 'Keep the surface damp until they show', meta: 'Every 2 days' },
  { name: 'Fruit cage', detail: 'A deep soak, then leave it', meta: 'Weekly' },
  { name: 'Butt by the shed', detail: 'About two thirds full after Sunday', meta: '140 l' },
]

const harvest: Row[] = [
  { name: 'Rhubarb', detail: 'Pull, don’t cut. Leave a third of the stalks', meta: 'Ready' },
  { name: 'Purple sprouting', detail: 'Pick the side shoots to keep it coming', meta: 'Ready' },
  { name: 'Leeks', detail: 'The last of the winter row', meta: 'This week' },
]

function List({ rows, lead }: { rows: Row[]; lead: string }) {
  return (
    <div>
      <p className="px-1 text-[13px] text-ink-3">{lead}</p>
      <ul className="mt-2 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.name} className="flex items-baseline gap-4 px-1 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{r.name}</div>
              <div className="mt-0.5 truncate text-[13px] text-ink-3">{r.detail}</div>
            </div>
            <div className="nums shrink-0 text-[13px] text-ink-2">{r.meta}</div>
          </li>
        ))}
      </ul>
    </div>
  )
}

const tabs: WaterTab[] = [
  { id: 'beds', label: 'Beds', count: 4, panel: <List rows={beds} lead="Rotated one bed along from last year." /> },
  { id: 'sowing', label: 'Sowing', count: 4, panel: <List rows={sowing} lead="Two to sow this week, two waiting on warmer soil." /> },
  { id: 'watering', label: 'Watering', panel: <List rows={watering} lead="Next round is Thursday morning, Sam’s turn." /> },
  { id: 'harvest', label: 'Harvest', count: 3, panel: <List rows={harvest} lead="Three things worth picking this week." /> },
]

export const Demo = () => (
  <Kit>
  <div className="w-full max-w-[600px] rounded-2xl bg-surface p-4 shadow-2 sm:p-6">
    <div className="mb-5 px-1">
      <h3 className="text-[20px] font-semibold tracking-[-0.01em]">Plot 14</h3>
      <p className="mt-0.5 text-[13px] text-ink-3">Wren Lane allotments · spring plan</p>
    </div>
    <NavTabs label="Plot 14" tabs={tabs} defaultValue="watering" />
  </div>
  </Kit>
)
