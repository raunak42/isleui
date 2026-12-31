'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MailInvite } from '../components/mail-invite'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MailInvite
    product="Harbor"
    from="invites@harbor.app"
    to="noor@fernmail.com"
    team="Spring field trips"
    inviter="Mara Lindqvist"
    note="We plan the field trips here. Could you add the tide times for each beach?"
    members={['Mara Lindqvist', 'Jonah Pike', 'Aiyana Bell', 'Lea Duval', 'Wren Holloway', 'Otto Brandt']}
    until="2 January"
    time="11:24"
    address="5 Quay Street, Oslo"
    others={[
      { from: 'Juno Okafor', subject: 'Saturday walk', preview: 'Meeting at the bakery at 8 if the rain holds off. Bring the map.', time: '10:47' },
      { from: 'Kiln Street Library', subject: 'A book you held is in', preview: '“The Living Garden” is at the front desk until Friday.', time: '9:05' },
      { from: 'Riverline Rail', subject: 'Your seat for Thursday', preview: 'Coach C, seat 42, by the window. Doors close two minutes before.', time: 'Yesterday' },
      { from: 'Ilse at Paperleaf', subject: 'Your print proofs are ready', preview: 'Three pages, one note on the cover. Have a look when you can.', time: 'Mon' },
    ]}
  />
)
