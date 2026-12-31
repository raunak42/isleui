// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { cn } from '../lib/cn'

const tints = [
  'bg-[oklch(0.9_0.045_160)] text-[oklch(0.34_0.07_160)]',
  'bg-[oklch(0.9_0.045_235)] text-[oklch(0.35_0.08_240)]',
  'bg-[oklch(0.91_0.05_70)] text-[oklch(0.38_0.08_60)]',
  'bg-[oklch(0.9_0.045_350)] text-[oklch(0.38_0.09_355)]',
  'bg-[oklch(0.9_0.03_200)] text-[oklch(0.35_0.05_210)]',
]

export function Avatar({ name, size = 28, inactive, className }: { name: string; size?: number; /** Not this person’s turn yet. */ inactive?: boolean; className?: string }) {
  const seed = [...name].reduce((n, c) => (n * 33 + c.charCodeAt(0)) % 9973, 3)
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('')
  return (
    <span
      aria-hidden
      data-inactive={inactive || undefined}
      className={cn('inline-grid shrink-0 place-items-center rounded-full font-semibold select-none', tints[seed % tints.length], inactive && 'opacity-50 grayscale', className)}
      style={{ width: size, height: size, fontSize: size * 0.38, lineHeight: 1 }}
    >
      {initials}
    </span>
  )
}
