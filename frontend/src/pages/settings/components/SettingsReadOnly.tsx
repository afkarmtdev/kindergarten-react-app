import type { ReactNode } from 'react'
import { Eye } from 'lucide-react'
import { useT } from '@/hooks/useT'

/**
 * Wraps a Settings panel for a role that can view settings but not edit them: a "View only"
 * pill, and a disabled fieldset so every input, toggle and upload tile inside is inert.
 */
export function SettingsReadOnly({
  readOnly,
  children,
}: {
  readOnly: boolean
  children: ReactNode
}) {
  const t = useT()
  if (!readOnly) return <>{children}</>

  return (
    <div>
      <div className="flex justify-end mb-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-wash-sky text-ink-sky px-3 py-1 text-xs font-extrabold">
          <Eye size={12} />
          {t('viewOnly')}
        </span>
      </div>
      <fieldset disabled className="min-w-0 border-0 p-0 m-0">
        {children}
      </fieldset>
    </div>
  )
}
