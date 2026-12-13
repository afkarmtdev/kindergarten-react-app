import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { ArrowRight, Inbox } from 'lucide-react'
import { classesApi, feePlansApi, inquiriesApi, studentsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { useFeesStore } from '@/store/feesStore'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import type { EnrolRequest, EnrolResult, FeeType } from '@/types'
import {
  EMPTY_ENROL,
  defaultFeePicks,
  enrolSteps,
  firstIncomplete,
  fromInquiry,
  isEmail,
  localToday,
  stepErrors,
  toEnrolRequest,
  type EnrolErrors,
  type EnrolForm,
  type EnrolStep,
} from './enrolForm'
import { EnrolStepRail } from './components/EnrolStepRail'
import { ChildStep } from './components/ChildStep'
import { ParentStep } from './components/ParentStep'
import { ClassStep } from './components/ClassStep'
import { FeesStep } from './components/FeesStep'
import { ReviewStep } from './components/ReviewStep'
import { EnrolDone } from './components/EnrolDone'
import { EnrolAlready } from './components/EnrolAlready'

// Fee plans listed in the order a first bill usually reads
const TYPE_ORDER: FeeType[] = ['registration', 'tuition', 'activity', 'uniform', 'other']

// Everything an enrolment can change
const TOUCHED_KEYS = ['students', 'student', 'fees', 'inquiries', 'inquiry', 'parents', 'classes']

/** /admin/students/enrol, and /admin/students/enrol?inquiry=<id> to start from an enquiry */
export function EnrolPage() {
  usePageTitle('Enrol a Child')
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const canFees = useCan('fees')
  const canInquiries = useCan('inquiries')
  const canParents = useCan('parents')

  // The server refuses an enquiry from a role that cannot edit enquiries, so such a role starts blank
  const inquiryId = canInquiries.edit ? params.get('inquiry') : null
  const steps = enrolSteps(canFees.create)
  const returnTo =
    (location.state as { from?: string } | null)?.from ??
    (inquiryId ? '/admin/inquiries' : '/admin/students')

  const [form, setForm] = useState<EnrolForm>(EMPTY_ENROL)
  const [errors, setErrors] = useState<EnrolErrors>({})
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [uploading, setUploading] = useState(false)
  const [lookupEmail, setLookupEmail] = useState('')
  const [result, setResult] = useState<EnrolResult | null>(null)
  const seededInquiry = useRef<string | null>(null)
  const seededFees = useRef(false)
  const appliedMatch = useRef<string | null>(null)

  const {
    isDirty,
    markDirty,
    resetDirty,
    requestClose,
    showConfirm,
    confirmDiscard,
    cancelDiscard,
  } = useDiscardGuard(() => navigate(returnTo))

  const { data: inquiry, isLoading: inquiryLoading } = useQuery({
    queryKey: ['inquiry', inquiryId],
    queryFn: () => inquiriesApi.getById(inquiryId ?? ''),
    enabled: Boolean(inquiryId),
  })
  const enrolledAs = result ? null : (inquiry?.student_id ?? null)
  const { data: enrolledStudent } = useQuery({
    queryKey: ['student', enrolledAs],
    queryFn: () => studentsApi.getById(enrolledAs ?? ''),
    enabled: Boolean(enrolledAs),
  })

  const { data: classesData, isLoading: classesLoading } = useQuery({
    queryKey: ['classes', { page: 1, search: '', status: 'active' }],
    queryFn: () => classesApi.getAll({ limit: 100, status: 'active' }),
    staleTime: 60_000,
  })
  const { data: yearsData } = useQuery({
    queryKey: ['classes', 'years'],
    queryFn: classesApi.getYears,
    staleTime: 60_000,
  })
  const currentYear = yearsData?.current ?? ''
  const classes = (classesData?.data ?? [])
    .filter((c) => c.status === 'active' && c.academic_year >= currentYear)
    .sort((a, b) => a.academic_year.localeCompare(b.academic_year) || a.name.localeCompare(b.name))

  const { data: plansData, isLoading: plansLoading } = useQuery({
    queryKey: ['fee-plans', { page: 1, limit: 100 }],
    queryFn: () => feePlansApi.getAll({ limit: 100 }),
    enabled: canFees.create,
    staleTime: 60_000,
  })
  const plans = [...(plansData?.data ?? [])].sort(
    (a, b) =>
      TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name)
  )

  // The parent on file with the email, once the field has been left
  const lookup = lookupEmail.trim().toLowerCase()
  const emailNow = form.parent_email.trim().toLowerCase()
  const {
    data: lookupData,
    isFetching: checking,
    isSuccess: looked,
  } = useQuery({
    queryKey: ['enrol-parent', lookup],
    queryFn: () => studentsApi.findParent(lookup),
    enabled: isEmail(lookup),
    staleTime: 60_000,
  })
  const lookupIsCurrent = lookup === emailNow
  const match = lookupIsCurrent ? (lookupData?.parent ?? null) : null

  // Prefill from the enquiry once, without counting it as an edit
  useEffect(() => {
    if (inquiry && !inquiry.student_id && seededInquiry.current !== inquiry.id) {
      seededInquiry.current = inquiry.id
      setForm((f) => ({ ...f, ...fromInquiry(inquiry) }))
    }
  }, [inquiry])

  // Tick the usual first fees once the plans arrive; later, drop picks of a plan that has gone
  useEffect(() => {
    if (!plansData) return
    if (!seededFees.current) {
      seededFees.current = true
      setForm((f) => ({ ...f, fees: defaultFeePicks(plansData.data, localToday()) }))
      return
    }
    setForm((f) => {
      const fees = f.fees.filter((p) => plansData.data.some((plan) => plan.id === p.fee_plan_id))
      return fees.length === f.fees.length ? f : { ...f, fees }
    })
  }, [plansData])

  // A parent on file brings their name and phone; changing them here updates the record
  useEffect(() => {
    if (match && appliedMatch.current !== match.id) {
      appliedMatch.current = match.id
      setForm((f) => ({
        ...f,
        parent_name: match.full_name,
        parent_phone: match.phone || f.parent_phone,
      }))
      setErrors((e) => ({ ...e, parent_name: undefined, parent_phone: undefined }))
    }
  }, [match])

  const set = <K extends keyof EnrolForm>(key: K, value: EnrolForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key])
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    markDirty()
  }

  const goTo = (index: number, nextErrors: EnrolErrors = {}) => {
    setStep(index)
    setErrors(nextErrors)
    requestAnimationFrame(() =>
      document.getElementById('enrol-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    )
  }

  const stepIndex = (s: EnrolStep) => Math.max(0, steps.indexOf(s))

  const mutation = useMutation({
    mutationFn: (body: EnrolRequest) => studentsApi.enrol(body),
    onSuccess: (res) => {
      TOUCHED_KEYS.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }))
      toast.success('Child enrolled')
      resetDirty()
      setResult(res)
      requestAnimationFrame(() => document.getElementById('enrol-done')?.scrollIntoView())
    },
    onError: (err) => {
      const status = isAxiosError<{ error?: string }>(err) ? err.response?.status : undefined
      const message = isAxiosError<{ error?: string }>(err) ? err.response?.data?.error : undefined
      if (status === 409) {
        queryClient.invalidateQueries({ queryKey: ['inquiry', inquiryId] })
        toast.error('This enquiry is already enrolled.')
      } else if (message === 'Class not found' || message === 'That class is closed') {
        queryClient.invalidateQueries({ queryKey: ['classes'] })
        setForm((f) => ({ ...f, class_id: '' }))
        goTo(stepIndex('class'), { class_id: 'enrolClassGone' })
        toast.error('That class is no longer open.')
      } else if (message === 'Fee plan not found') {
        queryClient.invalidateQueries({ queryKey: ['fee-plans'] })
        goTo(stepIndex('fees'))
        toast.error('A fee plan has changed. Check the fees.')
      } else if (status === 403) {
        toast.error('You do not have permission to do that.')
      } else {
        toast.error('Failed to enrol child. Please try again.')
      }
    },
  })

  const next = () => {
    const here = steps[step]
    if (here === 'parent') setLookupEmail(form.parent_email)
    const e = stepErrors(here, form)
    if (Object.keys(e).length > 0) {
      setErrors(e)
      return
    }
    setReached((r) => Math.max(r, step + 1))
    goTo(step + 1)
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (uploading || mutation.isPending) return
    if (steps[step] !== 'review') {
      next()
      return
    }
    const incomplete = firstIncomplete(steps, form)
    if (incomplete) {
      goTo(stepIndex(incomplete.step), incomplete.errors)
      return
    }
    const body = toEnrolRequest(form, {
      withFees: steps.includes('fees'),
      inquiryId: inquiry && !inquiry.student_id ? inquiry.id : null,
    })
    if (body) mutation.mutate(body)
  }

  const startOver = () => {
    setForm({
      ...EMPTY_ENROL,
      fees: plansData ? defaultFeePicks(plansData.data, localToday()) : [],
    })
    setErrors({})
    setStep(0)
    setReached(0)
    setLookupEmail('')
    appliedMatch.current = null
    seededInquiry.current = null
    setResult(null)
    resetDirty()
    if (params.has('inquiry')) setParams({}, { replace: true })
  }

  const classroom = classes.find((c) => c.id === form.class_id)

  if (result) {
    return (
      <div id="enrol-done">
        <EnrolDone
          result={result}
          classLabel={classroom ? `${classroom.name} (${classroom.academic_year})` : ''}
          parentName={form.parent_name.trim()}
          fromInquiry={Boolean(inquiry)}
          canTakePayment={canFees.edit}
          canOpenParent={canParents.edit}
          onTakePayment={() => {
            useFeesStore.getState().setSearch(result.student.full_name)
            navigate('/admin/fees')
          }}
          onAnother={startOver}
        />
      </div>
    )
  }

  if (enrolledAs) {
    return <EnrolAlready studentId={enrolledAs} studentName={enrolledStudent?.full_name} />
  }

  const here = steps[step]
  const stepProps = { form, errors, set }

  return (
    <>
      <EntryPage
        title={t('enrolChild')}
        crumbs={
          inquiry
            ? [
                { label: t('inquiries'), to: '/admin/inquiries' },
                { label: inquiry.child_name, to: `/admin/inquiries/${inquiry.id}/edit` },
                { label: t('enrolChild') },
              ]
            : [{ label: t('students'), to: '/admin/students' }, { label: t('enrolChild') }]
        }
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={here === 'review' ? t('enrolSubmit') : t('enrolNext')}
        submitIcon={here === 'review' ? undefined : <ArrowRight size={16} />}
        onSubmit={handleSubmit}
        secondaryAction={
          step > 0 ? { label: t('enrolBack'), onClick: () => goTo(step - 1) } : undefined
        }
        phoneSecondary
        loading={Boolean(inquiryId) && inquiryLoading}
        sections={[]}
        aside={
          <>
            <div className="hidden xl:block">
              <EnrolStepRail
                steps={steps}
                current={step}
                reached={reached}
                onPick={(i) => goTo(i)}
                variant="rail"
              />
            </div>
            {inquiry && (
              <div className="rounded-2xl bg-wash-lavender p-4 text-sm">
                <p className="flex items-center gap-2 font-extrabold text-ink-lavender">
                  <Inbox size={16} className="shrink-0" />
                  {t('enrolFromInquiry')}
                </p>
                <p className="mt-2 font-bold text-gray-800 dark:text-gray-100">
                  {inquiry.parent_name}
                </p>
                <p className="text-gray-600 dark:text-gray-300">
                  {inquiry.child_name}, {t('ageYearsOld', { n: inquiry.child_age })}
                </p>
                {inquiry.message && (
                  <p className="mt-2 text-xs text-gray-600 dark:text-gray-300 line-clamp-4">
                    {inquiry.message}
                  </p>
                )}
                <Link
                  to={`/admin/inquiries/${inquiry.id}/edit`}
                  className="mt-3 inline-flex text-xs font-extrabold text-ink-lavender hover:underline"
                >
                  {t('enrolOpenInquiry')}
                </Link>
              </div>
            )}
          </>
        }
      >
        <div id="enrol-top" className="scroll-mt-28 space-y-5">
          <div className="xl:hidden">
            <EnrolStepRail
              steps={steps}
              current={step}
              reached={reached}
              onPick={(i) => goTo(i)}
              variant="bar"
            />
          </div>
          {here === 'child' && (
            <ChildStep
              {...stepProps}
              inquiryAge={inquiry?.child_age}
              onUploadingChange={setUploading}
            />
          )}
          {here === 'parent' && (
            <ParentStep
              {...stepProps}
              match={match}
              checked={lookupIsCurrent && looked}
              checking={lookupIsCurrent && checking}
              onCheckEmail={setLookupEmail}
            />
          )}
          {here === 'class' && (
            <ClassStep {...stepProps} classes={classes} loading={classesLoading} />
          )}
          {here === 'fees' && <FeesStep {...stepProps} plans={plans} loading={plansLoading} />}
          {here === 'review' && (
            <ReviewStep
              form={form}
              steps={steps}
              onEdit={(s) => goTo(stepIndex(s))}
              parentMatch={match}
              classroom={classroom}
              plans={plans}
              inquiryFrom={inquiry?.parent_name}
            />
          )}
        </div>
      </EntryPage>
      <DiscardDialog show={showConfirm} onConfirm={confirmDiscard} onCancel={cancelDiscard} />
    </>
  )
}
