// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { useSyncExternalStore } from 'react'

const query = '(prefers-reduced-motion: reduce)'
const watch = (tell: () => void) => { const m = matchMedia(query); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell) }

/** True when the person has asked for less motion. Says no on the server, then corrects itself, so a page prepared there still matches. */
export const useStill = () => useSyncExternalStore(watch, () => matchMedia(query).matches, () => false)
