import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, Trash2, Wallet } from 'lucide-react'
import { feesApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass } from '@/components/ui/styles'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { StudentSearchPicker } from '@/components/ui/entry/StudentSearchPicker'
import { formatRM } from '@/pages/fees/constants'
import { FEE_STATUS, FEE_TYPE, FEE_TYPES, feeBalance } from '@/pages/fees/feeStatus'
import type { FeeRecord, FeeType } from '@/types'

const empty = {
  student_id: '',
  type: 'tuition' as FeeType,
  description: '',
  due_date: '',
  amount_owed: '',
  discount_amount: '',
  discount_reason: '',
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** The student a new record is for, as shown on the picked-student card */
interface PickedStudent {
  full_name: string
  class_name?: string | null
  photo_url?: string | null
}

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  student: ['student_id'],
  details: ['type', 'description', 'due_date'],
  amount: ['amount_owed', 'discount_amount', 'discount_reason'],
}

function fromRecord(r: FeeRecord): FormState {
  return {
    student_id: r.student_id,
    type: r.type,
    description: r.description,
    due_date: r.due_date ?? '',
    amount_owed: String(r.amount_owed),
    discount_amount: Number(r.discount_amount) > 0 ? String(r.discount_amount) : '',
    discount_reason: r.discount_reason ?? '',
  }
}

/** /admin/fees/new and /admin/fees/:id/edit */
export function FeeFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Fee' : 'New Fee')
  const t = useT()
  const can = useCan('fees')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/fees'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [picked, setPicked] = useState<PickedStudent | null>(null)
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
    data: record,
    isLoading,
    isError,
  } = useQuery<FeeRecord>({
    queryKey: ['fee', id],
    queryFn: () => feesApi.getById(id ?? ''),
    enabled: isEdit,
  })

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (record && loadedFor.current !== record.id) {
      loadedFor.current = record.id
      setForm(fromRecord(record))
      resetDirty()
    }
  }, [record]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const owed = Number(form.amount_owed)
  const discount = Number(form.discount_amount) || 0

  const validate = (): Errors => {
    const e: Errors = {}
    if (!isEdit && !form.student_id) e.student_id = t('required')
    if (!form.description.trim()) e.description = t('required')
    if (!form.amount_owed || Number.isNaN(owed) || owed <= 0) e.amount_owed = t('required')
    if (discount < 0 || (owed > 0 && discount > owed)) e.discount_amount = t('feeDiscountTooBig')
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
        type: form.type,
        description: form.description.trim(),
        amount_owed: owed,
        discount_amount: discount,
        discount_reason: discount > 0 ? form.discount_reason.trim() || undefined : undefined,
        due_date: form.due_date || undefined,
      }
      return id
        ? feesApi.update(id, body)
        : feesApi.create({ ...body, student_id: form.student_id })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fees'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['fee', id] })
      toast.success(isEdit ? 'Fee record updated' : 'Fee record created')
      resetDirty()
      if (addAnother.current) {
        // The same fee usually goes to another student next
        setForm((f) => ({ ...f, student_id: '' }))
        setPicked(null)
        setErrors({})
        document.getElementById('student')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save fee record. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => feesApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Fee record removed')
      resetDirty()
      navigate('/admin/fees')
    },
    onError: () => {
      toast.error('Failed to remove fee record. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['fees'] })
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
        <EmptyState icon={Wallet} title={t('feeNotFound')} />
        <div className="text-center">
          <Link to="/admin/fees" className="text-sm font-extrabold text-ink-peach">
            {t('backToFees')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const student: PickedStudent | null = isEdit ? (record?.students ?? null) : picked
  const payable = Math.max(0, (owed || 0) - discount)
  const status = record ? FEE_STATUS[record.status] : null

  return (
    <>
      <EntryPage
        title={isEdit ? t('editFeeRecord') : t('newFee')}
        crumbs={[
          { label: t('fees'), to: '/admin/fees' },
          { label: isEdit ? (record?.description ?? '...') : t('newFee') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createFee')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'student', label: t('feeStudent'), issues: issues('student') },
          { id: 'details', label: t('feeDetailsSection'), issues: issues('details') },
          { id: 'amount', label: t('feeAmountSection'), issues: issues('amount') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={record?.created_at}
              modifiedAt={record?.modified_at}
              rows={
                record && status
                  ? [
                      {
                        label: t('feeStatus'),
                        value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                      },
                      { label: t('feePaid'), value: formatRM(record.amount_paid) },
                      { label: t('feeBalance'), value: formatRM(feeBalance(record)) },
                      ...(record.receipt_number
                        ? [{ label: t('feeReceiptNo'), value: record.receipt_number }]
                        : []),
                    ]
                  : []
              }
            />
            {isEdit && can.delete && record?.status === 'unpaid' && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteFee')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="student"
          title={t('feeStudent')}
          description={t(isEdit ? 'feeStudentFixedHelp' : 'feeStudentHelp')}
        >
          <div className="sm:col-span-2">
            {student ? (
              <div className="flex items-center gap-3 rounded-xl border-2 border-gray-200 dark:border-gray-800 px-3.5 py-3">
                <div className="flex-1 min-w-0">
                  <AvatarCell
                    name={student.full_name}
                    photoUrl={student.photo_url}
                    subtitle={student.class_name ?? '-'}
                  />
                </div>
                {!isEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(null)
                      set('student_id', '')
                    }}
                    className="shrink-0 text-xs font-extrabold text-ink-peach hover:underline"
                  >
                    {t('feeChangeStudent')}
                  </button>
                )}
              </div>
            ) : (
              !isEdit && (
                <StudentSearchPicker
                  label={t('selectStudent')}
                  required
                  error={errors.student_id}
                  onPick={(s) => {
                    setPicked({
                      full_name: s.full_name,
                      class_name: s.class_name,
                      photo_url: s.photo_url,
                    })
                    set('student_id', s.id)
                  }}
                />
              )
            )}
          </div>
        </FormSection>

        <FormSection id="details" title={t('feeDetailsSection')} description={t('feeDetailsHelp')}>
          <FormField
            wide
            label={t('feeDesc')}
            htmlFor="description"
            required
            error={errors.description}
          >
            <input
              id="description"
              type="text"
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="January 2027 tuition"
              autoComplete="off"
              className={inputClass(!!errors.description)}
            />
          </FormField>
          <FormField label={t('feeType')} htmlFor="type">
            <div className="relative">
              <select
                id="type"
                value={form.type}
                onChange={(e) => {
                  const next = FEE_TYPES.find((ft) => ft === e.target.value)
                  if (next) set('type', next)
                }}
                className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
              >
                {FEE_TYPES.map((ft) => (
                  <option key={ft} value={ft}>
                    {t(FEE_TYPE[ft].label)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
          <FormField label={t('feeDueDate')} htmlFor="due_date" help={t('feeDueDateHelp')}>
            <input
              id="due_date"
              type="date"
              value={form.due_date}
              onChange={(e) => set('due_date', e.target.value)}
              className={`${inputClass()} dark:[color-scheme:dark]`}
            />
          </FormField>
        </FormSection>

        <FormSection id="amount" title={t('feeAmountSection')} description={t('feeAmountHelp')}>
          <FormField
            label={t('feeAmount')}
            htmlFor="amount_owed"
            required
            error={errors.amount_owed}
          >
            <input
              id="amount_owed"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.amount_owed}
              onChange={(e) => set('amount_owed', e.target.value)}
              placeholder="0.00"
              className={`${inputClass(!!errors.amount_owed)} tabular-nums`}
            />
          </FormField>
          <FormField
            label={t('discountAmount')}
            htmlFor="discount_amount"
            error={errors.discount_amount}
          >
            <input
              id="discount_amount"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.discount_amount}
              onChange={(e) => set('discount_amount', e.target.value)}
              placeholder="0.00"
              className={`${inputClass(!!errors.discount_amount)} tabular-nums`}
            />
          </FormField>
          {discount > 0 && (
            <FormField wide label={t('discountReason')} htmlFor="discount_reason">
              <input
                id="discount_reason"
                type="text"
                value={form.discount_reason}
                onChange={(e) => set('discount_reason', e.target.value)}
                placeholder="Sibling discount"
                autoComplete="off"
                className={inputClass()}
              />
            </FormField>
          )}
          <div className="sm:col-span-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-wash-butter px-4 py-3">
            <span className="text-sm font-bold text-ink-butter">
              {t(owed > 0 && discount >= owed ? 'feeWillBeWaived' : 'feeToPay')}
            </span>
            <span className="font-fun font-bold text-xl tabular-nums text-ink-butter">
              {formatRM(payable)}
            </span>
          </div>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={record?.description}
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
