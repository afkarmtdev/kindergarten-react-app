import type { ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'

interface FormFieldProps {
  label: string
  htmlFor?: string
  required?: boolean
  help?: string
  error?: string
  /** Span both columns of the section grid */
  wide?: boolean
  children: ReactNode
}

export function FormField({
  label,
  htmlFor,
  required = false,
  help,
  error,
  wide = false,
  children,
}: FormFieldProps) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-extrabold text-gray-600 dark:text-gray-300 mb-1.5"
      >
        {label}
        {required && <span className="text-kinder-orange"> *</span>}
      </label>
      {children}
      {error ? (
        <p
          role="alert"
          className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400"
        >
          <CircleAlert size={14} className="shrink-0" />
          {error}
        </p>
      ) : help ? (
        <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{help}</p>
      ) : null}
    </div>
  )
}
