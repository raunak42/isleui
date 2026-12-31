'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { BitCopy } from '../components/bit-copy'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const steps = [
  { n: 1, title: 'Install the tool on the hub', node: <BitCopy kind="code" prompt="$" name="Copy install command" value="npm install -g @plotwise/hub" /> },
  { n: 2, title: 'Sign it in with this key', node: <BitCopy kind="secret" name="Copy hub key" value="plot_hub_7Qk2mVx9RtLc84Fa" /> },
  { n: 3, title: 'Or send the setup page to someone there', node: <BitCopy kind="link" name="Copy setup link" value="https://plotwise.app/setup/greenhouse-north" /> },
]

export const Demo = () => (
  <Kit>
    <section aria-labelledby="hub-title" className="w-full max-w-[480px] rounded-2xl bg-surface p-6 shadow-2">
      <h3 id="hub-title" className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">Connect the greenhouse hub</h3>
      <p className="mt-1 text-pretty text-ink-2">It reports soil moisture and the overnight low every ten minutes.</p>
      <ol className="mt-5 space-y-4">
        {steps.map((s) => (
          <li key={s.n}>
            <p className="mb-2 flex items-baseline gap-2 text-[13.5px] text-ink-2">
              <span aria-hidden className="nums text-ink-3">{s.n}</span>
              <span className="text-pretty">{s.title}</span>
            </p>
            {s.node}
          </li>
        ))}
      </ol>
    </section>
  </Kit>
)
