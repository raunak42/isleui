'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { FormatEditor } from '../components/input-format'

/* Sample content. The people and companies are made up. */
const html = `<p>The east wall is damp below the window, probably from the blocked gutter outside. And the kitchen ceiling sags slightly near the back door, so <mark data-c="aqua">Leo should look at the joists before we price anything</mark>.</p>
<p>The rest went well. We walked the ground floor with Marta at nine. The light in the hallway is better than the photos suggest, and the original floorboards can stay. Under the stairs there is room for a small <b>utility cupboard</b> if we move the meter.</p>
<p>Next visit is Thursday. Bring the moisture meter and the long ladder.</p>`

export const Demo = () => <FormatEditor meta="Thursday 9:40 · Priya Shah" title="Walk-through notes, 18 Harbor Row" html={html} preview="The east wall is damp" />
