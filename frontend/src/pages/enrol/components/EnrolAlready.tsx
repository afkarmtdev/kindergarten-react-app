import { Link } from 'react-router-dom'
import { Inbox, UserRound } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { primaryButton, secondaryButton } from '@/components/ui/styles'

interface EnrolAlreadyProps {
  studentId: string
  /** Absent while the student is still loading, or when they have since been removed */
  studentName?: string
}

/** Shown instead of the steps when the enquiry has already become a student */
export function EnrolAlready({ studentId, studentName }: EnrolAlreadyProps) {
  const t = useT()
  return (
    <div className="p-4 md:p-8 max-w-xl mx-auto">
      <div className="bg-white dark:bg-gray-900 rounded-3xl border-2 border-gray-200 dark:border-gray-800 p-6 md:p-8 text-center">
        <span className="mx-auto w-12 h-12 rounded-2xl bg-wash-lavender text-ink-lavender inline-flex items-center justify-center">
          <Inbox size={22} />
        </span>
        <h1 className="mt-4 font-fun font-bold text-2xl md:text-3xl text-gray-900 dark:text-white">
          {t('enrolAlreadyTitle')}
        </h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
          {studentName ? t('enrolAlreadyAs', { name: studentName }) : t('enrolAlreadyBody')}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <Link to={`/admin/students/${studentId}`} className={primaryButton}>
            <UserRound size={16} />
            {t('enrolOpenProfile')}
          </Link>
          <Link to="/admin/inquiries" className={secondaryButton}>
            {t('backToInquiries')}
          </Link>
        </div>
      </div>
    </div>
  )
}
