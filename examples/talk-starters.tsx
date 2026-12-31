'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Starter, TalkStarters } from '../components/talk-starters'
import { pace, wait } from '../components/ui/chat-text'

/* Sample content. The people and companies are made up. */
const starters: Starter[] = [
  {
    id: 'osmosis',
    where: 'p. 112',
    trace: {
      kind: 'highlight',
      text: 'In osmosis, water crosses the membrane toward the side with more dissolved solute, until both sides even out.',
      marked: 'toward the side with more dissolved solute',
    },
    ask: 'Explain this like I’m new to it',
  },
  {
    id: 'quiz',
    where: 'Quiz 4 · question 7',
    trace: { kind: 'quiz', question: 'A red blood cell in salt water will…', picked: 'Swell and burst', right: 'Shrink' },
    ask: 'Why does it shrink?',
  },
  {
    id: 'note',
    where: '9:41 pm',
    trace: { kind: 'note', text: 'active transport needs ATP. why can’t it just diffuse like everything else??' },
    ask: 'Answer the question in my note',
  },
]

const answers: Record<string, string> = {
  osmosis:
    'Picture two rooms joined by a door that only water can fit through. One room is crowded with salt, the other is nearly empty.\n\nWater drifts toward the **crowded room**, because there’s less free water on that side. It keeps going until both rooms feel equally crowded.\n\nThat’s all your highlight says: water goes where the solute is.',
  quiz:
    'Salt water has more solute outside the cell than inside it. So water leaves the cell, heading **toward the salt**, the same rule as your highlight on page 112.\n\nLosing water makes the cell shrivel. It would only swell and burst in the opposite case: dropped into **pure water**, where water rushes in.',
  note:
    'Diffusion only ever goes **downhill**, from more crowded to less crowded. It can’t pile things up.\n\nCells often need the opposite: lots of potassium inside even though there’s little outside. Pushing against the crowd takes work, and **ATP is the energy** that pays for each push.',
  other:
    'Good question. Chapter 4 comes down to one idea: things spread from crowded to less crowded on their own, and moving them the other way costs the cell energy.\n\nTell me which part feels shaky and I’ll go through it with an example.',
}

export const Demo = () => (
  <TalkStarters
    title="Biology 102 · Chapter 4"
    heading="What should we go over?"
    sub="Picked from what you were studying tonight."
    placeholder="Ask about chapter 4"
    starters={starters}
    reply={async function* (_text, starter, signal) {
      await wait(900, signal)
      yield* pace(answers[starter?.id ?? 'other'], { seed: 4, signal, speed: 0.9 })
    }}
  />
)
