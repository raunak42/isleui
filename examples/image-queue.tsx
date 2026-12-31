'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { ImageQueue } from '../components/image-queue'

/* Sample content. The people and companies are made up. */
export const Demo = () => (
  <ImageQueue
    balance={64}
    draft="Koi under falling petals, watercolor"
    jobs={[
      { prompt: 'A sea of clouds at sunrise, distant peaks', count: 4, seed: 11, state: 'done' },
      { prompt: 'Koi in a misty pond at dawn, cherry petals on the water', count: 4, seed: 48213, state: 'running', at: 12 },
      { prompt: 'Jellyfish drifting through deep blue light', count: 2, size: 'large', seed: 3071, failAt: 17 },
      { prompt: 'Clouds over quiet peaks at dusk, film', count: 1, size: 'large', seed: 902 },
    ]}
  />
)
