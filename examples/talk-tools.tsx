'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Step, TalkTools } from '../components/talk-tools'

/* Sample content. The people and companies are made up. */
const steps: Step[] = [
  {
    id: 'read',
    doing: 'Reading the cart code',
    did: 'Read 3 files',
    ms: 900,
    tool: {
      kind: 'read',
      files: [
        { path: 'src/cart/total.ts', lines: 'lines 1–64' },
        { path: 'src/cart/total.test.ts', lines: 'lines 1–120' },
        { path: 'src/money/round.ts', lines: 'lines 1–22' },
      ],
    },
  },
  {
    id: 'test',
    doing: 'Running the cart tests',
    did: 'Ran the cart tests',
    ms: 1900,
    tool: {
      kind: 'test',
      total: 24,
      failed: [9, 17],
      output: [
        'PASS  src/cart/lines.test.ts (14)',
        'FAIL  src/cart/total.test.ts',
        '  × adds tax after the discount',
        '      Expected: 107.99',
        '      Received: 108.00',
        '  × splits a discount across two lines',
        '      Expected: 41.17',
        '      Received: 41.18',
        '',
        'Tests: 2 failed, 22 passed, 24 total',
      ].join('\n'),
    },
  },
  {
    id: 'edit',
    doing: 'Editing total.ts',
    did: 'Rounded once, at the end',
    ms: 1100,
    tool: {
      kind: 'edit',
      path: 'src/cart/total.ts',
      diff: [
        { type: ' ', n: 31, text: 'export function total(lines: Line[], tax: number) {' },
        { type: '-', n: 32, text: '  const sum = lines.reduce((s, l) => s + round(l.price * l.qty - l.off), 0)' },
        { type: '-', n: 33, text: '  return round(sum * (1 + tax))' },
        { type: '+', n: 32, text: '  // Round once, at the end. Rounding every line first' },
        { type: '+', n: 33, text: '  // drifts by a cent when a discount and tax meet.' },
        { type: '+', n: 34, text: '  const sum = lines.reduce((s, l) => s + l.price * l.qty - l.off, 0)' },
        { type: '+', n: 35, text: '  return round(sum * (1 + tax))' },
        { type: ' ', n: 36, text: '}' },
      ],
    },
  },
  {
    id: 'again',
    doing: 'Running the cart tests again',
    did: 'Ran the cart tests again',
    ms: 1900,
    tool: {
      kind: 'test',
      total: 24,
      failed: [],
      fixes: [9, 17],
      output: [
        'PASS  src/cart/lines.test.ts (14)',
        'PASS  src/cart/total.test.ts (10)',
        '  ✓ adds tax after the discount',
        '  ✓ splits a discount across two lines',
        '',
        'Tests: 24 passed, 24 total',
      ].join('\n'),
    },
  },
]

export const Demo = () => (
  <TalkTools
    title="checkout · fix/cart-total"
    ask="The cart total test is failing on main. Can you fix it?"
    plan="I’ll read the cart code, run the tests to see what fails, then fix it."
    steps={steps}
    summary={'Fixed. `total()` rounded each line before adding them up, so when a discount and tax met, the total drifted by a cent.\n\nIt now rounds **once, at the end**. Both failing tests pass, and nothing else changed.'}
  />
)
