import { Link } from 'react-router-dom'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { rowActionButton, rowDeleteButton } from '@/components/ui/styles'
import type { Student } from '@/types'

interface StudentRowActionsProps {
  student: Student
  onDelete: (student: Student) => void
}

export function StudentRowActions({ student, onDelete }: StudentRowActionsProps) {
  const t = useT()
  return (
    <>
      <Link
        to={`/admin/students/${student.id}`}
        title={t('viewProfile')}
        aria-label={t('viewProfile')}
        className={rowActionButton}
      >
        <Eye size={16} />
      </Link>
      <Link
        to={`/admin/students/${student.id}/edit`}
        title={t('tableEdit')}
        aria-label={t('tableEdit')}
        className={rowActionButton}
      >
        <Pencil size={16} />
      </Link>
      <button
        type="button"
        onClick={() => onDelete(student)}
        title={t('tableDelete')}
        aria-label={t('tableDelete')}
        className={rowDeleteButton}
      >
        <Trash2 size={16} />
      </button>
    </>
  )
}
