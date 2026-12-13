import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, FileText, Inbox, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react'
import { careersApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass, secondaryButton } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { whatsappLink } from '@/pages/inquiries/inquiryStatus'
import {
  APPLICATION_STATUS,
  APPLICATION_STATUSES,
} from '@/pages/job-applications/applicationStatus'
import { useResumeLinks } from '@/pages/job-applications/useResumeLinks'
import type { ApplicationStatus, JobApplication } from '@/types'

const empty = {
  applicant_name: '',
  email: '',
  phone: '',
  posting_id: '',
  cover_message: '',
  status: 'new' as ApplicationStatus,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  applicant: ['applicant_name', 'email', 'phone'],
  application: ['posting_id', 'cover_message'],
  progress: ['status'],
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** /admin/careers/applications/:id/edit. Applications arrive through the website, so there is no /new */
export function JobApplicationFormPage() {
  const { id = '' } = useParams<{ id: string }>()
  usePageTitle('Edit Application')
  const t = useT()
  const can = useCan('careers')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo =
    (location.state as { from?: string } | null)?.from ?? '/admin/careers/applications'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [errors, setErrors] = useState<Errors>({})
  const [showDelete, setShowDelete] = useState(false)
  const loadedFor = useRef<string | null>(null)

  const leave = () => navigate(returnTo)
  const {
    isDirty,
    markDirty,
    resetDirty,
    requestClose,
    showConfirm,
    confirmDiscard,
    cancelDiscard,
  } = useDiscardGuard(leave)

  const {
    data: application,
    isLoading,
    isError,
  } = useQuery<JobApplication>({
    queryKey: ['job-application', id],
    queryFn: () => careersApi.getApplication(id),
  })

  const { data: postingsData } = useQuery({
    queryKey: ['job-postings-list'],
    queryFn: () => careersApi.getPostings({ limit: 100, sort: 'title', order: 'asc' }),
    staleTime: 60_000,
  })
  const resumeLinks = useResumeLinks([application?.resume_url])
  const resumeLink = application?.resume_url ? resumeLinks[application.resume_url] : undefined

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (application && loadedFor.current !== application.id) {
      loadedFor.current = application.id
      setForm({
        applicant_name: application.applicant_name,
        email: application.email,
        phone: application.phone,
        posting_id: application.posting_id,
        cover_message: application.cover_message ?? '',
        status: application.status,
      })
      resetDirty()
    }
  }, [application]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key])
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    markDirty()
  }

  const validate = (): Errors => {
    const e: Errors = {}
    if (!form.applicant_name.trim()) e.applicant_name = t('required')
    if (!form.email.trim()) e.email = t('required')
    else if (!EMAIL.test(form.email.trim())) e.email = t('appsEmailInvalid')
    if (!form.phone.trim()) e.phone = t('required')
    if (!form.posting_id) e.posting_id = t('required')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: () =>
      careersApi.updateApplication(id, {
        applicant_name: form.applicant_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        posting_id: form.posting_id,
        cover_message: form.cover_message.trim() || null,
        status: form.status,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] })
      queryClient.invalidateQueries({ queryKey: ['job-application', id] })
      toast.success('Application updated')
      resetDirty()
      leave()
    },
    onError: (err: unknown) => {
      const fieldErrs: Errors | null = parseFieldErrors(err)
      if (fieldErrs) {
        setErrors((prev) => ({ ...prev, ...fieldErrs }))
        scrollToFirstError(fieldErrs)
        toast.error('Please fix the highlighted fields.')
      } else {
        toast.error('Failed to save application. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => careersApi.deleteApplication(id),
    onSuccess: () => {
      toast.success('Application removed')
      resetDirty()
      navigate('/admin/careers/applications')
    },
    onError: () => {
      toast.error('Failed to remove application. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['job-applications'] })
    },
  })

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      scrollToFirstError(found)
      return
    }
    mutation.mutate()
  }

  if (isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={Inbox} title={t('appsNotFound')} />
        <div className="text-center">
          <Link to="/admin/careers/applications" className="text-sm font-extrabold text-ink-peach">
            {t('appsBack')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const status = application ? APPLICATION_STATUS[application.status] : null
  const postings = postingsData?.data ?? []
  // The posting it was sent for stays in the list even when it is past the first 100 or removed
  const postingOptions =
    application && !postings.some((p) => p.id === application.posting_id)
      ? [
          ...postings.map((p) => ({ id: p.id, title: p.title })),
          {
            id: application.posting_id,
            title: application.posting_title ?? t('appsPostingRemoved'),
          },
        ]
      : postings.map((p) => ({ id: p.id, title: p.title }))

  return (
    <>
      <EntryPage
        title={t('appsEdit')}
        crumbs={[
          { label: t('jobApplications'), to: '/admin/careers/applications' },
          { label: application?.applicant_name ?? '...' },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={t('entrySaveChanges')}
        onSubmit={handleSubmit}
        loading={isLoading}
        sections={[
          { id: 'applicant', label: t('appsApplicantSection'), issues: issues('applicant') },
          { id: 'application', label: t('appsApplicationSection'), issues: issues('application') },
          { id: 'progress', label: t('appsProgressSection'), issues: issues('progress') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={application?.created_at}
              modifiedAt={application?.modified_at}
              rows={
                status
                  ? [
                      {
                        label: t('status'),
                        value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                      },
                    ]
                  : []
              }
            />
            {application && (
              <>
                {application.resume_url ? (
                  <a
                    href={resumeLink ?? '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={!resumeLink}
                    className={`${secondaryButton} w-full gap-1.5 ${resumeLink ? '' : 'pointer-events-none opacity-60'}`}
                  >
                    <FileText size={16} className="shrink-0" />
                    {t('appsOpenResume')}
                  </a>
                ) : (
                  <p className="text-center text-xs font-bold text-gray-400 dark:text-gray-500">
                    {t('appsNoResume')}
                  </p>
                )}
                <a
                  href={`mailto:${application.email}`}
                  className={`${secondaryButton} w-full gap-1.5`}
                >
                  <Mail size={16} className="shrink-0" />
                  {t('emailAddress')}
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${application.phone}`}
                    className={`${secondaryButton} px-2.5 gap-1.5`}
                  >
                    <Phone size={16} className="shrink-0" />
                    {t('inquiryCall')}
                  </a>
                  <a
                    href={whatsappLink(application.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${secondaryButton} px-2.5 gap-1.5`}
                  >
                    <MessageCircle size={16} className="shrink-0" />
                    WhatsApp
                  </a>
                </div>
              </>
            )}
            {can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('appsDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="applicant"
          title={t('appsApplicantSection')}
          description={t('appsApplicantHelp')}
        >
          <FormField
            wide
            label={t('applicantName')}
            htmlFor="applicant_name"
            required
            error={errors.applicant_name}
          >
            <input
              id="applicant_name"
              type="text"
              maxLength={200}
              value={form.applicant_name}
              onChange={(e) => set('applicant_name', e.target.value)}
              autoComplete="off"
              className={inputClass(!!errors.applicant_name)}
            />
          </FormField>
          <FormField label={t('emailAddress')} htmlFor="email" required error={errors.email}>
            <input
              id="email"
              type="email"
              maxLength={200}
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              autoComplete="off"
              className={inputClass(!!errors.email)}
            />
          </FormField>
          <FormField label={t('phoneNumber')} htmlFor="phone" required error={errors.phone}>
            <input
              id="phone"
              type="tel"
              maxLength={50}
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              autoComplete="off"
              className={`${inputClass(!!errors.phone)} tabular-nums`}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="application"
          title={t('appsApplicationSection')}
          description={t('appsApplicationHelp')}
        >
          <FormField
            wide
            label={t('positionAppliedFor')}
            htmlFor="posting_id"
            required
            error={errors.posting_id}
          >
            <div className="relative">
              <select
                id="posting_id"
                value={form.posting_id}
                onChange={(e) => set('posting_id', e.target.value)}
                className={`${inputClass(!!errors.posting_id)} appearance-none pr-10 cursor-pointer`}
              >
                {postingOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
          <FormField wide label={t('coverMessage')} htmlFor="cover_message">
            <textarea
              id="cover_message"
              rows={6}
              maxLength={2000}
              value={form.cover_message}
              onChange={(e) => set('cover_message', e.target.value)}
              className={`${inputClass()} h-auto py-2.5 resize-y`}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="progress"
          title={t('appsProgressSection')}
          description={t('appsProgressHelp')}
        >
          <FormField label={t('status')} htmlFor="status">
            <div className="relative">
              <select
                id="status"
                value={form.status}
                onChange={(e) => {
                  const next = APPLICATION_STATUSES.find((s) => s === e.target.value)
                  if (next) set('status', next)
                }}
                className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
              >
                {APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(APPLICATION_STATUS[s].label)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={application?.applicant_name}
        onConfirm={() => {
          setShowDelete(false)
          deleteMutation.mutate()
        }}
        onCancel={() => setShowDelete(false)}
      />
      <DiscardDialog show={showConfirm} onConfirm={confirmDiscard} onCancel={cancelDiscard} />
    </>
  )
}
