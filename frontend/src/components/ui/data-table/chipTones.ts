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
export const CHIP_TONES: Record<ChipTone, string> = {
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
