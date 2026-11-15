import { hashIndex } from '@/lib/utils'

// Brights are allowed as small markers; each class keeps the same colour everywhere
const DOTS = [
  'bg-kinder-blue',
  'bg-kinder-pink',
  'bg-kinder-yellow',
  'bg-kinder-purple',
  'bg-kinder-green',
  'bg-kinder-orange',
]

/** Class name with a small colour marker */
export function ClassLabel({ name }: { name?: string | null }) {
  if (!name) return <span className="text-gray-400 dark:text-gray-500">-</span>
  return (
    <span className="inline-flex items-center gap-2 font-bold text-gray-700 dark:text-gray-200">
      <span className={`w-2 h-2 rounded-[3px] shrink-0 ${DOTS[hashIndex(name, DOTS.length)]}`} />
      {name}
    </span>
  )
}
