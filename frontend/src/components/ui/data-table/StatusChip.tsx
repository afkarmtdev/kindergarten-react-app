import type { ReactNode } from 'react'

export type ChipTone =
  | 'mint'
  | 'lavender'
  | 'sky'
  | 'butter'
  | 'blush'
  | 'peach'
  | 'ocean'
  | 'gray'
  | 'red'

// Washes are CSS-var driven (pastel in light, night tint in dark), so they need no dark: variant
const TONES: Record<ChipTone, string> = {
  mint: 'bg-wash-mint text-ink-mint',
  lavender: 'bg-wash-lavender text-ink-lavender',
  sky: 'bg-wash-sky text-ink-sky',
  butter: 'bg-wash-butter text-ink-butter',
  blush: 'bg-wash-blush text-ink-blush',
  peach: 'bg-wash-peach text-ink-peach',
  ocean: 'bg-wash-ocean text-ink-ocean',
  gray: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400',
  red: 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400',
}

interface StatusChipProps {
  tone: ChipTone
  children: ReactNode
}

export function StatusChip({ tone, children }: StatusChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap ${TONES[tone]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}
