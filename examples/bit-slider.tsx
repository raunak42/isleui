'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Sun } from 'lucide-react'
import { useState } from 'react'
import { BitSlider } from '../components/bit-slider'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
export const Demo = () => {
  const [bright, setBright] = useState(64)
  const [warm, setWarm] = useState(4200)
  const [hours, setHours] = useState(14)
  return (
    <Kit>
      <section aria-labelledby="shelf-title" className="w-full max-w-[440px] rounded-2xl bg-surface p-6 shadow-2">
        <h3 id="shelf-title" className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">Seedling shelf</h3>
        <p className="mt-0.5 text-[13px] text-ink-3">Grow lights · 3 trays of chillies</p>
        <div className="mt-5 flex flex-col gap-6">
          <BitSlider kind="fill" icon={Sun} label="Brightness" value={bright} onChange={setBright} format={(v) => `${v}%`} />
          <BitSlider kind="line" label="Warmth" value={warm} onChange={setWarm} min={2700} max={6500} step={100} format={(v) => `${v.toLocaleString('en-GB')} K`} />
          <BitSlider kind="steps" label="Light each day" value={hours} onChange={setHours} min={8} max={18} marks={[8, 10, 12, 14, 16, 18]} format={(v) => `${v} h`} />
        </div>
      </section>
    </Kit>
  )
}
