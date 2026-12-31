'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Point, StoreReviews } from '../components/store-reviews'

/* Sample content. The people and companies are made up. */
const points: Point[] = [
  {
    text: 'Keeps you dry in proper, all-day rain',
    tone: 'good',
    count: 96,
    quotes: [
      { name: 'Maren L.', place: 'Bergen', stars: 5, bought: 'Bought M', when: 'Oct', says: 'bone dry underneath', text: 'Walked the coast path for six hours in sideways rain and was bone dry underneath. My old shell gave up after two.' },
      { name: 'Dev P.', place: 'Glasgow', stars: 5, bought: 'Bought L', when: 'Sep', says: 'water just beads and rolls off', text: 'Cycle to work every day. After a month the water just beads and rolls off, same as day one.' },
      { name: 'Hana S.', place: 'Portland', stars: 4, bought: 'Bought S', when: 'Nov', says: 'the seams have held up', text: 'The seams have held up through a very wet autumn. Only the cuffs get damp if I hold my arms up.' },
    ],
  },
  {
    text: 'Runs a little small across the shoulders',
    tone: 'mixed',
    count: 41,
    quotes: [
      { name: 'Tom W.', place: 'Leeds', stars: 4, bought: 'Bought L, usually M', when: 'Nov', says: 'size up if you wear a fleece under it', text: 'Lovely jacket, but size up if you wear a fleece under it. The M pulled across my back when I reached forward.' },
      { name: 'Ines R.', place: 'Lisbon', stars: 4, bought: 'Bought M, usually M', when: 'Oct', says: 'snug in the shoulders', text: 'Fits well over a T-shirt and is a little snug in the shoulders with anything thicker. Length is perfect.' },
      { name: 'Kofi A.', place: 'Toronto', stars: 5, bought: 'Bought XL, usually L', when: 'Aug', says: 'went one size up and it is spot on', text: 'Read the other reviews, went one size up and it is spot on, sleeves included.' },
    ],
  },
  {
    text: 'Packs down into its own pocket',
    tone: 'good',
    count: 58,
    quotes: [
      { name: 'Sophie K.', place: 'Munich', stars: 5, bought: 'Bought S', when: 'Jul', says: 'folds into the chest pocket', text: 'It folds into the chest pocket and lives in my bag all summer. About the size of a grapefruit.' },
      { name: 'Rafael M.', place: 'Seattle', stars: 5, bought: 'Bought M', when: 'Sep', says: 'clips to my harness', text: 'Packed, it clips to my harness and I forget it is there until the weather turns.' },
      { name: 'Lou B.', place: 'Lyon', stars: 4, bought: 'Bought M', when: 'Jun', says: 'takes a minute to stuff back in', text: 'Packs small, though it takes a minute to stuff back in the first few times.' },
    ],
  },
  {
    text: 'The hood stays put in the wind',
    tone: 'good',
    count: 37,
    quotes: [
      { name: 'Aoife D.', place: 'Galway', stars: 5, bought: 'Bought S', when: 'Nov', says: 'never once blew back', text: 'Very windy headland, and the hood never once blew back. The brim keeps rain off my glasses too.' },
      { name: 'Jonas E.', place: 'Oslo', stars: 5, bought: 'Bought L', when: 'Oct', says: 'turns with my head', text: 'One pull at the back and it turns with my head instead of me looking at the inside of it.' },
      { name: 'Priya N.', place: 'Wellington', stars: 4, bought: 'Bought M', when: 'Aug', says: 'fits over a helmet', text: 'Fits over a helmet, just. Without one it cinches down nicely.' },
    ],
  },
  {
    text: 'Gets clammy on long climbs',
    tone: 'bad',
    count: 23,
    quotes: [
      { name: 'Grace H.', place: 'Denver', stars: 3, bought: 'Bought M', when: 'Sep', says: 'wet from the inside on the way up', text: 'Great on the summit, but I was wet from the inside on the way up. Wish it had pit zips.' },
      { name: 'Ben C.', place: 'Edinburgh', stars: 3, bought: 'Bought L', when: 'Oct', says: 'breathes less than I hoped', text: 'Breathes less than I hoped for running. Fine for walking and the commute.' },
      { name: 'Yuki T.', place: 'Sapporo', stars: 4, bought: 'Bought S', when: 'Nov', says: 'open the front on steep bits', text: 'I open the front on steep bits and it is fine. Everything else about it is excellent.' },
    ],
  },
]

export const Demo = () => <StoreReviews product="Harbor shell" rating={4.6} total={212} points={points} />
