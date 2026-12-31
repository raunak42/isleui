'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { PartContact, type Way } from '../components/part-contact'

/* Sample content. The people and companies are made up. */
const ways: Way[] = [
  { id: 'walk', label: 'Walk', from: 'Cais station', minutes: 12, start: [80, 312], path: 'M80 312 C120 306 150 303 170 301 L176 251 L412 245 L414 190' },
  { id: 'tram', label: 'Tram', from: 'Tram 15, Rua do Fio', minutes: 6, start: [575, 241], path: 'M575 241 L412 245 L414 190' },
  { id: 'bike', label: 'Bike', from: 'Bike dock, Largo', minutes: 8, start: [30, 129], path: 'M30 129 L417 122 L414 190' },
]

export const Demo = () => (
  <PartContact
    title="Come and see the presses."
    line="We print in a small workshop by the river. Visitors are welcome, no appointment needed."
    name="Pressed"
    address={['Rua do Fio 14', '1200-150 Lisbon, Portugal']}
    zone="Europe/Lisbon"
    hours={{ 0: null, 1: null, 2: [10, 18], 3: [10, 18], 4: [10, 18], 5: [10, 18], 6: [10, 14] }}
    ways={ways}
    door={[414, 190]}
    contact={[{ label: 'hello@pressed.pt', href: 'mailto:hello@pressed.pt' }, { label: '+351 21 340 0192', href: 'tel:+351213400192' }]}
    directions="#directions"
  />
)
