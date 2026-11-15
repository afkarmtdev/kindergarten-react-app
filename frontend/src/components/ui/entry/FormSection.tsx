import type { ReactNode } from 'react'

interface FormSectionProps {
  /** Anchor for the "On this page" list */
  id: string
  title: string
  description?: string
  children: ReactNode
}

/** One card of an entry form: title and help on the left, a two-column field grid on the right */
export function FormSection({ id, title, description, children }: FormSectionProps) {
  return (
    <section
      id={id}
      className="scroll-mt-28 bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800"
    >
      <div className="grid md:grid-cols-[220px_minmax(0,1fr)] gap-5 md:gap-8 p-5 md:p-6">
        <div>
          <h2 className="font-fun font-bold text-lg text-gray-900 dark:text-white leading-snug">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        <div className="grid sm:grid-cols-2 gap-x-4 gap-y-5 content-start">{children}</div>
      </div>
    </section>
  )
}
