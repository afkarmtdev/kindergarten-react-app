import { ChevronDown, X } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { inputClass, rowDeleteButton } from '@/components/ui/styles'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { RELATIONSHIPS, RELATIONSHIP_LABEL } from '@/pages/parents/relationship'
import type { ParentChild, ParentRelationship } from '@/types'
import { StudentSearchPicker } from '@/components/ui/entry/StudentSearchPicker'

interface ParentChildrenFieldProps {
  value: ParentChild[]
  onChange: (next: ParentChild[]) => void
}

/** The children linked to a parent: relationship per child, unlink, and a picker to link more */
export function ParentChildrenField({ value, onChange }: ParentChildrenFieldProps) {
  const t = useT()

  const setRelationship = (id: string, relationship: ParentRelationship) =>
    onChange(value.map((c) => (c.id === id ? { ...c, relationship } : c)))

  return (
    <div className="sm:col-span-2 space-y-4">
      {value.length === 0 ? (
        <p className="rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-800 px-4 py-5 text-sm text-center text-gray-500 dark:text-gray-400">
          {t('noChildrenLinked')}
        </p>
      ) : (
        <ul className="rounded-xl border-2 border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
          {value.map((child) => (
            <li key={child.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3">
              <div className="flex-1 min-w-[160px]">
                <AvatarCell
                  name={child.full_name}
                  photoUrl={child.photo_url}
                  to={`/admin/students/${child.id}`}
                  subtitle={
                    child.class_name
                      ? `${child.class_name}${child.class_year ? ` (${child.class_year})` : ''}`
                      : '-'
                  }
                />
              </div>
              <div className="relative w-40">
                <select
                  aria-label={`${t('relationship')}: ${child.full_name}`}
                  value={child.relationship}
                  onChange={(e) => {
                    const next = RELATIONSHIPS.find((r) => r === e.target.value)
                    if (next) setRelationship(child.id, next)
                  }}
                  className={`${inputClass()} appearance-none pr-9 cursor-pointer`}
                >
                  {RELATIONSHIPS.map((r) => (
                    <option key={r} value={r}>
                      {t(RELATIONSHIP_LABEL[r])}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
                />
              </div>
              <button
                type="button"
                onClick={() => onChange(value.filter((c) => c.id !== child.id))}
                title={t('unlinkStudent')}
                aria-label={`${t('unlinkStudent')}: ${child.full_name}`}
                className={rowDeleteButton}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <StudentSearchPicker
        label={t('linkChild')}
        excludeIds={value.map((c) => c.id)}
        onPick={(s) =>
          onChange([
            ...value,
            {
              id: s.id,
              full_name: s.full_name,
              class_name: s.class_name ?? null,
              status: s.status,
              photo_url: s.photo_url ?? null,
              // A child who has a parent on record already is getting a second guardian
              relationship: s.parent ? 'guardian' : 'parent',
            },
          ])
        }
      />
    </div>
  )
}
