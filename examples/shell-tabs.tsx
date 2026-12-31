'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ShellTabs, type TabDoc } from '../components/shell-tabs'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const docs: TabDoc[] = [
  {
    id: 'brief',
    title: 'Harbor signage brief',
    paragraphs: [
      'The harbor is getting new signs for the first time since 1987. Most of the old ones are still standing, but the paint has gone soft and half the arrows point to places that closed years ago.',
      'People arrive three ways: on the ferry from Bergen, by the coast road, and on foot from the old town. Each group needs a different first sign, and none of them should need to stop and think.',
      'Ferry passengers come off in a crowd of two or three hundred, usually with luggage. They want the taxi rank, the bus stop and the toilets, in that order. The first sign they see should answer all three from twenty meters away.',
      'Drivers on the coast road get one chance. The turning for the car park comes right after a bend, and today most people miss it and loop back through the fish market, which nobody enjoys.',
      'Walkers from the old town are the slowest and the most curious. They will read a longer sign if it tells them something worth knowing, like when the next boat leaves or where the old customs house stood.',
      'We want one family of signs, not three. The same post, the same panel, the same lettering, scaled for distance. A walker should recognize a driver’s sign as a bigger cousin of the one beside them.',
      'Color: the harbor authority asked for their blue. We tried it on site and it disappears against the water on a gray day, which is most days. We’re proposing a warm off-white panel with the blue kept for the arrows only.',
      'Lettering needs to work at 40 millimetres on a walking sign and at 300 on the road. We’ve tested three typefaces on printed boards at the north pier. The plainest one won every time, especially in rain.',
      'Every sign gets a small map in the corner, always oriented the way you are facing. Fixed north-up maps confuse people more than they help, and the pier is long enough that it matters.',
      'Lighting: the road signs are lit from above. The walking signs aren’t lit at all; instead the letters are cut through the panel and the street lamps behind do the work. It costs less and looks calmer at night.',
      'We’ll put up two full-size prototypes on the north pier in March and watch for a fortnight. If people still ask the café staff where the buses are, we haven’t finished.',
      'Drawings for the first twelve signs are due on the 14th. Jun is doing the road set, Marta the walking set, and I’ll pull the maps together.',
    ],
  },
  {
    id: 'bergen',
    title: 'Notes from Bergen',
    paragraphs: [
      'Two days in Bergen looking at the old ferry signs, and a few ideas I want to keep before they fade.',
      'The best signs were the oldest. Enamel, a single color, and lettering that someone had clearly drawn by hand to fit the panel. Nothing was centered for the sake of it.',
      'At the fish market, the stall numbers are painted on the awnings rather than on signs. You can see them from across the square, and they move with the stall when it moves. Worth stealing.',
      'There’s a small brass plate set into the quay where the first steamship tied up. People stop and read it, and then they look out at the water. A sign doesn’t have to point anywhere to be useful.',
      'The new signs at the terminal are fine but forgettable. Gray panels, white text, a lot of pictograms. I couldn’t remember a single one an hour later.',
      'Wayfinding on the funicular is excellent. Each station has its own color, and the color is on everything: the platform edge, the bench, the bin. You never need to read the name.',
      'Weather: it rained for most of both days. Anything glossy was unreadable at an angle. Matte panels and deep-cut letters held up far better. Our north pier will have the same problem.',
      'I spoke to a harbor worker who has been there forty years. He said visitors never look up. Every sign above head height is wasted. Keep the important ones at eye level, he said, and don’t make them shout.',
      'Photos are in the shared folder, sorted by place. The ones marked with a star are the ones I think we should talk about on Monday.',
    ],
  },
  {
    id: 'intro',
    title: 'Spring catalog, introduction',
    paragraphs: [
      'Every spring we go back to the harbor. The light comes back first, low and gold across the water, and then the boats, one by one, as the owners scrape and paint and argue about colors.',
      'This catalog is about that slow return. Twelve pieces made over the winter, most of them small, all of them meant to be used: a set of cups glazed the gray-green of the shallows, a linen apron, a lamp that dims like a long evening.',
      'We made fewer things this year, on purpose. Each one went through more hands and more versions than usual. The cups took nine rounds of glaze before Marta was happy with how the color pooled at the rim.',
      'The photographs were taken over four mornings on the north pier, using only the light that was there. When it rained, we waited. When the fog came in, we kept shooting, and some of those pictures are our favorites.',
      'Everything here is made within a day’s drive of the studio. We know the potter, the weaver and the man who turns the lamp bases, and we visited each of them more than once.',
      'Prices are on the last page. We’ve kept them as close to last year’s as we could, and where they went up we’ve said why.',
      'If you’d like to see anything in person, the studio is open on Saturday mornings from April. Come and pick up a cup and see how it sits in your hand.',
      'Thank you for reading, and for coming back every spring.',
    ],
  },
  {
    id: 'suppliers',
    title: 'Supplier list',
    paragraphs: [
      'Who we work with, what they make for us, and how to reach them. Keep this up to date when anything changes.',
      'Clay and glaze: Holm Ceramics, two hours north. Ask for Agnes. Lead time is six weeks in winter, four in summer. They fire on Tuesdays and Fridays.',
      'Linen: Vale Weavers, in the valley past the reservoir. They need the color reference on fabric, not paper. Minimum order is forty meters.',
      'Lamp bases: Tomas Achebe, who turns them by hand in his garage. He doesn’t use email. Call before ten in the morning or after six.',
      'Printing: Northlight Press for the catalog and the price cards. They can hold the press for us if we confirm two weeks ahead.',
      'Paper: we use the 120gsm uncoated stock for the catalog and the 300gsm for cards. Both come through Northlight, but order them a month early in spring.',
      'Packaging: recycled card boxes from Fenwick & Daughters. The cup boxes have a paper insert; the lamp boxes have a moulded pulp tray.',
      'Couriers: Coastline for anything fragile within the region, the national post for everything else. Coastline collects on Mondays and Thursdays.',
      'Photography: Leo Brandt. He invoices after each shoot and is paid within fourteen days.',
      'If a supplier changes their prices, note the date and the old price here, so we can explain it on the last page of the catalog.',
    ],
  },
]

export const Demo = () => (
  <Kit>
    <div className="w-full max-w-[980px]">
      <ShellTabs
        docs={docs}
        open={['brief', 'bergen', 'intro', 'suppliers']}
        active="intro"
        start={{ brief: { read: 0.42 }, bergen: { read: 0.68, unsaved: true }, suppliers: { read: 0.16 } }}
        onSave={async () => { await wait(600) }}
        className="h-[560px] max-sm:h-[540px]"
      />
    </div>
  </Kit>
)
