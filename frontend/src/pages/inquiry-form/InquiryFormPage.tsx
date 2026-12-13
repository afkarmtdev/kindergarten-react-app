import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, Inbox, MessageCircle, Phone, Trash2, UserPlus, UserRound } from 'lucide-react'
import { inquiriesApi, studentsApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass, primaryButton, secondaryButton } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { INQUIRY_STATUS, INQUIRY_STATUSES, whatsappLink } from '@/pages/inquiries/inquiryStatus'
import type { Inquiry, InquiryStatus } from '@/types'

// The ages the public enquiry form offers
const AGES = [2, 3, 4, 5, 6, 7]

const empty = {
  parent_name: '',
  phone: '',
  child_name: '',
  child_age: '',
  message: '',
  status: 'new' as InquiryStatus,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  contact: ['parent_name', 'phone'],
  child: ['child_name', 'child_age'],
  followup: ['message', 'status'],
}

/** /admin/inquiries/new and /admin/inquiries/:id/edit */
export function InquiryFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Enquiry' : 'New Enquiry')
  const t = useT()
  const can = useCan('inquiries')
  const canStudents = useCan('students')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/inquiries'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [errors, setErrors] = useState<Errors>({})
  const [showDelete, setShowDelete] = useState(false)
  const addAnother = useRef(false)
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
    data: inquiry,
    isLoading,
    isError,
  } = useQuery<Inquiry>({
    queryKey: ['inquiry', id],
    queryFn: () => inquiriesApi.getById(id ?? ''),
    enabled: isEdit,
  })

  // The student this enquiry became through Enrol a child
  const studentId = inquiry?.student_id ?? null
  const { data: enrolledStudent } = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => studentsApi.getById(studentId ?? ''),
    enabled: Boolean(studentId) && canStudents.view,
  })
  const canEnrol = Boolean(inquiry && !studentId) && canStudents.create && can.edit
  const startEnrol = () => {
    if (isDirty) {
      toast.error('Save the enquiry first.')
      return
    }
    if (id) navigate(`/admin/students/enrol?inquiry=${id}`)
  }

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (inquiry && loadedFor.current !== inquiry.id) {
      loadedFor.current = inquiry.id
      setForm({
        parent_name: inquiry.parent_name,
        phone: inquiry.phone,
        child_name: inquiry.child_name,
        child_age: String(inquiry.child_age),
        message: inquiry.message ?? '',
        status: inquiry.status,
      })
      resetDirty()
    }
  }, [inquiry]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.parent_name.trim()) e.parent_name = t('required')
    if (!form.phone.trim()) e.phone = t('required')
    if (!form.child_name.trim()) e.child_name = t('required')
    if (!form.child_age) e.child_age = t('required')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: () => {
      const body = {
        parent_name: form.parent_name.trim(),
        phone: form.phone.trim(),
        child_name: form.child_name.trim(),
        child_age: Number(form.child_age),
        message: form.message.trim(),
        status: form.status,
      }
      return id ? inquiriesApi.update(id, body) : inquiriesApi.create(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inquiries'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['inquiry', id] })
      toast.success(isEdit ? 'Enquiry updated' : 'Enquiry added')
      resetDirty()
      if (addAnother.current) {
        setForm({ ...empty })
        setErrors({})
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        leave()
      }
    },
    onError: (err: unknown) => {
      const fieldErrs: Errors | null = parseFieldErrors(err)
      if (fieldErrs) {
        setErrors((prev) => ({ ...prev, ...fieldErrs }))
        scrollToFirstError(fieldErrs)
        toast.error('Please fix the highlighted fields.')
      } else {
        toast.error('Failed to save enquiry. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => inquiriesApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Enquiry removed')
      resetDirty()
      navigate('/admin/inquiries')
    },
    onError: () => {
      toast.error('Failed to remove enquiry. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['inquiries'] })
    },
  })

  const submit = (another: boolean) => {
    addAnother.current = another
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length > 0) {
      scrollToFirstError(e)
      return
    }
    mutation.mutate()
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    submit(false)
  }

  if (isEdit && isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={Inbox} title={t('inquiryNotFound')} />
        <div className="text-center">
          <Link to="/admin/inquiries" className="text-sm font-extrabold text-ink-peach">
            {t('backToInquiries')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const status = inquiry ? INQUIRY_STATUS[inquiry.status] : null
  // An age saved before the form's range changed still shows
  const ages =
    AGES.includes(Number(form.child_age)) || !form.child_age
      ? AGES
      : [...AGES, Number(form.child_age)].sort((a, b) => a - b)

  return (
    <>
      <EntryPage
        title={isEdit ? t('editInquiry') : t('newInquiry')}
        crumbs={[
          { label: t('inquiries'), to: '/admin/inquiries' },
          { label: isEdit ? (inquiry?.parent_name ?? '...') : t('newInquiry') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createInquiry')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'contact', label: t('inquiryContactSection'), issues: issues('contact') },
          { id: 'child', label: t('inquiryChild'), issues: issues('child') },
          { id: 'followup', label: t('inquiryFollowUpSection'), issues: issues('followup') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={inquiry?.created_at}
              modifiedAt={inquiry?.modified_at}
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
            {inquiry && (
              <div className="grid grid-cols-2 gap-2">
                <a href={`tel:${inquiry.phone}`} className={`${secondaryButton} px-2.5 gap-1.5`}>
                  <Phone size={16} className="shrink-0" />
                  {t('inquiryCall')}
                </a>
                <a
                  href={whatsappLink(inquiry.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${secondaryButton} px-2.5 gap-1.5`}
                >
                  <MessageCircle size={16} className="shrink-0" />
                  WhatsApp
                </a>
              </div>
            )}
            {studentId && canStudents.view ? (
              <Link to={`/admin/students/${studentId}`} className={`${secondaryButton} w-full`}>
                <UserRound size={16} className="shrink-0" />
                <span className="truncate">
                  {enrolledStudent
                    ? t('enrolEnrolledAs', { name: enrolledStudent.full_name })
                    : t('enrolOpenProfile')}
                </span>
              </Link>
            ) : (
              canEnrol && (
                <button type="button" onClick={startEnrol} className={`${primaryButton} w-full`}>
                  <UserPlus size={16} />
                  {t('enrolThisChild')}
                </button>
              )
            )}
            {isEdit && can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteInquiry')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="contact"
          title={t('inquiryContactSection')}
          description={t('inquiryContactHelp')}
        >
          <FormField
            label={t('parentName')}
            htmlFor="parent_name"
            required
            error={errors.parent_name}
          >
            <input
              id="parent_name"
              type="text"
              value={form.parent_name}
              onChange={(e) => set('parent_name', e.target.value)}
              placeholder="Aminah binti Yusof"
              autoComplete="off"
              className={inputClass(!!errors.parent_name)}
            />
          </FormField>
          <FormField label={t('phoneNumber')} htmlFor="phone" required error={errors.phone}>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value)}
              placeholder="+60 12-345 6789"
              autoComplete="off"
              className={`${inputClass(!!errors.phone)} tabular-nums`}
            />
          </FormField>
        </FormSection>

        <FormSection id="child" title={t('inquiryChild')} description={t('inquiryChildHelp')}>
          <FormField
            label={t('inquiryChildName')}
            htmlFor="child_name"
            required
            error={errors.child_name}
          >
            <input
              id="child_name"
              type="text"
              value={form.child_name}
              onChange={(e) => set('child_name', e.target.value)}
              placeholder="Adam Harith"
              autoComplete="off"
              className={inputClass(!!errors.child_name)}
            />
          </FormField>
          <FormField
            label={t('inquiryChildAge')}
            htmlFor="child_age"
            required
            error={errors.child_age}
          >
            <div className="relative">
              <select
                id="child_age"
                value={form.child_age}
                onChange={(e) => set('child_age', e.target.value)}
                className={`${inputClass(!!errors.child_age)} appearance-none pr-10 cursor-pointer`}
              >
                <option value="">{t('inquirySelectAge')}</option>
                {ages.map((age) => (
                  <option key={age} value={age}>
                    {t('ageYearsOld', { n: age })}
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

        <FormSection
          id="followup"
          title={t('inquiryFollowUpSection')}
          description={t('inquiryFollowUpHelp')}
        >
          <FormField wide label={t('inquiryMessageCol')} htmlFor="message">
            <textarea
              id="message"
              rows={5}
              maxLength={1000}
              value={form.message}
              onChange={(e) => set('message', e.target.value)}
              className={`${inputClass()} h-auto py-2.5 resize-y`}
            />
          </FormField>
          <FormField wide label={t('status')}>
            <SegmentedControl
              label={t('status')}
              options={INQUIRY_STATUSES.map((s) => ({
                value: s,
                label: t(INQUIRY_STATUS[s].label),
              }))}
              value={form.status}
              onChange={(v) => {
                const next = INQUIRY_STATUSES.find((s) => s === v)
                if (next) set('status', next)
              }}
            />
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={inquiry?.parent_name}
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
