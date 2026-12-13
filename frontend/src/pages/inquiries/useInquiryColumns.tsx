import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSettingsStore } from '@/store/settingsStore'
import { formatShortDate } from '@/lib/utils'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { StatusSelect } from '@/components/ui/data-table/StatusSelect'
import type { Column } from '@/components/ui/data-table/types'
import type { Inquiry, InquiryStatus } from '@/types'
import { INQUIRY_STATUS, INQUIRY_STATUSES, whatsappLink } from './inquiryStatus'

interface Options {
  canEdit: boolean
  /** Omitted when the role may not edit enquiries: the status shows as a plain chip */
  onStatusChange?: (inquiry: Inquiry, status: InquiryStatus) => void
}

/** Column definitions for the Enquiries table. Sort keys match the backend whitelist. */
export function useInquiryColumns({ canEdit, onStatusChange }: Options): Column<Inquiry>[] {
  const t = useT()
  const lang = useSettingsStore((s) => s.lang)

  return useMemo<Column<Inquiry>[]>(() => {
    const muted = 'text-gray-700 dark:text-gray-300 tabular-nums'
    const name = 'font-extrabold text-gray-900 dark:text-white'
    const statusOptions = INQUIRY_STATUSES.map((s) => ({
      value: s,
      label: t(INQUIRY_STATUS[s].label),
      tone: INQUIRY_STATUS[s].tone,
    }))
    return [
      {
        id: 'parent',
        header: t('parent'),
        sortKey: 'parent_name',
        hideable: false,
        csv: (i) => i.parent_name,
        cell: (i) =>
          canEdit ? (
            <Link
              to={`/admin/inquiries/${i.id}/edit`}
              className={`${name} hover:text-ink-peach transition-colors`}
            >
              {i.parent_name}
            </Link>
          ) : (
            <span className={name}>{i.parent_name}</span>
          ),
      },
      {
        id: 'phone',
        header: t('phoneNumber'),
        sortKey: 'phone',
        csv: (i) => i.phone,
        cell: (i) => (
          <span className="inline-flex items-center gap-1.5">
            <a
              href={`tel:${i.phone}`}
              className={`${muted} hover:text-ink-peach transition-colors`}
            >
              {i.phone}
            </a>
            <a
              href={whatsappLink(i.phone)}
              target="_blank"
              rel="noopener noreferrer"
              title="WhatsApp"
              aria-label={`WhatsApp ${i.parent_name}`}
              className="w-6 h-6 rounded-md inline-flex items-center justify-center text-ink-mint hover:bg-wash-mint transition-colors"
            >
              <MessageCircle size={14} />
            </a>
          </span>
        ),
      },
      {
        id: 'child',
        header: t('inquiryChild'),
        sortKey: 'child_name',
        csv: (i) => i.child_name,
        cell: (i) => (
          <span className="font-bold text-gray-800 dark:text-gray-100">{i.child_name}</span>
        ),
      },
      {
        id: 'age',
        header: t('inquiryAge'),
        sortKey: 'child_age',
        align: 'right',
        csv: (i) => i.child_age,
        cell: (i) => <span className={muted}>{i.child_age}</span>,
      },
      {
        id: 'message',
        header: t('inquiryMessageCol'),
        wrap: true,
        width: 'max-w-xs',
        csv: (i) => i.message ?? '',
        cell: (i) =>
          i.message ? (
            <span className="line-clamp-2 text-gray-600 dark:text-gray-300" title={i.message}>
              {i.message}
            </span>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">-</span>
          ),
      },
      {
        id: 'status',
        header: t('status'),
        sortKey: 'status',
        csv: (i) => i.status,
        cell: (i) =>
          onStatusChange ? (
            <StatusSelect
              label={`${t('status')}: ${i.parent_name}`}
              value={i.status}
              options={statusOptions}
              onChange={(value) => {
                const next = INQUIRY_STATUSES.find((s) => s === value)
                if (next && next !== i.status) onStatusChange(i, next)
              }}
            />
          ) : (
            <StatusChip tone={INQUIRY_STATUS[i.status].tone}>
              {t(INQUIRY_STATUS[i.status].label)}
            </StatusChip>
          ),
      },
      {
        id: 'received',
        header: t('inquiryReceived'),
        sortKey: 'created_at',
        align: 'right',
        csv: (i) => i.created_at?.slice(0, 10),
        cell: (i) => <span className={muted}>{formatShortDate(i.created_at, lang)}</span>,
      },
    ]
  }, [t, lang, canEdit, onStatusChange])
}
