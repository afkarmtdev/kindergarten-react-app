import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  CircleAlert,
  Inbox,
  KeyRound,
  UserPlus,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { formatShortDate } from '@/lib/utils'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { eyebrow } from '@/components/ui/styles'
import { formatRM } from '@/pages/fees/constants'
import type { TranslationKey } from '@/lib/translations'
import type { EnrolResult } from '@/types'

const PROBLEM_LABEL: Record<EnrolResult['problems'][number], TranslationKey> = {
  parent: 'enrolProblemParent',
  fees: 'enrolProblemFees',
  inquiry: 'enrolProblemInquiry',
}

interface EnrolDoneProps {
  result: EnrolResult
  /** "Rose (2027)" */
  classLabel: string
  parentName: string
  fromInquiry: boolean
  canTakePayment: boolean
  canOpenParent: boolean
  onTakePayment: () => void
  onAnother: () => void
}

interface NextAction {
  icon: LucideIcon
  label: string
  wash: string
  to?: string
  onClick?: () => void
}

/** What Enrol a child saved, what did not save, and where to go next */
export function EnrolDone({
  result,
  classLabel,
  parentName,
  fromInquiry,
  canTakePayment,
  canOpenParent,
  onTakePayment,
  onAnother,
}: EnrolDoneProps) {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)
  const total = result.fees.reduce((sum, f) => sum + Number(f.amount_owed), 0)

  const actions: NextAction[] = [
    {
      icon: UserRound,
      label: t('enrolOpenProfile'),
      wash: 'bg-wash-sky text-ink-sky',
      to: `/admin/students/${result.student.id}`,
    },
  ]
  if (result.fees.length > 0 && canTakePayment)
    actions.push({
      icon: Wallet,
      label: t('enrolTakePayment'),
      wash: 'bg-wash-mint text-ink-mint',
      onClick: onTakePayment,
    })
  if (result.parent_id && canOpenParent)
    actions.push({
      icon: KeyRound,
      label: t('enrolPortalAccess'),
      wash: 'bg-wash-lavender text-ink-lavender',
      to: `/admin/parents/${result.parent_id}/edit`,
    })
  if (fromInquiry)
    actions.push({
      icon: Inbox,
      label: t('backToInquiries'),
      wash: 'bg-wash-butter text-ink-butter',
      to: '/admin/inquiries',
    })
  actions.push({
    icon: UserPlus,
    label: t('enrolAnother'),
    wash: 'bg-wash-peach text-ink-peach',
    onClick: onAnother,
  })

  const tile = (a: NextAction, body: ReactNode) =>
    a.to ? (
      <Link key={a.label} to={a.to} className={tileClass}>
        {body}
      </Link>
    ) : (
      <button key={a.label} type="button" onClick={a.onClick} className={tileClass}>
        {body}
      </button>
    )

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-5">
      <div className="bg-white dark:bg-gray-900 rounded-3xl border-2 border-gray-200 dark:border-gray-800 overflow-hidden">
        <div className="bg-wash-mint px-5 md:px-6 py-5 flex items-center gap-4">
          <span className="w-12 h-12 shrink-0 rounded-2xl bg-kinder-green text-white inline-flex items-center justify-center">
            <Check size={24} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <h1 className="font-fun font-bold text-2xl md:text-3xl text-ink-mint leading-tight">
              {t('enrolDoneTitle', { name: result.student.full_name })}
            </h1>
            <p className="text-sm font-bold text-gray-700 dark:text-gray-200 mt-0.5">
              {result.problems.includes('parent')
                ? t('enrolDoneIn', { class: classLabel })
                : t('enrolDoneInWith', { class: classLabel, parent: parentName })}
            </p>
          </div>
        </div>

        {result.problems.length > 0 && (
          <div className="mx-5 md:mx-6 mt-5 rounded-2xl bg-wash-butter text-ink-butter p-4 text-sm">
            <p className="flex items-center gap-2 font-extrabold">
              <CircleAlert size={16} className="shrink-0" />
              {t('enrolDoneProblems')}
            </p>
            <ul className="mt-2 space-y-1 pl-6 list-disc font-bold">
              {result.problems.map((p) => (
                <li key={p}>{t(PROBLEM_LABEL[p])}</li>
              ))}
            </ul>
          </div>
        )}

        {result.fees.length > 0 && (
          <div className="px-5 md:px-6 pt-5">
            <p className={`${eyebrow} pb-2`}>{t('enrolFeesRaised')}</p>
            <ul className="text-sm divide-y divide-gray-100 dark:divide-gray-800">
              {result.fees.map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-bold text-gray-900 dark:text-gray-100 truncate">
                      {f.description}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {t('enrolDueOn', { date: formatShortDate(f.due_date, lang) })}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100">
                    {formatRM(f.amount_owed)}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-3 pt-2.5">
                <span className="font-bold text-gray-600 dark:text-gray-300">
                  {t('enrolTotal')}
                </span>
                <span className="font-fun font-bold text-lg tabular-nums text-gray-900 dark:text-white">
                  {formatRM(total)}
                </span>
              </li>
            </ul>
          </div>
        )}

        <div className="p-5 md:p-6">
          <p className={`${eyebrow} pb-3`}>{t('enrolWhatNext')}</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {actions.map((a) =>
              tile(
                a,
                <>
                  <span
                    className={`w-10 h-10 shrink-0 rounded-2xl inline-flex items-center justify-center ${a.wash}`}
                  >
                    <a.icon size={18} />
                  </span>
                  <span className="flex-1 text-sm font-extrabold text-gray-800 dark:text-gray-100">
                    {a.label}
                  </span>
                  <ArrowRight size={16} className="text-gray-400 dark:text-gray-500" />
                </>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const tileClass =
  'flex items-center gap-3 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-3 text-left hover:border-gray-300 dark:hover:border-gray-700 transition-colors'
