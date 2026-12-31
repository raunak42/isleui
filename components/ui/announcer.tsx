// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useCallback, useState } from 'react'

/** A polite live region. Repeated messages are still read, because the text always changes. */
export function useAnnouncer() {
  const [message, setMessage] = useState('')
  const say = useCallback((text: string) => setMessage((prev) => (prev === text ? `${text}\u00a0` : text)), [])
  const region = (
    <span role="status" aria-live="polite" className="sr-only">
      {message}
    </span>
  )
  return [say, region] as const
}
