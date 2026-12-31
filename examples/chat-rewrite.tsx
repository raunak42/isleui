'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ChatRewrite } from '../components/chat-rewrite'
import { pace, wait } from '../components/ui/chat-text'

/* Sample content. The people and companies are made up. */
const draft = `Hi Maya,

I’m really sorry, but your dining table is going to be about a week late. Our supplier ran out of the white oak we use for the top, and the new batch only arrived yesterday.

We’ve already started on it, and it should be ready to deliver on Thursday, March 18. If that day doesn’t work, just tell me another one and we’ll make it fit.

Because of the wait, we’ll take the $120 delivery charge off your bill. I know you planned around the original date, and I’m sorry we let you down.

Thanks for bearing with us,
Sam`

const versions: Record<number, Record<string, string>> = {
  1: { shorter: 'Sorry, your dining table will be about a week late.', warmer: 'I’m so sorry, Maya, but your dining table is going to be about a week later than we promised.', formal: 'I regret to tell you that your dining table will be delayed by about one week.' },
  2: { shorter: 'Our supplier ran out of white oak, and new stock only arrived yesterday.', warmer: 'Our supplier ran out of the white oak we use for the top, which frustrated us too, but the new batch finally arrived yesterday.', formal: 'Our supplier ran out of the white oak used for the top, and the replacement batch arrived only yesterday.' },
  3: { shorter: 'It’s underway and should be ready on Thursday, March 18.', warmer: 'We’ve already started on it, and we’re aiming to bring it to you on Thursday, March 18.', formal: 'Work has already begun, and we expect to deliver it on Thursday, March 18.' },
  4: { shorter: 'If Thursday doesn’t suit you, pick another day.', warmer: 'If Thursday isn’t good for you, just tell me a day that is and we’ll work around you.', formal: 'Should that date be inconvenient, please let us know which day would suit you better.' },
  5: { shorter: 'We’ll waive the $120 delivery charge.', warmer: 'To make up for the wait, we’ll take the $120 delivery charge off your bill.', formal: 'In recognition of the delay, we will remove the $120 delivery charge from your invoice.' },
  6: { shorter: 'I’m sorry we upset your plans.', warmer: 'I know you’d planned around the original date, and I’m truly sorry we let you down.', formal: 'We understand you had planned around the original date, and we apologize for the inconvenience.' },
}

const answers: Record<number, string> = {
  1: 'Saying **about a week** keeps it honest without promising a day you might miss. The exact date comes in the next paragraph, so she isn’t left guessing.',
  2: 'Naming the supplier tells Maya it wasn’t carelessness. You could drop **only arrived yesterday** if you’d rather not show how tight things were.',
  3: 'March 18 is a Thursday. The workshop has the table finished on the 16th, so there’s a day to spare if anything slips.',
  4: 'It puts the choice in her hands, which matters after a delay. If you need a firm answer, add **by Monday** so the van can be booked.',
  5: 'Her order’s delivery charge is **$120**, so this refunds it exactly. Some shops offer 10% off instead, which would be **$186** on this table.',
  6: 'It owns the mistake without overdoing it. One apology at the start and this one at the end is about right.',
}

export const Demo = () => (
  <ChatRewrite
    request="Write back to Maya. Her table is a week late because our supplier ran out of oak. Offer something for the trouble."
    draft={draft}
    to="Maya Okafor"
    subject="Your dining table"
    styles={[{ id: 'shorter', label: 'Shorter' }, { id: 'warmer', label: 'Warmer' }, { id: 'formal', label: 'More formal' }]}
    rewrite={async function* (sentence, style, i, signal) {
      await wait(450 + i * 60, signal)
      yield* pace(versions[i]?.[style] ?? sentence, { seed: i * 7 + style.length, signal, speed: 0.8 })
    }}
    ask={async function* (_q, _sentence, i, signal) {
      await wait(800, signal)
      yield* pace(answers[i] ?? 'That part reads clearly as it is.', { seed: i, signal })
    }}
  />
)
