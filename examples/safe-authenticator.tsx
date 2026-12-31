'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { SafeAuthenticator } from '../components/safe-authenticator'

/* Sample content. The people and companies are made up. */
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export const Demo = () => (
  <SafeAuthenticator
    service="Fernway"
    account="maya.okafor@hey.mail"
    secret="JBSW Y3DP EHPK 3PXP K4ZT QM2L"
    verify={async (code) => { await wait(700); return code === '000000' ? 'That one didn’t match. Try the newest code' : undefined }}
    next={{ label: 'Save recovery codes', onClick: () => {} }}
  />
)
