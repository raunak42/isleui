'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { type Device, type Passkey, SettingsSecurity } from '../components/settings-security'
import { Button } from '../components/ui/button'
import { Kit } from '../components/ui/kit'
import { dice } from '../components/lib/dice'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const devices: Device[] = [
  { id: 'd1', kind: 'laptop', name: 'Ines’s laptop', app: 'Web browser', place: 'Lisbon, Portugal', seen: 'Active now', current: true },
  { id: 'd2', kind: 'phone', name: 'Ines’s phone', app: 'Halfmoon app', place: 'Lisbon, Portugal', seen: '2 hours ago', ip: '85.243.17.x' },
  { id: 'd3', kind: 'tablet', name: 'Front desk tablet', app: 'Web browser', place: 'Porto, Portugal', seen: 'Yesterday', ip: '89.180.62.x' },
  { id: 'd4', kind: 'desktop', name: 'Desktop', app: 'Web browser', place: 'Kraków, Poland', seen: '3 days ago', ip: '31.0.114.x', unfamiliar: true },
]

const passkeys: Passkey[] = [{ id: 'k1', name: 'Ines’s laptop', detail: 'Fingerprint · Added Oct 3 · Used today' }]

const codes = ['7KQ4-M2XD', 'P9VN-38TB', 'H3WF-6RCA', 'Z5LE-Q7JM', 'B8TY-4NUK', 'C2XR-9DPW', 'F6GA-1VHS', 'R4MJ-8ZEQ', 'W7NB-5KTC', 'Y3PD-2LXF']

// link. */
function FakeQr() {
  const n = 25, roll = dice(4417), on: boolean[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => roll() > 0.52))
  const finder = (x: number, y: number) => { for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; const ring = Math.max(Math.abs(i - 3), Math.abs(j - 3)); on[Y][X] = ring !== 2 && ring !== 4 } }
  finder(0, 0); finder(n - 7, 0); finder(0, n - 7)
  for (let i = 8; i < n - 8; i++) { on[6][i] = i % 2 === 0; on[i][6] = i % 2 === 0 }
  const d = on.flatMap((row, y) => row.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return <svg viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label="QR code to scan"><path d={d} fill="oklch(0.2 0 0)" /></svg>
}

export const Demo = () => {
  const [round, setRound] = useState(0)
  return (
    <Kit>
      <div className="flex w-full flex-col items-center gap-3">
        <SettingsSecurity
          key={round}
          passkeys={passkeys}
          devices={devices}
          setup={{ qr: <FakeQr />, secret: 'JBSW Y3DP EHPK 3PXP K4QA', codes }}
          verify={async (code) => { await wait(700); return code === '284913' ? undefined : 'That’s not the code. Check the app and try again' }}
          addPasskey={async () => { await wait(1400); return { id: `k${Date.now()}`, name: 'Ines’s phone', detail: 'Screen lock · Added just now' } }}
          signOut={async () => { await wait(500) }}
        />
        <p className="text-[12.5px] text-ink-3">In this demo the authenticator shows <span className="nums font-medium text-ink-2">284 913</span>.</p>
        <Button data-reset size="sm" variant="ghost" onClick={() => setRound((r) => r + 1)}>Reset demo</Button>
      </div>
    </Kit>
  )
}
