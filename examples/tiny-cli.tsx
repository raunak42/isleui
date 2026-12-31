'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { TinyCli } from '../components/tiny-cli'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <TinyCli
    folder="~/fernhill"
    command="kelp deploy --prod"
    tool="kelp"
    version="3.2"
    project="fernhill-journal"
    target="production"
    steps={[
      { doing: 'Checking environment', done: 'Checked 3 environment variables', seconds: 0.2 },
      { doing: 'Installing packages', done: 'Installed 412 packages from cache', seconds: 1.8 },
    ]}
    pages={122}
    buildSeconds={2.7}
    upload={{ mb: 3.1, files: 38, seconds: 1.1 }}
    routes={[
      { path: '/', kb: 14.2 },
      { path: '/journal', kb: 18.6 },
      { path: '/journal/[slug]', kb: 22.8 },
      { path: '/about', kb: 9.1 },
      { path: '/api/subscribe', kb: 1.2, fn: true },
    ]}
    url="https://fernhill-journal.kelp.page"
    after="Last version kept · kelp rollback to undo"
  />
)
