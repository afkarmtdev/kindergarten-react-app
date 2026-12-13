import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

interface PageHeaderProps {
  /** Sidebar group the page sits in, shown as a breadcrumb, e.g. People */
  group?: string
  title: string
  subtitle?: string
  /** Buttons on the right; stack full width on phones */
  actions?: ReactNode
}

/** Title row for an admin list page */
export function PageHeader({ group, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {group && (
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-bold text-gray-400 dark:text-gray-500 mb-1.5"
          >
            {group}
            <ChevronRight size={12} />
            <span className="text-gray-600 dark:text-gray-300">{title}</span>
          </nav>
        )}
        <h1 className="font-fun font-bold text-2xl md:text-3xl text-gray-900 dark:text-white">
          {title}
        </h1>
        {subtitle && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 w-full md:w-auto">{actions}</div>}
    </div>
  )
}
