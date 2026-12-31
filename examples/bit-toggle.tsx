'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useRef, useState } from 'react'
import { BitToggle } from '../components/bit-toggle'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const Demo = () => {
  const [dawn, setDawn] = useState(false)
  const [frost, setFrost] = useState(true)
  const [vent, setVent] = useState(true)
  const [fahrenheit, setFahrenheit] = useState(false)
  const [fail, setFail] = useState(false)
  const failing = useRef(fail)
  failing.current = fail
  const low = fahrenheit ? '36°F' : '2°C'

  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-4">
        <section aria-labelledby="gh-title" className="w-full max-w-[460px] rounded-2xl bg-surface shadow-2">
          <header className="flex items-center gap-3 px-6 pt-5 pb-4">
            <div className="min-w-0 flex-1">
              <h3 id="gh-title" className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">Greenhouse north</h3>
              <p className="text-[13px] text-ink-3">Tomatoes, peppers and basil</p>
            </div>
            <span className="text-[13px] text-ink-2" aria-hidden>°F</span>
            <BitToggle size="sm" hideLabel label="Show temperatures in Fahrenheit" on={fahrenheit} onChange={setFahrenheit} />
          </header>
          <div className="divide-y divide-line border-t border-line px-6">
            <BitToggle
              className="py-4"
              label="Water at dawn"
              hint="Runs the drip line for 12 minutes at 5:40."
              on={dawn}
              onChange={async (v: boolean) => {
                await wait(1100)
                if (failing.current) { setFail(false); throw new Error('The valve didn’t answer') }
                setDawn(v)
              }}
            />
            <BitToggle className="py-4" label="Frost alerts" hint={`A note to your phone when the night drops below ${low}.`} on={frost} onChange={setFrost} />
            <BitToggle className="py-4" label="Open the vents when it’s warm" hint={`Above ${fahrenheit ? '79°F' : '26°C'}, closing again at dusk.`} on={vent} onChange={setVent} />
          </div>
        </section>
        <Button size="sm" variant="ghost" aria-pressed={fail} onClick={() => setFail((f) => !f)}>{fail ? 'The valve will fail next time' : 'Make the valve fail'}</Button>
      </div>
    </Kit>
  )
}
