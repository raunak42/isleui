'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type DocSection, DocsToc } from '../components/docs-toc'

/* Sample content. The people and companies are made up. */
const sections: DocSection[] = [
  {
    id: 'overview',
    title: 'How a size is made',
    blocks: [
      'When you upload a photo, Sundew keeps the original and nothing else. Every other size is made the first time someone asks for it, then kept close to the people who asked.',
      'That means an upload is quick, you never pay to store sizes nobody looks at, and you can change your layout next year without uploading anything again.',
    ],
  },
  {
    id: 'request',
    title: 'Asking for a size',
    blocks: [
      'Ask for a width and Sundew works out the height from the photo’s own shape. Ask for both and it fills the box, cropping from the middle unless you say where the subject is.',
      { lang: 'ts', code: `photo.url({ width: 1200 })
photo.url({ width: 600, height: 600, focus: 'face' })` },
      'Widths are rounded up to the nearest 40 pixels, so a page that asks for 1183 and another that asks for 1200 share one copy instead of making two.',
      'The focus can be a face, the busiest part of the photo, or a point you choose, given as two numbers from 0 to 1. A point is best for product shots, where you know where the thing is and a guess would be wrong one time in twenty.',
      { lang: 'ts', code: `photo.url({ width: 400, height: 500, focus: [0.62, 0.4] })` },
      'If the box is larger than the original, Sundew stops at the original size rather than stretching it. Ask for `upscale: true` if you really want the bigger, softer copy.',
    ],
  },
  {
    id: 'formats',
    title: 'Formats',
    blocks: [
      'Leave the format out and each browser gets the smallest one it can show: AVIF where it’s supported, WebP where it isn’t, and JPEG for everything older.',
      'You don’t need to do anything for this to work. The link stays the same; what changes is the answer, based on what the browser says it accepts, and shared caches are told to keep one copy per format.',
      'If you need a fixed format, for an email or a print shop, name it. PNG is only worth asking for when the photo has transparency, because it’s usually four to six times larger.',
      { lang: 'ts', code: `photo.url({ width: 800, format: 'jpeg', quality: 82 })` },
    ],
  },
  {
    id: 'caching',
    title: 'Caching',
    blocks: [
      'A size is made once and then served from the nearest of our 38 cities. The first person to ask waits about 200 milliseconds longer; everyone after them gets it straight from memory.',
      'Links never change for the life of the photo, so browsers are told to keep them for a year. If you replace a photo, it gets a new link, and the old sizes are cleared within a minute.',
      'You can make the common sizes ahead of a launch by listing them in your settings. Sundew will make them as each photo arrives, so even the first visitor gets a warm copy.',
      'If your own server sits in front of Sundew, keep the `cache-control` header we send and don’t add cookies to image requests. A single cookie makes most shared caches treat every visitor as new, and you lose the year-long copy without noticing.',
      { lang: 'sh', code: `curl -I https://img.sundew.dev/p_8f3k2/w1200.avif
# cache-control: public, max-age=31536000, immutable
# sundew-cache: hit, Lisbon` },
      'The `sundew-cache` header tells you whether a size came from memory and from which city. A `miss` on the first request and a `hit` on the second is exactly what should happen.',
    ],
  },
  {
    id: 'limits',
    title: 'Limits',
    blocks: [
      'Originals can be up to 40 MB and 12,000 pixels on the long side. Sizes can be up to 4,000 pixels, and you can ask for 300 new sizes a minute before we start asking you to slow down.',
      'Sizes you’ve already made don’t count towards that, because they’re served from the cache and cost us almost nothing.',
    ],
  },
  {
    id: 'trouble',
    title: 'When something looks wrong',
    blocks: [
      'Most problems come from asking for the wrong size, not from the resizing itself, so start with the request you’re making before you look anywhere else.',
      'If a size looks soft, check that you’re asking for the width it’s shown at on a high density screen, usually twice the width in your layout. The `srcset` helper does this for you.',
      'If a photo comes out sideways, it was saved with a rotation note the camera forgot to apply. Sundew reads that note on upload; turning it off in settings is almost never what you want.',
      'Still stuck? Every response carries a `sundew-id` header. Send it to us and we can see exactly how that size was made.',
    ],
  },
]

export const Demo = () => <DocsToc doc="sundew-resizing" eyebrow="Sundew docs · Concepts" title="How resizing works" sections={sections} height={620} />
