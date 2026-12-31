'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { SafeRecovery } from '../components/safe-recovery'

/* Sample content. The people and companies are made up. */
const codes = ['4f7k-29qd', 'm8rp-c3xa', 'tz62-hw9e', 'b5nq-7jvu', 'y3ks-dp84', 'e9wa-5mtc', 'h2vx-q6rn', 'u7cd-8bze', 'p4jt-n2fs', 'k6em-r9wy']

export const Demo = () => <SafeRecovery service="Fernway" account="maya.okafor@hey.mail" codes={codes} date="26 Dec 2026" />
