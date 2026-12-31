'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Cloud, CloudSun, PawPrint, Sun } from 'lucide-react'
import { useId } from 'react'
import { type Facet, FindFilters } from '../components/find-filters'

/* Sample content. The people and companies are made up. */
type Color = 'white' | 'pink' | 'red' | 'violet' | 'blue' | 'yellow' | 'leaf'

type Art = 'daisy' | 'round' | 'spike' | 'bell' | 'fan' | 'dome'

type Plant = { id: string; name: string; latin: string; cents: number; light: ('sun' | 'part' | 'shade')[]; cm: number; color: Color; pets: boolean; easy: boolean; bees: boolean; art: Art }

const p = (id: string, name: string, latin: string, cents: number, light: Plant['light'], cm: number, color: Color, art: Art, pets: boolean, easy: boolean, bees: boolean): Plant => ({ id, name, latin, cents, light, cm, color, art, pets, easy, bees })

const plants: Plant[] = [
  p('lav', 'English lavender', 'Lavandula angustifolia', 1250, ['sun'], 50, 'violet', 'spike', false, true, true),
  p('ane', 'Japanese anemone', 'Anemone hupehensis', 1600, ['part', 'shade'], 90, 'pink', 'round', false, true, true),
  p('fox', 'Foxglove', 'Digitalis purpurea', 900, ['part', 'shade'], 120, 'pink', 'spike', false, true, true),
  p('hel', 'Christmas rose', 'Helleborus niger', 2200, ['part', 'shade'], 30, 'white', 'round', false, false, true),
  p('fern', 'Lady fern', 'Athyrium filix-femina', 1400, ['shade'], 60, 'leaf', 'fan', true, true, false),
  p('cal', 'Prayer plant', 'Calathea orbifolia', 3400, ['shade'], 60, 'leaf', 'fan', true, false, false),
  p('spi', 'Spider plant', 'Chlorophytum comosum', 950, ['part', 'shade'], 30, 'leaf', 'fan', true, true, false),
  p('con', 'Coneflower', 'Echinacea purpurea', 1100, ['sun'], 80, 'pink', 'daisy', true, true, true),
  p('rud', 'Black-eyed Susan', 'Rudbeckia hirta', 850, ['sun'], 60, 'yellow', 'daisy', true, true, true),
  p('cat', 'Catmint', 'Nepeta faassenii', 1000, ['sun', 'part'], 40, 'blue', 'spike', true, true, true),
  p('sal', 'Meadow sage', 'Salvia nemorosa', 1150, ['sun'], 50, 'violet', 'spike', true, true, true),
  p('ger', 'Cranesbill', 'Geranium sanguineum', 1050, ['sun', 'part'], 30, 'pink', 'round', true, true, true),
  p('ble', 'Bleeding heart', 'Lamprocapnos spectabilis', 1900, ['part', 'shade'], 70, 'pink', 'bell', false, false, true),
  p('ast', 'Astilbe', 'Astilbe chinensis', 1300, ['part', 'shade'], 60, 'red', 'spike', true, true, false),
  p('heu', 'Coral bells', 'Heuchera micrantha', 1450, ['part', 'shade'], 30, 'leaf', 'fan', true, true, true),
  p('sed', 'Stonecrop', 'Hylotelephium spectabile', 900, ['sun'], 40, 'pink', 'dome', true, true, true),
  p('lup', 'Lupin', 'Lupinus polyphyllus', 1250, ['sun', 'part'], 100, 'blue', 'spike', false, false, true),
  p('del', 'Larkspur', 'Delphinium elatum', 1800, ['sun'], 150, 'blue', 'spike', false, false, true),
  p('cos', 'Cosmos', 'Cosmos bipinnatus', 600, ['sun'], 110, 'white', 'daisy', true, true, true),
  p('peo', 'Peony', 'Paeonia lactiflora', 3200, ['sun', 'part'], 90, 'pink', 'dome', false, false, true),
  p('iri', 'Bearded iris', 'Iris germanica', 1500, ['sun'], 80, 'violet', 'bell', false, true, true),
  p('day', 'Daylily', 'Hemerocallis fulva', 1200, ['sun', 'part'], 70, 'yellow', 'round', false, true, false),
  p('hyd', 'Mophead hydrangea', 'Hydrangea macrophylla', 3600, ['part'], 140, 'blue', 'dome', false, false, false),
  p('cam', 'Camellia', 'Camellia japonica', 4200, ['part', 'shade'], 180, 'red', 'round', true, false, true),
  p('ros', 'Rosemary', 'Salvia rosmarinus', 950, ['sun'], 80, 'blue', 'spike', true, true, true),
  p('thy', 'Creeping thyme', 'Thymus serpyllum', 700, ['sun'], 10, 'violet', 'dome', true, true, true),
  p('jas', 'Star jasmine', 'Trachelospermum jasminoides', 2800, ['sun', 'part'], 300, 'white', 'round', true, false, true),
  p('cle', 'Clematis', 'Clematis viticella', 2400, ['sun', 'part'], 250, 'violet', 'round', false, false, true),
  p('fuc', 'Fuchsia', 'Fuchsia magellanica', 1350, ['part'], 100, 'red', 'bell', true, true, true),
  p('beg', 'Wax begonia', 'Begonia semperflorens', 650, ['part', 'shade'], 25, 'red', 'round', false, true, false),
  p('vio', 'African violet', 'Saintpaulia ionantha', 800, ['shade'], 15, 'violet', 'round', true, false, false),
  p('orc', 'Moth orchid', 'Phalaenopsis amabilis', 3800, ['shade'], 50, 'white', 'round', true, false, false),
  p('lam', 'Lamb’s ear', 'Stachys byzantina', 850, ['sun'], 30, 'leaf', 'fan', true, true, true),
  p('hos', 'Plantain lily', 'Hosta sieboldiana', 1600, ['shade'], 60, 'leaf', 'fan', false, true, true),
  p('pri', 'Primrose', 'Primula vulgaris', 550, ['part', 'shade'], 15, 'yellow', 'round', true, true, true),
  p('bel', 'Bellflower', 'Campanula portenschlagiana', 900, ['sun', 'part'], 15, 'blue', 'bell', true, true, true),
]

const swatch: Record<Color, string> = {
  white: 'oklch(0.97 0.012 95)', pink: 'oklch(0.83 0.09 355)', red: 'oklch(0.66 0.16 22)', violet: 'oklch(0.69 0.115 300)',
  blue: 'oklch(0.73 0.1 252)', yellow: 'oklch(0.88 0.13 92)', leaf: 'oklch(0.66 0.1 150)',
}

const facets: Facet<Plant>[] = [
  { id: 'light', label: 'Light', kind: 'any', options: [
    { id: 'sun', label: 'Full sun', test: (x) => x.light.includes('sun') },
    { id: 'part', label: 'Part shade', test: (x) => x.light.includes('part') },
    { id: 'shade', label: 'Shade', test: (x) => x.light.includes('shade') },
  ] },
  { id: 'color', label: 'Flower color', kind: 'any', options: (['white', 'pink', 'red', 'violet', 'blue', 'yellow', 'leaf'] as Color[]).map((c) => ({ id: c, label: c === 'leaf' ? 'Leaves only' : c[0].toUpperCase() + c.slice(1), swatch: swatch[c], test: (x: Plant) => x.color === c })) },
  { id: 'good', label: 'Good for', kind: 'all', options: [
    { id: 'pets', label: 'Safe for pets', test: (x) => x.pets },
    { id: 'easy', label: 'Easy to keep', test: (x) => x.easy },
    { id: 'bees', label: 'Loved by bees', test: (x) => x.bees },
  ] },
  { id: 'height', label: 'Grows to', kind: 'any', options: [
    { id: 's', label: 'Under 30 cm', test: (x) => x.cm < 30 },
    { id: 'm', label: '30 to 90 cm', test: (x) => x.cm >= 30 && x.cm <= 90 },
    { id: 'l', label: 'Taller', test: (x) => x.cm > 90 },
  ] },
  { id: 'price', label: 'Price', kind: 'any', options: [
    { id: 'lo', label: 'Under $10', test: (x) => x.cents < 1000 },
    { id: 'mid', label: '$10 to $25', test: (x) => x.cents >= 1000 && x.cents <= 2500 },
    { id: 'hi', label: 'Over $25', test: (x) => x.cents > 2500 },
  ] },
]

export function Demo() {
  return (
    <FindFilters
      items={plants}
      facets={facets}
      itemKey={(x) => x.id}
      text={(x) => `${x.name} ${x.latin}`}
      noun={['plant', 'plants']}
      where="In stock at Fernhill this week"
      placeholder="Search plants"
      initial={{ light: ['part'] }}
      card={(x) => <PlantCard plant={x} />}
    />
  )
}

function PlantCard({ plant: x }: { plant: Plant }) {
  const Light = x.light.includes('sun') ? (x.light.length > 1 ? CloudSun : Sun) : x.light.includes('part') ? CloudSun : Cloud
  const tint = x.color === 'white' ? 'oklch(0.9 0.04 150)' : swatch[x.color]
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl bg-surface shadow-[0_0_0_1px_var(--line)]">
      <div className="relative h-[108px]" style={{ background: `radial-gradient(120% 90% at 50% 100%, color-mix(in oklab, ${tint} 34%, var(--sunken)), color-mix(in oklab, ${tint} 10%, var(--sunken)))` }}>
        <Bloom color={x.color} art={x.art} />
        {x.pets && <span title="Safe for pets" className="absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-surface/80 text-ink-2 backdrop-blur-sm"><PawPrint aria-label="Safe for pets" className="size-3.5" /></span>}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-3 pt-2.5">
        <h4 className="truncate text-[13.5px] font-semibold">{x.name}</h4>
        <p className="truncate text-[12px] text-ink-3 italic">{x.latin}</p>
        <p className="mt-auto flex items-center justify-between pt-2 text-[12.5px]">
          <span className="font-medium nums">${(x.cents / 100).toFixed(2)}</span>
          <span className="flex items-center gap-1 text-ink-3"><Light aria-hidden className="size-3.5" />{x.cm < 100 ? `${x.cm} cm` : `${x.cm / 100} m`}</span>
        </p>
      </div>
    </article>
  )
}

function Bloom({ color, art }: { color: Color; art: Art }) {
  const id = useId()
  const petal = swatch[color]
  /* White petals need a soft edge or they vanish into the paper. */
  const edge = color === 'white' ? { stroke: 'oklch(0.78 0.03 130)', strokeWidth: 0.7 } : {}
  const leaf = 'oklch(0.63 0.09 150)'
  const deep = 'oklch(0.52 0.08 155)'
  const heart = color === 'yellow' ? 'oklch(0.45 0.07 60)' : color === 'white' ? 'oklch(0.85 0.13 88)' : 'oklch(0.82 0.12 85)'
  const leaves = (
    <g fill={leaf} opacity="0.9">
      <path d="M80 98 C70 86 58 82 48 84 C56 92 68 96 80 98Z" />
      <path d="M80 98 C92 84 104 80 114 82 C106 92 94 96 80 98Z" fill={deep} opacity="0.8" />
    </g>
  )
  return (
    <svg aria-hidden viewBox="0 0 160 108" className="absolute inset-0 size-full">
      <defs>
        <filter id={`${id}g`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
      </defs>
      <ellipse cx="80" cy="100" rx="34" ry="3.5" fill="oklch(0.2 0.02 150 / 0.08)" />
      {art !== 'fan' && <circle cx="80" cy={art === 'spike' ? 46 : 44} r="26" fill={petal} opacity="0.45" filter={`url(#${id}g)`} />}
      {art === 'daisy' && (
        <g>
          <path d="M80 98 C80 80 81 62 80 46" stroke={deep} strokeWidth="1.6" fill="none" />
          {leaves}
          {Array.from({ length: 13 }, (_, i) => <ellipse key={i} cx="80" cy="30" rx="4.2" ry="13" fill={petal} opacity="0.88" {...edge} transform={`rotate(${(i * 360) / 13} 80 43)`} />)}
          <circle cx="80" cy="43" r="7" fill={heart} />
        </g>
      )}
      {art === 'round' && (
        <g>
          <path d="M80 98 C79 82 81 66 80 48" stroke={deep} strokeWidth="1.6" fill="none" />
          {leaves}
          {Array.from({ length: 5 }, (_, i) => <circle key={i} cx="80" cy="32" r="11.5" fill={petal} opacity="0.85" {...edge} transform={`rotate(${i * 72} 80 44)`} />)}
          <circle cx="80" cy="44" r="5" fill={heart} />
        </g>
      )}
      {art === 'spike' && (
        <g>
          <path d="M80 98 C80 76 80 44 80 18" stroke={deep} strokeWidth="1.6" fill="none" />
          {leaves}
          {Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx={80 + (i % 2 ? 4 : -4)} cy={22 + i * 6.5} rx={3 + i * 0.45} ry={3.6 + i * 0.4} fill={petal} opacity="0.9" />)}
        </g>
      )}
      {art === 'bell' && (
        <g>
          <path d="M70 98 C68 70 78 34 104 28" stroke={deep} strokeWidth="1.6" fill="none" />
          {leaves}
          {[[76, 50], [84, 38], [95, 31]].map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x} ${y} L${x} ${y + 4}`} stroke={deep} strokeWidth="1" />
              <path d={`M${x - 6} ${y + 16} C${x - 6} ${y + 6} ${x + 6} ${y + 6} ${x + 6} ${y + 16} Q${x} ${y + 13} ${x - 6} ${y + 16}Z`} fill={petal} opacity="0.92" />
            </g>
          ))}
        </g>
      )}
      {art === 'dome' && (
        <g>
          <path d="M80 98 C80 84 80 70 80 58" stroke={deep} strokeWidth="1.6" fill="none" />
          {leaves}
          {Array.from({ length: 19 }, (_, i) => {
            const a = i * 2.4, r = Math.sqrt(i) * 4.6
            return <circle key={i} cx={80 + Math.cos(a) * r * 1.25} cy={44 + Math.sin(a) * r * 0.8} r="5.2" fill={petal} opacity="0.78" />
          })}
        </g>
      )}
      {art === 'fan' && (
        <g>
          {[-52, -28, -8, 12, 34, 56].map((deg, i) => (
            <ellipse key={i} cx="80" cy="62" rx={i % 2 ? 8 : 9.5} ry="32" fill={i % 2 ? deep : petal} opacity={i % 2 ? 0.75 : 0.9} transform={`rotate(${deg} 80 96)`} />
          ))}
        </g>
      )}
    </svg>
  )
}
