import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Quote, Trash2 } from 'lucide-react'
import { testimonialsApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { removeStorageFile } from '@/lib/storageFiles'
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
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { ImageUploadField } from '@/components/ui/entry/ImageUploadField'
import type { Testimonial } from '@/types'

/** Public bucket for parents' photos (round crop, 2 MB limit) */
const AVATAR_BUCKET = 'testimonial-avatars'

const empty = {
  parent_name: '',
  parent_role: '',
  quote: '',
  avatar_url: '',
  display_order: '0',
  is_visible: true,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  who: ['parent_name', 'parent_role', 'avatar_url'],
  quote: ['quote'],
  site: ['is_visible', 'display_order'],
}

function fromTestimonial(r: Testimonial): FormState {
  return {
    parent_name: r.parent_name,
    parent_role: r.parent_role ?? '',
    quote: r.quote,
    avatar_url: r.avatar_url ?? '',
    display_order: String(r.display_order ?? 0),
    is_visible: r.is_visible,
  }
}

/** /admin/testimonials/new and /admin/testimonials/:id/edit */
export function TestimonialFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Testimonial' : 'New Testimonial')
  const t = useT()
  const can = useCan('testimonials')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/testimonials'

  const [form, setForm] = useState<FormState>(empty)
  const [errors, setErrors] = useState<Errors>({})
  const [uploading, setUploading] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)

  const {
    data: testimonial,
    isLoading,
    isError,
  } = useQuery<Testimonial>({
    queryKey: ['testimonial', id],
    queryFn: () => testimonialsApi.getById(id ?? ''),
    enabled: isEdit,
  })
  const savedPhoto = testimonial?.avatar_url ?? ''

  const leave = () => navigate(returnTo)
  // Discarding drops a photo uploaded on this visit; the saved one stays with the quote
  const discard = () => {
    if (form.avatar_url && form.avatar_url !== savedPhoto) {
      void removeStorageFile(AVATAR_BUCKET, form.avatar_url)
    }
    leave()
  }
  const {
    isDirty,
    markDirty,
    resetDirty,
    requestClose,
    showConfirm,
    confirmDiscard,
    cancelDiscard,
  } = useDiscardGuard(discard)

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (testimonial && loadedFor.current !== testimonial.id) {
      loadedFor.current = testimonial.id
      setForm(fromTestimonial(testimonial))
      resetDirty()
    }
  }, [testimonial]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.quote.trim()) e.quote = t('required')
    if (!/^\d{1,4}$/.test(form.display_order.trim())) e.display_order = t('displayOrderInvalid')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const body = {
        parent_name: form.parent_name.trim(),
        // null clears a role or a photo that was set before
        parent_role: form.parent_role.trim() || null,
        quote: form.quote.trim(),
        avatar_url: form.avatar_url || null,
        display_order: Number(form.display_order.trim()),
        is_visible: form.is_visible,
      }
      if (id) await testimonialsApi.update(id, body)
      else await testimonialsApi.create(body)
      // The photo the quote had before, now replaced or removed
      return savedPhoto && savedPhoto !== form.avatar_url ? savedPhoto : ''
    },
    onSuccess: (replaced) => {
      if (replaced) void removeStorageFile(AVATAR_BUCKET, replaced)
      queryClient.invalidateQueries({ queryKey: ['testimonials'] })
      queryClient.invalidateQueries({ queryKey: ['testimonials-public'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['testimonial', id] })
      toast.success(isEdit ? 'Testimonial updated' : 'Testimonial added')
      resetDirty()
      if (addAnother.current) {
        setForm(empty)
        setErrors({})
        document.getElementById('who')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save testimonial. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => testimonialsApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Testimonial removed')
      resetDirty()
      navigate(returnTo)
    },
    onError: () => {
      toast.error('Failed to remove testimonial. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['testimonials'] })
      queryClient.invalidateQueries({ queryKey: ['testimonials-public'] })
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
        <EmptyState icon={Quote} title={t('testimonialNotFound')} />
        <div className="text-center">
          <Link to="/admin/testimonials" className="text-sm font-extrabold text-ink-peach">
            {t('backToTestimonials')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length

  return (
    <>
      <EntryPage
        title={isEdit ? t('editTestimonial') : t('newTestimonial')}
        crumbs={[
          { label: t('testimonials'), to: '/admin/testimonials' },
          { label: isEdit ? (testimonial?.parent_name ?? '...') : t('newTestimonial') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={isEdit ? t('entrySaveChanges') : t('testimonialCreate')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'who', label: t('testimonialWhoSection'), issues: issues('who') },
          { id: 'quote', label: t('testimonialQuote'), issues: issues('quote') },
          { id: 'site', label: t('testimonialSiteSection'), issues: issues('site') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={testimonial?.created_at}
              modifiedAt={testimonial?.modified_at}
              rows={
                testimonial
                  ? [
                      {
                        label: t('status'),
                        value: testimonial.is_visible ? (
                          <StatusChip tone="mint">{t('visibilityShown')}</StatusChip>
                        ) : (
                          <StatusChip tone="gray">{t('visibilityHidden')}</StatusChip>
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
                {t('testimonialDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="who"
          title={t('testimonialWhoSection')}
          description={t('testimonialWhoHelp')}
        >
          <FormField
            label={t('testimonialName')}
            htmlFor="parent_name"
            required
            error={errors.parent_name}
          >
            <input
              id="parent_name"
              type="text"
              value={form.parent_name}
              maxLength={200}
              onChange={(e) => set('parent_name', e.target.value)}
              placeholder="Puan Siti Rahimah"
              autoComplete="off"
              className={inputClass(!!errors.parent_name)}
            />
          </FormField>
          <FormField label={t('testimonialRole')} htmlFor="parent_role" error={errors.parent_role}>
            <input
              id="parent_role"
              type="text"
              value={form.parent_role}
              maxLength={200}
              onChange={(e) => set('parent_role', e.target.value)}
              placeholder="Parent of Aisyah, Sunflower Class"
              autoComplete="off"
              className={inputClass(!!errors.parent_role)}
            />
          </FormField>
          <ImageUploadField
            bucket={AVATAR_BUCKET}
            shape="round"
            value={form.avatar_url}
            savedUrl={savedPhoto}
            onChange={(url) => set('avatar_url', url)}
            onUploadingChange={setUploading}
            help={t('testimonialPhotoHelp')}
          />
        </FormSection>

        <FormSection
          id="quote"
          title={t('testimonialQuote')}
          description={t('testimonialQuoteHelp')}
        >
          <FormField
            wide
            label={t('testimonialQuote')}
            htmlFor="quote"
            required
            error={errors.quote}
          >
            <textarea
              id="quote"
              rows={5}
              maxLength={2000}
              value={form.quote}
              onChange={(e) => set('quote', e.target.value)}
              placeholder="The teachers are incredibly dedicated..."
              className={`${inputClass(!!errors.quote)} h-auto py-2.5 resize-y`}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="site"
          title={t('testimonialSiteSection')}
          description={t('testimonialSiteHelp')}
        >
          <FormField label={t('testimonialVisible')}>
            <SegmentedControl
              label={t('testimonialVisible')}
              options={[
                { value: 'shown', label: t('visibilityShown') },
                { value: 'hidden', label: t('visibilityHidden') },
              ]}
              value={form.is_visible ? 'shown' : 'hidden'}
              onChange={(v) => set('is_visible', v === 'shown')}
            />
          </FormField>
          <FormField
            label={t('testimonialOrder')}
            htmlFor="display_order"
            error={errors.display_order}
          >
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
        itemName={testimonial?.parent_name}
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
