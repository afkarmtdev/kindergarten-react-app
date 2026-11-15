import { Bone } from '@/components/ui/Skeletons'

interface TableSkeletonProps {
  rows: number
  cols: number
  selectable: boolean
  hasActions: boolean
}

/** Shimmer rows shown in place of the table body on first load */
export function TableSkeleton({ rows, cols, selectable, hasActions }: TableSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-t border-gray-100 dark:border-gray-800 first:border-t-0">
          {selectable && (
            <td className="pl-4 pr-1 py-3.5">
              <Bone className="w-[18px] h-[18px] rounded-md" />
            </td>
          )}
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c} className="px-3 py-3.5">
              {c === 0 ? (
                <div className="flex items-center gap-3">
                  <Bone className="w-9 h-9 rounded-xl shrink-0" />
                  <Bone className="h-3.5 w-32" />
                </div>
              ) : (
                <Bone className="h-3.5 w-20" />
              )}
            </td>
          ))}
          {hasActions && <td className="pr-4" />}
        </tr>
      ))}
    </>
  )
}
