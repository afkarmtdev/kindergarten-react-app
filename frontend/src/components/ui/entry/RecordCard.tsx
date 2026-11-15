import type { ReactNode } from 'react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { eyebrow } from '@/components/ui/styles'

interface RecordCardProps {
  /** Absent for a record that has not been saved yet */
  createdAt?: string | null
  modifiedAt?: string | null
  /** Extra label/value rows, e.g. Status */
  rows?: { label: string; value: ReactNode }[]
}

/** Side-panel card with the record's audit dates */
export function RecordCard({ createdAt, modifiedAt, rows = [] }: RecordCardProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  const all = createdAt
    ? [
        ...rows,
        { label: t('entryCreated'), value: fmt(createdAt) },
        ...(modifiedAt ? [{ label: t('entryModified'), value: fmt(modifiedAt) }] : []),
      ]
    : []

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-5">
      <p className={`${eyebrow} pb-3`}>{t('entryRecord')}</p>
      {createdAt ? (
        <dl className="space-y-3 text-sm">
          {all.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-3">
              <dt className="text-gray-500 dark:text-gray-400">{r.label}</dt>
              <dd className="font-bold text-gray-800 dark:text-gray-100 text-right">{r.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
          {t('entryNotSaved')}
        </p>
      )}
    </div>
  )
}
