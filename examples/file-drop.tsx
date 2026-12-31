'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useState } from 'react'
import { FileDrop } from '../components/file-drop'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const picture = (() => {
  const make = (a: string, b: string, name: string) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${a}"/><rect x="22" y="14" width="36" height="52" rx="5" fill="${b}"/><circle cx="40" cy="32" r="8" fill="${a}"/><path d="M30 52h20M30 58h12" stroke="${a}" stroke-width="3" stroke-linecap="round"/></svg>`
    return new File([svg, ' '.repeat(240_000)], name, { type: 'image/svg+xml' })
  }
  return { home: () => make('#c9d6dc', '#f5f8f9', 'Home screen.svg'), label: () => make('#3a4a52', '#dfe7ea', 'Onboarding, third try, the one where the button is finally in the right place.svg') }
})()

export function FilesDemo() {
  const [failed] = useState(() => new Set<string>())
  return (
    <FileDrop
      label="Screenshots"
      accept={['image/*', 'application/pdf']}
      maxBytes={10_000_000}
      sample={() => [picture.home(), picture.label(), new File([new Uint8Array(1_840_000)], 'Press kit.pdf', { type: 'application/pdf' }), new File([new Uint8Array(400)], 'Notes.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })]}
      upload={async (file, tell, signal) => {
        const flaky = file.name.endsWith('.pdf') && !failed.has(file.name)
        for (let p = 0; p < 1; p += 0.05 + Math.random() * 0.09) {
          if (signal.aborted) return
          tell(Math.min(p, 1))
          await wait(110)
          if (flaky && p > 0.55) { failed.add(file.name); throw new Error('The connection dropped') }
        }
        tell(1)
        await wait(200)
      }}
    />
  )
}
