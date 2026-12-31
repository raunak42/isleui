'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { SectionStart } from '../components/section-start'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <SectionStart
    eyebrow="Try Ferry free"
    title="Start your 14 days on a day that suits you."
    line="Signing up in a holiday week? Pick the day you’ll actually use it. We email you three days before the end, and nothing is charged unless you choose a plan."
    today="2026-12-26"
    note="No card needed."
    onStart={() => {}}
  />
)
