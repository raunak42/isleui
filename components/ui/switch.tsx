// Isle UI. MIT license: https://isleui.vercel.app/mit.txt

import { cn } from '../lib/cn'

export function Switch({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        'group/switch hit h-[18px] w-[30px] shrink-0 rounded-full p-0.5 transition-colors duration-150',
        on ? 'bg-ink' : 'bg-line-2 hover:bg-ink-3/45',
      )}
    >
      <span
        className={cn(
          'block h-3.5 w-3.5 rounded-full bg-surface shadow-[0_1px_2px_oklch(0_0_0/0.25)] transition-[translate,width] duration-200 ease-out group-active/switch:w-4',
          on && 'translate-x-3 group-active/switch:translate-x-2.5',
        )}
      />
    </button>
  )
}
