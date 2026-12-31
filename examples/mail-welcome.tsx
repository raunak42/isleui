'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MailWelcome } from '../components/mail-welcome'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MailWelcome
    product="Brook"
    name="Noor"
    from="hello@brook.app"
    to="noor@fernmail.com"
    notesAddress="notes@brook.app"
    humanAddress="elin@brook.app"
    example={{ reply: 'Tomatoes by the fence. Ask Juno for seeds before March.', title: 'Tomatoes by the fence' }}
    time="10:02"
    address="2 Mill Lane, Bristol"
    others={[
      { from: 'Juno Okafor', subject: 'Saturday walk', preview: 'Meeting at the bakery at 8 if the rain holds off. Bring the map.', time: '9:47' },
      { from: 'Ilse at Paperleaf', subject: 'Your print proofs are ready', preview: 'Three pages, one note on the cover. Have a look when you can.', time: '9:12' },
      { from: 'Riverline Rail', subject: 'Your seat for Thursday', preview: 'Coach C, seat 42, by the window. Doors close two minutes before.', time: 'Yesterday' },
      { from: 'Kiln Street Library', subject: 'A book you held is in', preview: '“The Living Garden” is at the front desk until Friday.', time: 'Yesterday' },
    ]}
  />
)
