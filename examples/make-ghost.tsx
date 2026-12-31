'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { MakeGhost } from '../components/make-ghost'

/* Sample content. The people and companies are made up. */
const initial = `The seed swap is back this spring, in the long shed by the water tanks. Bring anything you saved last autumn, even a few beans in an envelope.`

const next = [
  ' If you have nothing to bring, come anyway, because there are always more seeds than people.',
  ' Elif will have the kettle on from ten, and the tomato seedlings always go first.',
  ' Write the variety and the year on each packet if you can.',
  '\n\nSee you in the shed,\nMarta',
]

const suggest = async (before: string) => {
  await new Promise((r) => setTimeout(r, 380))
  /* Halfway through one of its sentences: offer the rest of it. */
  for (const s of next) {
    for (let k = s.length - 1; k >= 4; k--) if (before.endsWith(s.slice(0, k))) return s.slice(k)
  }
  /* At the end of a sentence: the next one it hasn't used yet. */
  if (!/[.?,\n]\s*$/.test(before)) return null
  const left = next.find((s) => !before.includes(s.trim().slice(0, 20)))
  if (!left) return null
  return /\s$/.test(before) ? left.replace(/^ /, '') : left
}

export const Demo = () => <MakeGhost meta="Larkfield Allotments · Spring newsletter" title="Seed swap, Saturday 14 March" initial={initial} suggest={suggest} />
