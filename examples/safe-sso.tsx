'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type Company, SafeSso } from '../components/safe-sso'

/* Sample content. The people and companies are made up. */
const companies: Company[] = [
  { name: 'Larkspur Studio', domain: 'larkspur.studio', host: 'id.larkspur.studio', verified: '12 Mar 2026', color: '#5b84c4' },
  { name: 'Halden & Rowe', domain: 'haldenrowe.com', host: 'sso.haldenrowe.com', verified: '3 Aug 2025', color: '#b5734f' },
  { name: 'Pellucid Labs', domain: 'pellucid.io', host: 'login.pellucid.io', verified: '28 Jan 2026', color: '#3f8f86' },
]

const Leaf = () => (
  <span className="grid size-6 place-items-center rounded-lg bg-ink text-surface">
    <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden><path d="M13 3c-5 0-9 2.5-9 7 0 1.2.4 2.2 1 3 .6-2.6 2.4-4.6 5-5.6-2 1.4-3.4 3.2-4 5.6.6.3 1.3.5 2 .5 4 0 5-4.5 5-10.5Z" /></svg>
  </span>
)

export const Demo = () => (
  <SafeSso
    service="Fernway"
    logo={<Leaf />}
    companies={companies}
    defaultEmail="ines.calder@larkspur.studio"
    onCompany={() => new Promise(() => {})}
    onOther={() => {}}
  />
)
