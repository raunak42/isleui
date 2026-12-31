'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Choice, TalkClarify } from '../components/talk-clarify'

/* Sample content. The people and companies are made up. */
const choices: Choice[] = [
  {
    id: 'slow',
    label: 'Slow',
    hint: 'A few things a day, long lunches',
    intro: 'Slow it is. Three stops a day, nothing before ten, and time to sit down wherever you like.',
    days: [
      [
        { time: '10:00', title: 'Coffee and pastries in Bonfim', note: 'A quiet neighborhood to start in, ten minutes from the center.', kind: 'eat', hours: 1 },
        { time: '12:30', title: 'Long lunch by the river in Ribeira', note: 'Grilled sardines. Ask for a table outside.', kind: 'eat', hours: 2.5 },
        { time: '17:30', title: 'Sunset from the Jardim do Morro', note: 'Cross the top deck of the bridge on foot to get there.', kind: 'see', hours: 2 },
      ],
      [
        { time: '10:30', title: 'Tiles at São Bento station', note: 'Twenty minutes is plenty. Go before the tour groups.', kind: 'see', hours: 1 },
        { time: '13:00', title: 'Lunch and a slow afternoon in Foz', note: 'Where the river meets the sea. Bring a jacket.', kind: 'rest', hours: 3.5 },
        { time: '19:30', title: 'Dinner in Cedofeita', note: 'Book ahead for Sunday, places fill up.', kind: 'eat', hours: 2 },
      ],
    ],
  },
  {
    id: 'balanced',
    label: 'Balanced',
    hint: 'A plan for the morning and one for the afternoon',
    intro: 'A balanced weekend: something in the morning, something in the afternoon, evenings free.',
    days: [
      [
        { time: '9:30', title: 'Tiles at São Bento station', kind: 'see', hours: 0.8 },
        { time: '10:30', title: 'Walk down to Ribeira', note: 'Downhill all the way, through the old lanes.', kind: 'walk', hours: 1 },
        { time: '13:00', title: 'Lunch by the river', kind: 'eat', hours: 1.5 },
        { time: '15:30', title: 'Port cellars in Gaia', note: 'Most tours run on the hour. Tastings included.', kind: 'see', hours: 2 },
      ],
      [
        { time: '10:00', title: 'Bolhão market', note: 'Fruit, cheese and tinned fish for the train home.', kind: 'eat', hours: 1.2 },
        { time: '12:00', title: 'Serralves gardens', kind: 'walk', hours: 2.5 },
        { time: '15:30', title: 'Tram 1 out to Foz', note: 'Old wooden tram along the river.', kind: 'see', hours: 1 },
        { time: '17:00', title: 'Drinks by the sea', kind: 'rest', hours: 1.5 },
      ],
    ],
  },
  {
    id: 'full',
    label: 'Full',
    hint: 'See as much as we can',
    intro: 'Full days, then. Comfortable shoes: this is about 14 km of walking each day.',
    days: [
      [
        { time: '8:30', title: 'Breakfast at Bolhão market', kind: 'eat', hours: 0.6 },
        { time: '9:30', title: 'Tiles at São Bento station', kind: 'see', hours: 0.5 },
        { time: '10:15', title: 'Clérigos tower', note: 'Two hundred steps for the best view in town.', kind: 'see', hours: 0.8 },
        { time: '11:30', title: 'Walk down to Ribeira', kind: 'walk', hours: 0.8 },
        { time: '13:00', title: 'Lunch by the river', kind: 'eat', hours: 1 },
        { time: '14:30', title: 'Port cellars in Gaia', kind: 'see', hours: 1.5 },
        { time: '18:30', title: 'Sunset from the Jardim do Morro', kind: 'rest', hours: 1 },
      ],
      [
        { time: '9:00', title: 'Serralves gardens', kind: 'walk', hours: 1.5 },
        { time: '11:00', title: 'Museum at Serralves', kind: 'see', hours: 1.2 },
        { time: '13:00', title: 'Lunch in Foz', kind: 'eat', hours: 1 },
        { time: '14:30', title: 'Walk the seafront to Matosinhos', note: 'Flat and easy, about 5 km.', kind: 'walk', hours: 1.5 },
        { time: '17:00', title: 'Tram 1 back to the center', kind: 'see', hours: 0.6 },
        { time: '20:00', title: 'Dinner in Cedofeita', kind: 'eat', hours: 1.5 },
      ],
    ],
  },
]

export const Demo = () => (
  <TalkClarify
    ask="Plan two days in Porto for us, the weekend of May 16."
    question="Happy to. One thing first: how full should the days be?"
    choices={choices}
    dayNames={['Saturday, May 16', 'Sunday, May 17']}
    match={(t) => (/slow|relax|easy|lazy|chill/i.test(t) ? 'slow' : /lot|full|busy|everything|much/i.test(t) ? 'full' : 'balanced')}
  />
)
