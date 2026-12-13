import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Camera, Trash2 } from 'lucide-react'
import { galleryApi } from '@/lib/api'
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
import type { GalleryItem } from '@/types'

/** Public bucket for website gallery photos (4:3 crop) */
const GALLERY_BUCKET = 'gallery-photos'

const empty = {
  photo_url: '',
  caption: '',
  display_order: '0',
  is_visible: true,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  photo: ['photo_url'],
  caption: ['caption'],
  site: ['is_visible', 'display_order'],
}

function fromItem(r: GalleryItem): FormState {
  return {
    photo_url: r.photo_url,
    caption: r.caption ?? '',
    display_order: String(r.display_order ?? 0),
    is_visible: r.is_visible,
  }
}

/** /admin/gallery/new and /admin/gallery/:id/edit */
export function GalleryFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Photo' : 'New Photo')
  const t = useT()
  const can = useCan('gallery')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/gallery'

  const [form, setForm] = useState<FormState>(empty)
  const [errors, setErrors] = useState<Errors>({})
  const [uploading, setUploading] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)

  const {
    data: item,
    isLoading,
    isError,
  } = useQuery<GalleryItem>({
    queryKey: ['gallery-item', id],
    queryFn: () => galleryApi.getById(id ?? ''),
    enabled: isEdit,
  })
  const savedPhoto = item?.photo_url ?? ''

  const leave = () => navigate(returnTo)
  // Discarding drops a photo uploaded on this visit; the saved one stays with the record
  const discard = () => {
    if (form.photo_url && form.photo_url !== savedPhoto) {
      void removeStorageFile(GALLERY_BUCKET, form.photo_url)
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
    if (item && loadedFor.current !== item.id) {
      loadedFor.current = item.id
      setForm(fromItem(item))
      resetDirty()
    }
  }, [item]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.photo_url) e.photo_url = t('galleryPhotoRequired')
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
        photo_url: form.photo_url,
        // null clears a caption that was set before
        caption: form.caption.trim() || null,
        display_order: Number(form.display_order.trim()),
        is_visible: form.is_visible,
      }
      if (id) await galleryApi.update(id, body)
      else await galleryApi.create(body)
      // The photo the record had before, now replaced
      return savedPhoto && savedPhoto !== form.photo_url ? savedPhoto : ''
    },
    onSuccess: (replaced) => {
      if (replaced) void removeStorageFile(GALLERY_BUCKET, replaced)
      queryClient.invalidateQueries({ queryKey: ['gallery'] })
      queryClient.invalidateQueries({ queryKey: ['gallery-public'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['gallery-item', id] })
      toast.success(isEdit ? 'Photo updated' : 'Photo added')
      resetDirty()
      if (addAnother.current) {
        setForm(empty)
        setErrors({})
        document.getElementById('photo')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save photo. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => galleryApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Photo removed')
      resetDirty()
      navigate(returnTo)
    },
    onError: () => {
      toast.error('Failed to remove photo. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery'] })
      queryClient.invalidateQueries({ queryKey: ['gallery-public'] })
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
        <EmptyState icon={Camera} title={t('galleryNotFound')} />
        <div className="text-center">
          <Link to="/admin/gallery" className="text-sm font-extrabold text-ink-peach">
            {t('backToGallery')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length

  return (
    <>
      <EntryPage
        title={isEdit ? t('editPhoto') : t('newPhoto')}
        crumbs={[
          { label: t('gallery'), to: '/admin/gallery' },
          { label: isEdit ? item?.caption || t('photo') : t('newPhoto') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={isEdit ? t('entrySaveChanges') : t('addPhoto')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'photo', label: t('photo'), issues: issues('photo') },
          { id: 'caption', label: t('galleryCaption'), issues: issues('caption') },
          { id: 'site', label: t('gallerySiteSection'), issues: issues('site') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={item?.created_at}
              modifiedAt={item?.modified_at}
              rows={
                item
                  ? [
                      {
                        label: t('status'),
                        value: item.is_visible ? (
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
                {t('galleryDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection id="photo" title={t('photo')} description={t('galleryPhotoHelp')}>
          <FormField wide label={t('photo')} required error={errors.photo_url}>
            <ImageUploadField
              bucket={GALLERY_BUCKET}
              shape="landscape"
              value={form.photo_url}
              savedUrl={savedPhoto}
              onChange={(url) => set('photo_url', url)}
              onUploadingChange={setUploading}
              removable={false}
              invalid={!!errors.photo_url}
            />
          </FormField>
        </FormSection>

        <FormSection id="caption" title={t('galleryCaption')} description={t('galleryCaptionHelp')}>
          <FormField wide label={t('galleryCaption')} htmlFor="caption" error={errors.caption}>
            <textarea
              id="caption"
              rows={2}
              maxLength={300}
              value={form.caption}
              onChange={(e) => set('caption', e.target.value)}
              placeholder="Sports day 2026: the sack race"
              className={`${inputClass(!!errors.caption)} h-auto py-2.5 resize-y`}
            />
          </FormField>
        </FormSection>

        <FormSection id="site" title={t('gallerySiteSection')} description={t('gallerySiteHelp')}>
          <FormField label={t('galleryVisible')}>
            <SegmentedControl
              label={t('galleryVisible')}
              options={[
                { value: 'shown', label: t('visibilityShown') },
                { value: 'hidden', label: t('visibilityHidden') },
              ]}
              value={form.is_visible ? 'shown' : 'hidden'}
              onChange={(v) => set('is_visible', v === 'shown')}
            />
          </FormField>
          <FormField label={t('galleryOrder')} htmlFor="display_order" error={errors.display_order}>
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
        itemName={item?.caption || undefined}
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
