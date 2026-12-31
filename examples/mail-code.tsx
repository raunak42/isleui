'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MailCode } from '../components/mail-code'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MailCode
    product="Tern"
    from="signin@tern.app"
    to="noor@fernmail.com"
    code="482913"
    minutes={10}
    asked={{ from: 'Safari on a Mac', near: 'Lisbon', at: '9:41' }}
    address="14 Rua das Flores, Lisbon"
    others={[
      { from: 'Ilse at Paperleaf', subject: 'Your print proofs are ready', preview: 'Three pages, one note on the cover. Have a look when you can.', time: '9:12' },
      { from: 'Juno Okafor', subject: 'Saturday walk', preview: 'Meeting at the bakery at 8 if the rain holds off. Bring the map.', time: '8:47' },
      { from: 'Riverline Rail', subject: 'Your seat for Thursday', preview: 'Coach C, seat 42, by the window. Doors close two minutes before.', time: 'Yesterday' },
      { from: 'Harbor', subject: 'Mara left a comment', preview: '“Can we move the launch notes to Tuesday?” on Fieldwork plan.', time: 'Yesterday' },
    ]}
  />
)
