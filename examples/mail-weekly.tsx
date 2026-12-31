'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MailWeekly } from '../components/mail-weekly'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <MailWeekly
    product="Quire"
    from="week@quire.app"
    to="noor@fernmail.com"
    week="15 to 21 December"
    days={[
      { day: 'Mon', words: 420 },
      { day: 'Tue', words: 0 },
      { day: 'Wed', words: 610 },
      { day: 'Thu', words: 1180 },
      { day: 'Fri', words: 0 },
      { day: 'Sat', words: 540 },
      { day: 'Sun', words: 390 },
    ]}
    usual={2520}
    draft={{ title: 'Letters to the coast', lastLine: 'and the ferry was late again, so we walked the long way round.', when: 'Sunday, 4:12 pm' }}
    time="18:00"
    address="31 Harbor Row, Galway"
    others={[
      { from: 'Juno Okafor', subject: 'Re: Saturday walk', preview: 'That was lovely. Same time next month? I’ll bring the flask.', time: '16:20' },
      { from: 'Kiln Street Library', subject: 'A book you held is in', preview: '“The Living Garden” is at the front desk until Friday.', time: '11:05' },
      { from: 'Ilse at Paperleaf', subject: 'Your print proofs are ready', preview: 'Three pages, one note on the cover. Have a look when you can.', time: 'Sat' },
      { from: 'Riverline Rail', subject: 'Your seat for Thursday', preview: 'Coach C, seat 42, by the window. Doors close two minutes before.', time: 'Fri' },
    ]}
  />
)
