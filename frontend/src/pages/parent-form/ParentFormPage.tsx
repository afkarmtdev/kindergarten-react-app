import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Trash2, Users } from 'lucide-react'
import { parentsApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { GeneratePortalAccessModal } from '@/components/admin/GeneratePortalAccessModal'
import type { Parent, ParentChild } from '@/types'
import { ParentChildrenField } from './components/ParentChildrenField'
import { ParentPortalSection } from './components/ParentPortalSection'
import { diffChildLinks } from './parentLinks'

const empty = { full_name: '', phone: '', email: '' }
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** True when the API refused the save because another parent has the email. */
function isEmailTaken(err: unknown) {
  const res = (err as { response?: { status?: number; data?: { field?: string } } })?.response
  return res?.status === 409 && res.data?.field === 'email'
}

/** /admin/parents/new and /admin/parents/:id/edit */
export function ParentFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Parent' : 'New Parent')
  const t = useT()
  const can = useCan('parents')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/parents'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [children, setChildren] = useState<ParentChild[]>([])
  const [errors, setErrors] = useState<Errors>({})
  const [showDelete, setShowDelete] = useState(false)
  const [showPortal, setShowPortal] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)
  // The children the record was loaded with; saving sends only what changed since
  const savedChildren = useRef<ParentChild[]>([])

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
    data: parent,
    isLoading,
    isError,
  } = useQuery<Parent>({
    queryKey: ['parent', id],
    queryFn: () => parentsApi.getById(id ?? ''),
    enabled: isEdit,
  })

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (parent && loadedFor.current !== parent.id) {
      loadedFor.current = parent.id
      setForm({ full_name: parent.full_name, phone: parent.phone, email: parent.email ?? '' })
      savedChildren.current = parent.children ?? []
      setChildren(parent.children ?? [])
      resetDirty()
    }
  }, [parent]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.full_name.trim()) e.full_name = t('required')
    if (!form.phone.trim()) e.phone = t('required')
    if (form.email.trim() && !/\S+@\S+\.\S+/.test(form.email)) e.email = t('invalidEmail')
    return e
  }

  const toDetails = () =>
    document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
      }
      const saved = id ? await parentsApi.update(id, body) : await parentsApi.create(body)
      // The record is saved from here on; a failed link must not look like a failed save
      const changes = diffChildLinks(savedChildren.current, children)
      try {
        for (const studentId of changes.unlink) await parentsApi.unlinkStudent(saved.id, studentId)
        for (const link of changes.link) {
          await parentsApi.linkStudent(saved.id, link.studentId, link.relationship)
        }
        return { linked: true }
      } catch {
        return { linked: false }
      }
    },
    onSuccess: ({ linked }) => {
      queryClient.invalidateQueries({ queryKey: ['parents'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['parent', id] })
      // Students show their parent, and the profile reads the parent for portal access
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['student'] })
      queryClient.invalidateQueries({ queryKey: ['parent-by-student'] })
      if (linked) toast.success(isEdit ? 'Parent updated' : 'Parent added')
      else toast.error('Parent saved, but the children could not be updated. Open it and retry.')
      resetDirty()
      if (addAnother.current && linked) {
        setForm({ ...empty })
        setChildren([])
        setErrors({})
        toDetails()
      } else {
        leave()
      }
    },
    onError: (err: unknown) => {
      const fieldErrs: Errors | null = isEmailTaken(err)
        ? { email: t('parentEmailTaken') }
        : parseFieldErrors(err)
      if (fieldErrs) {
        setErrors((prev) => ({ ...prev, ...fieldErrs }))
        toDetails()
        toast.error('Please fix the highlighted fields.')
      } else {
        toast.error('Failed to save parent. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => parentsApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Parent removed')
      resetDirty()
      navigate('/admin/parents')
    },
    onError: () => {
      toast.error('Failed to remove parent. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['parents'] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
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
        <EmptyState icon={Users} title={t('parentNotFound')} />
        <div className="text-center">
          <Link to="/admin/parents" className="text-sm font-extrabold text-ink-peach">
            {t('backToParents')}
          </Link>
        </div>
      </div>
    )
  }

  const hasPortal = Boolean(parent?.access_code)

  return (
    <>
      <EntryPage
        title={isEdit ? t('editParent') : t('newParent')}
        crumbs={[
          { label: t('parents'), to: '/admin/parents' },
          { label: isEdit ? (parent?.full_name ?? '...') : t('newParent') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createParent')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          {
            id: 'details',
            label: t('parentDetailsSection'),
            issues: Object.keys(errors).length,
          },
          { id: 'children', label: t('colChildren') },
          ...(isEdit ? [{ id: 'portal', label: t('parentPortalSection') }] : []),
        ]}
        aside={
          <>
            <RecordCard
              createdAt={parent?.created_at}
              modifiedAt={parent?.modified_at}
              rows={
                parent
                  ? [
                      {
                        label: t('colPortal'),
                        value: (
                          <StatusChip tone={hasPortal ? 'mint' : 'gray'}>
                            {t(hasPortal ? 'portalIssued' : 'portalNone')}
                          </StatusChip>
                        ),
                      },
                    ]
                  : []
              }
            />
            {isEdit && can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteParent')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="details"
          title={t('parentDetailsSection')}
          description={t('parentDetailsHelp')}
        >
          <FormField
            wide
            label={t('fullName')}
            htmlFor="full_name"
            required
            error={errors.full_name}
          >
            <input
              id="full_name"
              type="text"
              value={form.full_name}
              onChange={(e) => set('full_name', e.target.value)}
              placeholder="Aminah binti Yusof"
              autoComplete="off"
              className={inputClass(!!errors.full_name)}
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
          <FormField
            label={t('emailAddress')}
            htmlFor="email"
            error={errors.email}
            help={t('parentEmailHelp')}
          >
            <input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              placeholder="parent@email.com"
              autoComplete="off"
              className={inputClass(!!errors.email)}
            />
          </FormField>
        </FormSection>

        <FormSection id="children" title={t('colChildren')} description={t('parentChildrenHelp')}>
          <ParentChildrenField
            value={children}
            onChange={(next) => {
              setChildren(next)
              markDirty()
            }}
          />
        </FormSection>

        {isEdit && id && parent && (
          <FormSection
            id="portal"
            title={t('parentPortalSection')}
            description={t('parentPortalHelp')}
          >
            <ParentPortalSection
              parentId={id}
              accessCode={parent.access_code}
              onManage={() => setShowPortal(true)}
            />
          </FormSection>
        )}
      </EntryPage>

      {showPortal && id && parent && (
        <GeneratePortalAccessModal
          parentId={id}
          parentName={parent.full_name}
          existingCode={parent.access_code}
          onClose={() => {
            setShowPortal(false)
            queryClient.invalidateQueries({ queryKey: ['parent', id] })
            queryClient.invalidateQueries({ queryKey: ['parents'] })
            queryClient.invalidateQueries({ queryKey: ['parent-sessions', id] })
          }}
        />
      )}
      <DeleteDialog
        show={showDelete}
        itemName={parent?.full_name}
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
