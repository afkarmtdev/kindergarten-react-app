import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import type { Parent } from '@/types'

/** Stacked Parents row for phones: name, then phone and portal chip, email, children */
export function ParentMobileRow({ parent: p, canEdit }: { parent: Parent; canEdit: boolean }) {
  const t = useT()
  const names = p.children_names ?? []
  const body = (
    <>
      <div className="flex-1 min-w-0 space-y-1">
        {/* The chip sits on the phone line: beside the name it would cut long names short */}
        <AvatarCell name={p.full_name} size="list" />
        <div className="pl-[52px] text-xs text-gray-500 dark:text-gray-400 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="whitespace-nowrap tabular-nums">{p.phone}</p>
            <StatusChip tone={p.access_code ? 'mint' : 'gray'}>
              {t(p.access_code ? 'portalIssued' : 'portalNone')}
            </StatusChip>
          </div>
          {p.email && <p className="truncate">{p.email}</p>}
          <p className="truncate">
            {names.length > 0 ? (
              <>
                <span className="font-bold text-gray-700 dark:text-gray-200">
                  {t('colChildren')}:
                </span>{' '}
                {names.join(', ')}
              </>
            ) : (
              t('noChildrenLinked')
            )}
          </p>
        </div>
      </div>
      {canEdit && (
        <ChevronRight size={16} className="mt-3 shrink-0 text-gray-400 dark:text-gray-500" />
      )}
    </>
  )

  return canEdit ? (
    <Link to={`/admin/parents/${p.id}/edit`} className="flex items-start gap-3">
      {body}
    </Link>
  ) : (
    <div className="flex items-start gap-3">{body}</div>
  )
}
