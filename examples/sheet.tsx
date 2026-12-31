'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { Mail, Navigation, Phone } from 'lucide-react'
import { motion, useTransform } from 'motion/react'
import { useState } from 'react'
import { Sheet } from '../components/sheet'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'

/* Sample content. The people and companies are made up. */
export function SheetDemo() {
  const [stop, setStop] = useState(0)
  return (
    <Kit>
      <div className="w-full max-w-[380px] rounded-[36px] bg-[oklch(0.235_0.018_245)] p-2 shadow-3">
        <Sheet
          className="h-[620px] rounded-[28px] bg-sunken"
          label="Cafe Marlow"
          stops={[92, 0.52, 0.93]}
          stop={stop}
          onStop={setStop}
          behind={<StreetMap />}
          header={
            <div className="flex items-center gap-3 px-5 pb-4">
              <div className="min-w-0 flex-1"><h3 className="text-[17px] font-semibold tracking-[-0.01em]">Cafe Marlow</h3><p className="text-ink-2">Quiet, 4 minutes away</p></div>
              <Button variant="solid" className="h-9 rounded-full px-4" onPointerDown={(e) => e.stopPropagation()}>Go</Button>
            </div>
          }
        >
          {(open) => <SheetBody open={open} />}
        </Sheet>
      </div>
    </Kit>
  )
}

function SheetBody({ open }: { open: import('motion/react').MotionValue<number> }) {
  const shown = useTransform(open, [0.05, 0.35], [0, 1])
  return (
    <motion.div style={{ opacity: shown }} className="px-5 pb-8">
      <div className="grid grid-cols-3 gap-2">{[[Phone, 'Call'], [Mail, 'Message'], [Navigation, 'Route']].map(([Icon, t]) => { const I = Icon as typeof Phone; return <Button key={t as string} className="h-14 flex-col gap-1 rounded-xl"><I className="size-4" />{t as string}</Button> })}</div>
      <dl className="mt-5 divide-y divide-line">{[['Open', 'Until 6:00 PM'], ['Where', '22 Linden Row, side door'], ['Wi-Fi', '184 Mbps'], ['Sockets', 'Every table but two'], ['Coffee', '$3.80'], ['Seats free', '9 of 24'], ['Dog', 'Friendly, called Biscuit']].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-2">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
      <h4 className="mt-5 font-semibold">What people say</h4>
      <p className="mt-1 text-pretty text-ink-2">“I shipped my first app from the table by the window. Nobody minds if you stay all day, and the flat white is worth the walk.”</p>
      <h4 className="mt-5 font-semibold">Good to know</h4>
      <ul className="mt-1 text-ink-2"><li>Busy from noon to 1:30</li><li>Calls are fine out back</li><li>The upstairs is quieter</li></ul>
    </motion.div>
  )
}

function StreetMap() {
  return (
    <svg aria-hidden viewBox="0 0 364 620" preserveAspectRatio="xMidYMin slice" className="size-full bg-sunken">
      <path d="M-20 420C80 380 150 470 250 430S400 380 400 380V700H-20Z" fill="var(--info-soft)" />
      <g fill="var(--line)">{[[20, 40, 88, 60], [128, 30, 70, 84], [218, 52, 120, 52], [20, 132, 64, 90], [104, 146, 110, 66], [236, 136, 102, 80], [26, 256, 104, 64], [150, 246, 76, 82], [246, 250, 92, 62]].map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={h} rx={7} />)}</g>
      <path d="M96 -10V124H224V232H140V340L236 344" fill="none" stroke="var(--surface)" strokeWidth={13} strokeLinejoin="round" />
      <path d="M96 60V124H224V232" fill="none" stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={96} cy={60} r={8} fill="var(--ink)" stroke="var(--surface)" strokeWidth={3} />
      <circle cx={224} cy={232} r={18} fill="var(--live)" opacity={0.35} /><circle cx={224} cy={232} r={9} fill="var(--live)" stroke="var(--live-line)" strokeWidth={2} />
    </svg>
  )
}
