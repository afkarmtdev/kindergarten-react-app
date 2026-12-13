import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, LayoutList, Trash2 } from 'lucide-react'
import { feePlansApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass } from '@/components/ui/styles'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { FEE_TYPE, FEE_TYPES } from '@/pages/fees/feeStatus'
import type { FeePlan, FeeType } from '@/types'

const empty = { name: '', type: 'tuition' as FeeType, amount: '', description: '' }
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** /admin/fee-plans/new and /admin/fee-plans/:id/edit */
export function FeePlanFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Fee Plan' : 'New Fee Plan')
  const t = useT()
  const can = useCan('fees')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/fee-plans'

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
    data: plan,
    isLoading,
    isError,
  } = useQuery<FeePlan>({
    queryKey: ['fee-plan', id],
    queryFn: () => feePlansApi.getById(id ?? ''),
    enabled: isEdit,
  })

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (plan && loadedFor.current !== plan.id) {
      loadedFor.current = plan.id
      setForm({
        name: plan.name,
        type: plan.type,
        amount: String(plan.amount),
        description: plan.description ?? '',
      })
      resetDirty()
    }
  }, [plan]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.name.trim()) e.name = t('required')
    const amount = Number(form.amount)
    if (!form.amount || Number.isNaN(amount) || amount <= 0) e.amount = t('required')
    return e
  }

  const toDetails = () =>
    document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const mutation = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        type: form.type,
        amount: Number(form.amount),
        description: form.description.trim() || undefined,
      }
      return id ? feePlansApi.update(id, body) : feePlansApi.create(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-plans'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['fee-plan', id] })
      toast.success(isEdit ? 'Fee plan updated' : 'Fee plan created')
      resetDirty()
      if (addAnother.current) {
        // The next plan is often the same kind of fee
        setForm((f) => ({ ...empty, type: f.type }))
        setErrors({})
        toDetails()
      } else {
        leave()
      }
    },
    onError: (err: unknown) => {
      const fieldErrs: Errors | null = parseFieldErrors(err)
      if (fieldErrs) {
        setErrors((prev) => ({ ...prev, ...fieldErrs }))
        toDetails()
        toast.error('Please fix the highlighted fields.')
      } else {
        toast.error('Failed to save fee plan. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => feePlansApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Fee plan removed')
      resetDirty()
      navigate('/admin/fee-plans')
    },
    onError: () => {
      toast.error('Failed to remove fee plan. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['fee-plans'] })
    },
  })

  const submit = (another: boolean) => {
    addAnother.current = another
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length > 0) {
      toDetails()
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
        <EmptyState icon={LayoutList} title={t('feePlanNotFound')} />
        <div className="text-center">
          <Link to="/admin/fee-plans" className="text-sm font-extrabold text-ink-peach">
            {t('backToFeePlans')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <>
      <EntryPage
        title={isEdit ? t('editFeePlan') : t('newFeePlan')}
        crumbs={[
          { label: t('fees'), to: '/admin/fees' },
          { label: t('feePlans'), to: '/admin/fee-plans' },
          { label: isEdit ? (plan?.name ?? '...') : t('newFeePlan') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createFeePlan')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'details', label: t('feePlanSection'), issues: Object.keys(errors).length },
        ]}
        aside={
          <>
            <RecordCard createdAt={plan?.created_at} modifiedAt={plan?.modified_at} />
            {isEdit && can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteFeePlan')}
              </button>
            )}
          </>
        }
      >
        <FormSection id="details" title={t('feePlanSection')} description={t('feePlanHelp')}>
          <FormField wide label={t('feePlanName')} htmlFor="name" required error={errors.name}>
            <input
              id="name"
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Monthly tuition"
              autoComplete="off"
              className={inputClass(!!errors.name)}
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
          <FormField label={t('feeAmount')} htmlFor="amount" required error={errors.amount}>
            <input
              id="amount"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              value={form.amount}
              onChange={(e) => set('amount', e.target.value)}
              placeholder="0.00"
              className={`${inputClass(!!errors.amount)} tabular-nums`}
            />
          </FormField>
          <FormField wide label={t('feeDescription')} htmlFor="description">
            <textarea
              id="description"
              rows={3}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              className={`${inputClass()} h-auto py-2.5 resize-y`}
            />
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={plan?.name}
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
