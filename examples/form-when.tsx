'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { FormWhen } from '../components/form-when'

/* Sample content. The people and companies are made up. */
const now = new Date(2026, 11, 26, 7, 40)

export const Demo = () => (
  <FormWhen
    context="Message to Leo Park · Spring planting notes"
    label="When should it send?"
    initial="next Tuesday at 3"
    now={now}
    verb="Schedule send"
  />
)
