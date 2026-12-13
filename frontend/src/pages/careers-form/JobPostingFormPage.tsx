import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Briefcase, ChevronDown, Trash2, Users } from 'lucide-react'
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
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import {
  JOB_TYPE,
  JOB_TYPES,
  POSTING_STATUS,
  POSTING_STATUSES,
  formatPay,
} from '@/pages/careers/postingMeta'
import type { JobPosting, JobPostingStatus, JobType } from '@/types'

type PayMode = 'none' | 'single' | 'range'
const PAY_MODES: PayMode[] = ['none', 'single', 'range']

const empty = {
  title: '',
  type: 'full_time' as JobType,
  department: '',
  description: '',
  requirements: '',
  pay: 'none' as PayMode,
  salary_min: '',
  salary_max: '',
  status: 'draft' as JobPostingStatus,
  display_order: '0',
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  job: ['title', 'type', 'department'],
  details: ['description', 'requirements'],
  pay: ['salary_min', 'salary_max'],
  website: ['status', 'display_order'],
}

/** A saved posting back into the form's shape */
function toForm(p: JobPosting): FormState {
  const min = p.salary_min ?? null
  const max = p.salary_max ?? null
  const pay: PayMode =
    min == null && max == null
      ? 'none'
      : min != null && max != null && max !== min
        ? 'range'
        : 'single'
  return {
    title: p.title,
    type: p.type,
    department: p.department ?? '',
    description: p.description,
    requirements: p.requirements ?? '',
    pay,
    salary_min: String(min ?? max ?? ''),
    salary_max: pay === 'range' ? String(max) : '',
    status: p.status,
    display_order: String(p.display_order ?? 0),
  }
}

/** /admin/careers/new and /admin/careers/:id/edit */
export function JobPostingFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Posting' : 'New Posting')
  const t = useT()
  const can = useCan('careers')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/careers'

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
    data: posting,
    isLoading,
    isError,
  } = useQuery<JobPosting>({
    queryKey: ['job-posting', id],
    queryFn: () => careersApi.getPosting(id ?? ''),
    enabled: isEdit,
  })

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (posting && loadedFor.current !== posting.id) {
      loadedFor.current = posting.id
      setForm(toForm(posting))
      resetDirty()
    }
  }, [posting]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const amount = (v: string) => (v.trim() === '' ? null : Number(v))

  const validate = (): Errors => {
    const e: Errors = {}
    if (!form.title.trim()) e.title = t('required')
    if (!form.description.trim()) e.description = t('required')
    if (form.pay !== 'none') {
      const min = amount(form.salary_min)
      if (min == null) e.salary_min = t('required')
      else if (!Number.isFinite(min) || min < 0) e.salary_min = t('careersPayInvalid')
    }
    if (form.pay === 'range') {
      const min = amount(form.salary_min)
      const max = amount(form.salary_max)
      if (max == null) e.salary_max = t('required')
      else if (!Number.isFinite(max) || max < 0) e.salary_max = t('careersPayInvalid')
      else if (min != null && max < min) e.salary_max = t('careersPayOrder')
    }
    const order = Number(form.display_order)
    if (!Number.isInteger(order) || order < 0 || order > 9999)
      e.display_order = t('careersOrderInvalid')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: () => {
      const min = form.pay === 'none' ? null : amount(form.salary_min)
      // One amount is stored as a range of one, the shape the website reads
      const max = form.pay === 'range' ? amount(form.salary_max) : min
      const body = {
        title: form.title.trim(),
        type: form.type,
        department: form.department.trim() || null,
        description: form.description.trim(),
        requirements: form.requirements.trim() || null,
        salary_min: min,
        salary_max: max,
        status: form.status,
        display_order: Number(form.display_order),
      }
      return id ? careersApi.updatePosting(id, body) : careersApi.createPosting(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job-postings'] })
      queryClient.invalidateQueries({ queryKey: ['job-postings-list'] })
      queryClient.invalidateQueries({ queryKey: ['careers-public'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['job-posting', id] })
      toast.success(isEdit ? 'Posting updated' : 'Posting added')
      resetDirty()
      if (addAnother.current) {
        setForm({ ...empty })
        setErrors({})
        document.getElementById('job')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save posting. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => careersApi.deletePosting(id ?? ''),
    onSuccess: () => {
      toast.success('Posting removed')
      resetDirty()
      navigate('/admin/careers')
    },
    onError: () => {
      toast.error('Failed to remove posting. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['job-postings'] })
      queryClient.invalidateQueries({ queryKey: ['job-postings-list'] })
      queryClient.invalidateQueries({ queryKey: ['careers-public'] })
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
        <EmptyState icon={Briefcase} title={t('careersNotFound')} />
        <div className="text-center">
          <Link to="/admin/careers" className="text-sm font-extrabold text-ink-peach">
            {t('careersBack')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const status = posting ? POSTING_STATUS[posting.status] : null
  const savedPay = posting ? formatPay(posting.salary_min, posting.salary_max) : ''
  const moneyInput = (key: 'salary_min' | 'salary_max', label: string) => (
    <FormField label={label} htmlFor={key} required error={errors[key]}>
      <div className="relative">
        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-gray-400 dark:text-gray-500 pointer-events-none">
          RM
        </span>
        <input
          id={key}
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          value={form[key]}
          onChange={(e) => set(key, e.target.value)}
          className={`${inputClass(!!errors[key])} pl-11 tabular-nums`}
        />
      </div>
    </FormField>
  )

  return (
    <>
      <EntryPage
        title={isEdit ? t('careersEdit') : t('careersNew')}
        crumbs={[
          { label: t('jobPostings'), to: '/admin/careers' },
          { label: isEdit ? (posting?.title ?? '...') : t('careersNew') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('careersCreate')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'job', label: t('careersJobSection'), issues: issues('job') },
          { id: 'details', label: t('careersDetailsSection'), issues: issues('details') },
          { id: 'pay', label: t('careersPaySection'), issues: issues('pay') },
          { id: 'website', label: t('careersWebsiteSection'), issues: issues('website') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={posting?.created_at}
              modifiedAt={posting?.modified_at}
              rows={
                status && posting
                  ? [
                      {
                        label: t('status'),
                        value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                      },
                      {
                        label: t('careersPay'),
                        value: savedPay || t('careersPayNotShown'),
                      },
                    ]
                  : []
              }
            />
            {posting && (
              <Link
                to={`/admin/careers/applications?posting_id=${posting.id}`}
                className={`${secondaryButton} w-full gap-1.5`}
              >
                <Users size={16} className="shrink-0" />
                {t('viewApplications')}
              </Link>
            )}
            {isEdit && can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('careersDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection id="job" title={t('careersJobSection')} description={t('careersJobHelp')}>
          <FormField wide label={t('postingTitle')} htmlFor="title" required error={errors.title}>
            <input
              id="title"
              type="text"
              maxLength={200}
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder={t('careersTitleExample')}
              autoComplete="off"
              className={inputClass(!!errors.title)}
            />
          </FormField>
          <FormField label={t('jobType')} htmlFor="type" required>
            <div className="relative">
              <select
                id="type"
                value={form.type}
                onChange={(e) => {
                  const next = JOB_TYPES.find((type) => type === e.target.value)
                  if (next) set('type', next)
                }}
                className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
              >
                {JOB_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(JOB_TYPE[type].label)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
          <FormField label={t('department')} htmlFor="department" error={errors.department}>
            <input
              id="department"
              type="text"
              maxLength={200}
              value={form.department}
              onChange={(e) => set('department', e.target.value)}
              placeholder={t('careersDepartmentExample')}
              autoComplete="off"
              className={inputClass(!!errors.department)}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="details"
          title={t('careersDetailsSection')}
          description={t('careersDetailsHelp')}
        >
          <FormField
            wide
            label={t('jobDescription')}
            htmlFor="description"
            required
            error={errors.description}
          >
            <textarea
              id="description"
              rows={6}
              maxLength={5000}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              className={`${inputClass(!!errors.description)} h-auto py-2.5 resize-y`}
            />
          </FormField>
          <FormField
            wide
            label={t('requirements')}
            htmlFor="requirements"
            help={t('careersRequirementsHelp')}
            error={errors.requirements}
          >
            <textarea
              id="requirements"
              rows={4}
              maxLength={5000}
              value={form.requirements}
              onChange={(e) => set('requirements', e.target.value)}
              className={`${inputClass(!!errors.requirements)} h-auto py-2.5 resize-y`}
            />
          </FormField>
        </FormSection>

        <FormSection id="pay" title={t('careersPaySection')} description={t('careersPayHelp')}>
          <FormField wide label={t('careersPayShown')}>
            <SegmentedControl
              label={t('careersPayShown')}
              options={[
                { value: 'none', label: t('careersPayNone') },
                { value: 'single', label: t('careersPayOne') },
                { value: 'range', label: t('careersPayRange') },
              ]}
              value={form.pay}
              onChange={(v) => {
                const next = PAY_MODES.find((m) => m === v)
                if (!next) return
                set('pay', next)
                setErrors((prev) => {
                  const rest = { ...prev }
                  delete rest.salary_min
                  delete rest.salary_max
                  return rest
                })
              }}
            />
          </FormField>
          {form.pay === 'single' && moneyInput('salary_min', t('careersPayAmount'))}
          {form.pay === 'range' && (
            <>
              {moneyInput('salary_min', t('careersPayFrom'))}
              {moneyInput('salary_max', t('careersPayTo'))}
            </>
          )}
        </FormSection>

        <FormSection
          id="website"
          title={t('careersWebsiteSection')}
          description={t('careersWebsiteHelp')}
        >
          <FormField wide label={t('status')}>
            <SegmentedControl
              label={t('status')}
              options={POSTING_STATUSES.map((s) => ({
                value: s,
                label: t(POSTING_STATUS[s].label),
              }))}
              value={form.status}
              onChange={(v) => {
                const next = POSTING_STATUSES.find((s) => s === v)
                if (next) set('status', next)
              }}
            />
          </FormField>
          <FormField label={t('careersOrder')} htmlFor="display_order" error={errors.display_order}>
            <input
              id="display_order"
              type="number"
              inputMode="numeric"
              min={0}
              max={9999}
              step={1}
              value={form.display_order}
              onChange={(e) => set('display_order', e.target.value)}
              className={`${inputClass(!!errors.display_order)} tabular-nums`}
            />
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={posting?.title}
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
