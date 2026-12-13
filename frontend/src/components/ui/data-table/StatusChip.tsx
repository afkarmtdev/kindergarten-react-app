import type { ReactNode } from 'react'
import { CHIP_TONES, type ChipTone } from './chipTones'

export type { ChipTone }

interface StatusChipProps {
  tone: ChipTone
  children: ReactNode
}

export function StatusChip({ tone, children }: StatusChipProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-extrabold whitespace-nowrap ${CHIP_TONES[tone]}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {children}
    </span>
  )
}
