'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MailTrial } from '../components/mail-trial'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MailTrial
    product="Lumen"
    from="hello@lumen.photos"
    to="noor@fernmail.com"
    endsOn="Friday, 2 January"
    endsDay="Friday"
    trialDays={14}
    daysLeft={3}
    keep={['All 214 photos and every edit you made', 'The 4 albums you shared, and their links']}
    lose={['Editing raw files', 'Making more than 3 new albums']}
    price="Pro is $8 a month, or $72 a year."
    time="9:30"
    address="88 Alder Street, Portland"
    others={[
      { from: 'Juno Okafor', subject: 'Photos from the walk', preview: 'The one by the bridge came out well. Sending the rest tonight.', time: '8:58' },
      { from: 'Riverline Rail', subject: 'Your seat for Thursday', preview: 'Coach C, seat 42, by the window. Doors close two minutes before.', time: '8:15' },
      { from: 'Kiln Street Library', subject: 'A book you held is in', preview: '“The Living Garden” is at the front desk until Friday.', time: 'Yesterday' },
      { from: 'Ilse at Paperleaf', subject: 'Your print proofs are ready', preview: 'Three pages, one note on the cover. Have a look when you can.', time: 'Mon' },
    ]}
  />
)
