'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Kind, type Note, ProofNotes } from '../components/proof-notes'

/* Sample content. The people and companies are made up. */
const kinds: Kind[] = [
  { id: 'balcony', label: 'Balconies', plural: 'people who grow on a balcony' },
  { id: 'plot', label: 'Allotments', plural: 'people with an allotment' },
  { id: 'market', label: 'Market growers', plural: 'people who grow to sell' },
  { id: 'school', label: 'School gardens', plural: 'teachers who run a school garden' },
]

const notes: Note[] = [
  { kind: 'balcony', says: 'Four pots, one chilli plant, and it still tells me when to water. It never makes me feel silly for having so little.', who: 'Inês', where: 'Lisbon', when: 'Apr' },
  { kind: 'plot', says: 'My plot neighbor asked how I knew to get the leeks in early. I showed her the planting calendar. Now she has it too.', who: 'Graham', where: 'Sheffield', when: 'May' },
  { kind: 'market', says: 'Succession sowing used to live on the back of an envelope. Now the salad beds turn over every three weeks, on time.', who: 'Odile', where: 'Lyon', when: 'Jun' },
  { kind: 'school', says: 'Thirty seven-year-olds, one shared plan on the classroom screen. They check the frost warning before I do.', who: 'Mr Achterberg', where: 'Utrecht', when: 'Mar' },
  { kind: 'balcony', says: 'It knew my balcony faces north before I did. The tomatoes went to the sunny side and finally ripened.', who: 'Kenji', where: 'Osaka', when: 'Aug' },
  { kind: 'plot', says: 'The crop rotation view is the reason my brassicas stopped getting clubroot. Three years of notes, all in one place.', who: 'Bernadette', where: 'Cork', when: 'Feb' },
  { kind: 'market', says: 'I can see what is ready to pick on Friday before I write the market board. Fewer wasted bunches.', who: 'Tomasz', where: 'Kraków', when: 'Jul' },
  { kind: 'school', says: 'When a class moves up a year, the garden plan goes with them. Nobody starts from a bare bed again.', who: 'Ms Oduya', where: 'Leeds', when: 'Sep' },
  { kind: 'balcony', says: 'Herbs only, and that is fine. The basil reminder saved it twice in July.', who: 'Priya', where: 'Pune', when: 'Jul' },
  { kind: 'plot', says: 'I share the plot with my brother. We used to argue about who watered last. The log settles it.', who: 'Ruairí', where: 'Galway', when: 'Jun' },
  { kind: 'market', says: 'The harvest log turned into my best sales tool. Customers like knowing a lettuce was cut that morning.', who: 'Amara', where: 'Bristol', when: 'May' },
  { kind: 'school', says: 'The children photograph the beans each week and the app lines the photos up. Growth they can actually see.', who: 'Mrs Lindqvist', where: 'Malmö', when: 'Jun' },
  { kind: 'plot', says: 'Honest gripe: the seed list could sort by sowing date. Everything else just works.', who: 'Dev', where: 'Leicester', when: 'Apr' },
  { kind: 'balcony', says: 'I moved flats in spring and redrew the balcony in five minutes. The plants all kept their history.', who: 'Sofia', where: 'Turin', when: 'Apr' },
  { kind: 'market', says: 'Two greenhouses and a field, one plan. My partner and I stopped double-sowing the same row.', who: 'Hendrik', where: 'Ghent', when: 'Mar' },
  { kind: 'school', says: 'Plain enough that a supply teacher can pick it up on a Monday morning and know what needs doing.', who: 'Mr Banerjee', where: 'Croydon', when: 'Oct' },
  { kind: 'plot', says: 'Garlic in by the shortest day, out by the longest. It reminded me on both.', who: 'Margit', where: 'Graz', when: 'Dec' },
  { kind: 'balcony', says: 'Strawberries in a hanging bag. I had no idea they needed feeding. Now I do, and there are strawberries.', who: 'Luka', where: 'Zagreb', when: 'Jun' },
  { kind: 'market', says: 'Frost alerts come in before the forecast on the radio. That warning saved a whole bed of courgettes.', who: 'Clémence', where: 'Nantes', when: 'May' },
  { kind: 'school', says: 'We had a sunflower competition between classes. The chart of heights went up in the hall for a month.', who: 'Ms Haddad', where: 'Marseille', when: 'Aug' },
]

const mixed = [0, 5, 2, 3, 6, 1, 7, 4, 11, 10, 8, 9, 13, 14, 12, 15, 17, 19, 18, 16].map((i) => notes[i])

export const Demo = () => (
  <ProofNotes
    title="Notes from people who grow things."
    line="Point at a kind of garden to find its notes in the wall. Pick one to read only those."
    kinds={kinds}
    notes={mixed}
    method="From our spring survey of 3,200 gardeners, only from people who ticked “you can quote me”. Trimmed for length, never reworded, the grumbles left in."
  />
)
