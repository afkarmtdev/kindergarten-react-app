import { CalendarCheck } from 'lucide-react'
import { useT } from '@/hooks/useT'

interface Props {
  show: boolean
  fromYear: string
  toYear: string
  /** e.g. "24 move, 9 graduate, 1 leave" */
  summary: string
  pending: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Last check before the year changes: the rollover moves every student at once. */
export function RolloverConfirmDialog({
  show,
  fromYear,
  toYear,
  summary,
  pending,
  onConfirm,
  onCancel,
}: Props) {
  const t = useT()
  if (!show) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rollover-confirm-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="bg-white dark:bg-gray-900 rounded-3xl shadow-xl w-full max-w-sm border-2 border-gray-200 dark:border-gray-800 p-6">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 bg-wash-peach text-ink-peach rounded-2xl flex items-center justify-center shrink-0">
            <CalendarCheck size={18} />
          </div>
          <h3
            id="rollover-confirm-title"
            className="font-fun font-bold text-lg text-gray-900 dark:text-gray-100"
          >
            {t('rolloverConfirmTitle', { year: toYear })}
          </h3>
        </div>
        <p className="text-sm font-extrabold text-gray-900 dark:text-gray-100 mb-2">{summary}</p>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-5">
          {t('rolloverConfirmBody', { from: fromYear, to: toYear })}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="flex-1 h-10 rounded-full border-2 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-200 text-sm font-extrabold hover:border-gray-300 dark:hover:border-gray-700 transition-colors disabled:opacity-60"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="flex-1 h-10 rounded-full bg-kinder-orange text-white text-sm font-extrabold hover:brightness-105 transition disabled:opacity-60"
          >
            {pending ? t('saving2') : t('rolloverTitle', { year: toYear })}
          </button>
        </div>
      </div>
    </div>
  )
}
