'use client'

// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { type CodeStep, DocsCode, type Sample } from '../components/docs-code'

/* Sample content. The people and companies are made up. */
const steps: CodeStep[] = [
  { title: 'Make a client', body: 'Keep the key on your server. Anyone who has it can upload to your account.' },
  { title: 'Read the file', body: 'Any JPEG, PNG, HEIC or WebP up to 40 MB.' },
  { title: 'Upload it with alt text', body: 'Alt text is required, because it’s what a screen reader says instead of the photo.' },
  { title: 'Use the link', body: 'Sizes are made the first time someone asks, so the link works straight away.' },
]

const samples: Sample[] = [
  {
    lang: 'ts',
    label: 'TypeScript',
    lines: [[1, 4], [6, 6], [8, 12], [14, 15]],
    code: `import { Sundew } from '@sundew/photos'
import { readFile } from 'node:fs/promises'

const sundew = new Sundew({ key: process.env.SUNDEW_KEY })

const file = await readFile('./harbor-at-dawn.jpg')

const photo = await sundew.photos.upload({
  file,
  alt: 'Fishing boats in a harbor at dawn',
  album: 'coast-2026',
})

console.log(photo.url({ width: 1200 }))
// https://img.sundew.dev/p_8f3k2/w1200.jpg`,
  },
  {
    lang: 'py',
    label: 'Python',
    lines: [[1, 4], [6, 6], [7, 11], [13, 14]],
    code: `from sundew import Sundew
import os

sundew = Sundew(key=os.environ["SUNDEW_KEY"])

with open("harbor-at-dawn.jpg", "rb") as file:
    photo = sundew.photos.upload(
        file=file,
        alt="Fishing boats in a harbor at dawn",
        album="coast-2026",
    )

print(photo.url(width=1200))
# https://img.sundew.dev/p_8f3k2/w1200.jpg`,
  },
  {
    lang: 'go',
    label: 'Go',
    lines: [[1, 1], [3, 7], [9, 13], [15, 15]],
    code: `client := sundew.New(os.Getenv("SUNDEW_KEY"))

file, err := os.Open("harbor-at-dawn.jpg")
if err != nil {
    return err
}
defer file.Close()

photo, err := client.Photos.Upload(ctx, sundew.Upload{
    File:  file,
    Alt:   "Fishing boats in a harbor at dawn",
    Album: "coast-2026",
})

fmt.Println(photo.URL(sundew.Width(1200)))`,
  },
  {
    lang: 'sh',
    label: 'curl',
    lines: [[1, 2], [3, 3], [4, 5], [7, 10]],
    code: `curl https://api.sundew.dev/v1/photos \\
  -H "Authorization: Bearer $SUNDEW_KEY" \\
  -F file=@harbor-at-dawn.jpg \\
  -F alt="Fishing boats in a harbor at dawn" \\
  -F album=coast-2026

# {
#   "id": "p_8f3k2",
#   "url": "https://img.sundew.dev/p_8f3k2/{size}.jpg"
# }`,
  },
]

export const Demo = () => (
  <DocsCode eyebrow="Guide · 3 minutes" title="Upload a photo" about="Send a photo with a line describing it and get back a link you can use at any size." steps={steps} samples={samples} />
)
