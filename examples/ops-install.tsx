'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { OpsInstall, type Step } from '../components/ops-install'

/* Sample content. The people and companies are made up. */
const steps: Step[] = [
  { title: 'Add the package', add: '@tidepool/forms' },
  { title: 'Make a config file', run: 'tidepool init', note: 'Writes tidepool.config.ts next to your package.json and changes nothing else.' },
]

export const Demo = () => (
  <OpsInstall name="Tidepool Forms" about="Forms that save as you type, so nobody loses a half-written answer." version="v3.2.0" steps={steps} />
)
