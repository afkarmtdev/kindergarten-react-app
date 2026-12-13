import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Megaphone, Trash2, X } from 'lucide-react'
import { announcementsApi } from '@/lib/api'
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
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY,
  isAnnouncementExpired,
  type AnnouncementCategory,
} from '@/pages/announcements/announcementMeta'
import type { Announcement } from '@/types'

const empty = {
  title: '',
  body: '',
  category: 'general' as AnnouncementCategory,
  is_pinned: false,
  expires_at: '',
  image_url: '',
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** Public bucket for announcement banners (16:9 JPEGs, cropped and compressed before upload) */
const BANNER_BUCKET = 'announcement-banners'

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  message: ['title', 'body'],
  show: ['category', 'is_pinned', 'expires_at'],
  banner: ['image_url'],
}

function fromAnnouncement(a: Announcement): FormState {
  return {
    title: a.title,
    body: a.body,
    category: a.category,
    is_pinned: a.is_pinned,
    expires_at: a.expires_at ?? '',
    image_url: a.image_url ?? '',
  }
}

/** /admin/announcements/new and /admin/announcements/:id/edit */
export function AnnouncementFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Announcement' : 'New Announcement')
  const t = useT()
  const can = useCan('announcements')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/announcements'

  const [form, setForm] = useState<FormState>(empty)
  const [errors, setErrors] = useState<Errors>({})
  const [uploading, setUploading] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)

  const {
    data: announcement,
    isLoading,
    isError,
  } = useQuery<Announcement>({
    queryKey: ['announcement', id],
    queryFn: () => announcementsApi.getById(id ?? ''),
    enabled: isEdit,
  })
  const savedBanner = announcement?.image_url ?? ''

  const leave = () => navigate(returnTo)
  // Discarding drops a banner uploaded on this visit; the saved one stays with the post
  const discard = () => {
    if (form.image_url && form.image_url !== savedBanner)
      void removeStorageFile(BANNER_BUCKET, form.image_url)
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
    if (announcement && loadedFor.current !== announcement.id) {
      loadedFor.current = announcement.id
      setForm(fromAnnouncement(announcement))
      resetDirty()
    }
  }, [announcement]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.title.trim()) e.title = t('required')
    if (!form.body.trim()) e.body = t('required')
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
        title: form.title.trim(),
        body: form.body.trim(),
        category: form.category,
        is_pinned: form.is_pinned,
        // null clears a banner or an end date that was set before
        image_url: form.image_url || null,
        expires_at: form.expires_at || null,
      }
      if (id) await announcementsApi.update(id, body)
      else await announcementsApi.create(body)
      // The banner the post had before, now replaced or removed
      return savedBanner && savedBanner !== form.image_url ? savedBanner : ''
    },
    onSuccess: (replaced) => {
      if (replaced) void removeStorageFile(BANNER_BUCKET, replaced)
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['announcements-public'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['announcement', id] })
      toast.success(isEdit ? 'Announcement updated' : 'Announcement posted')
      resetDirty()
      if (addAnother.current) {
        setForm(empty)
        setErrors({})
        document.getElementById('message')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save announcement. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => announcementsApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Announcement removed')
      resetDirty()
      navigate(returnTo)
    },
    onError: () => {
      toast.error('Failed to remove announcement. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] })
      queryClient.invalidateQueries({ queryKey: ['announcements-public'] })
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
        <EmptyState icon={Megaphone} title={t('announcementNotFound')} />
        <div className="text-center">
          <Link to="/admin/announcements" className="text-sm font-extrabold text-ink-peach">
            {t('backToAnnouncements')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const area = (invalid = false) => `${inputClass(invalid)} h-auto py-2.5 resize-y`
  const expired = announcement ? isAnnouncementExpired(announcement.expires_at) : false

  return (
    <>
      <EntryPage
        title={isEdit ? t('editAnnouncement') : t('newAnnouncement')}
        crumbs={[
          { label: t('announcements'), to: '/admin/announcements' },
          { label: isEdit ? (announcement?.title ?? '...') : t('newAnnouncement') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={isEdit ? t('entrySaveChanges') : t('announcementPostCreate')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'message', label: t('announcementBody'), issues: issues('message') },
          { id: 'show', label: t('announcementShowSection'), issues: issues('show') },
          { id: 'banner', label: t('announcementBannerSection'), issues: issues('banner') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={announcement?.created_at}
              modifiedAt={announcement?.modified_at}
              rows={
                announcement
                  ? [
                      {
                        label: t('status'),
                        value: expired ? (
                          <StatusChip tone="gray">{t('expiredBadge')}</StatusChip>
                        ) : (
                          <StatusChip tone="mint">{t('announcementLive')}</StatusChip>
                        ),
                      },
                      ...(announcement.is_pinned ? [{ label: t('pinned'), value: t('yes') }] : []),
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
                {t('announcementDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="message"
          title={t('announcementBody')}
          description={t('announcementMessageHelp')}
        >
          <FormField
            wide
            label={t('announcementTitle')}
            htmlFor="title"
            required
            error={errors.title}
          >
            <input
              id="title"
              type="text"
              value={form.title}
              maxLength={200}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Sports Day 2026"
              autoComplete="off"
              className={inputClass(!!errors.title)}
            />
          </FormField>
          <FormField wide label={t('announcementBody')} htmlFor="body" required error={errors.body}>
            <textarea
              id="body"
              rows={6}
              maxLength={5000}
              value={form.body}
              onChange={(e) => set('body', e.target.value)}
              placeholder="Please join us for..."
              className={area(!!errors.body)}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="show"
          title={t('announcementShowSection')}
          description={t('announcementShowHelp')}
        >
          <FormField wide label={t('category')}>
            <SegmentedControl
              label={t('category')}
              options={ANNOUNCEMENT_CATEGORIES.map((c) => ({
                value: c,
                label: t(ANNOUNCEMENT_CATEGORY[c].label),
              }))}
              value={form.category}
              onChange={(v) => {
                const next = ANNOUNCEMENT_CATEGORIES.find((c) => c === v)
                if (next) set('category', next)
              }}
            />
          </FormField>
          <FormField label={t('pinned')}>
            <SegmentedControl
              label={t('pinned')}
              options={[
                { value: 'no', label: t('announcementPinNo') },
                { value: 'yes', label: t('announcementPinYes') },
              ]}
              value={form.is_pinned ? 'yes' : 'no'}
              onChange={(v) => set('is_pinned', v === 'yes')}
            />
          </FormField>
          <FormField
            label={t('announcementEndDate')}
            htmlFor="expires_at"
            error={errors.expires_at}
            help={t('announcementEndDateHelp')}
          >
            <div className="flex gap-2">
              <input
                id="expires_at"
                type="date"
                value={form.expires_at}
                onChange={(e) => set('expires_at', e.target.value)}
                className={`${inputClass(!!errors.expires_at)} dark:[color-scheme:dark]`}
              />
              {form.expires_at && (
                <button
                  type="button"
                  onClick={() => set('expires_at', '')}
                  title={t('announcementClearEnd')}
                  aria-label={t('announcementClearEnd')}
                  className="shrink-0 w-10 h-10 inline-flex items-center justify-center rounded-xl border-2 border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </FormField>
        </FormSection>

        <FormSection
          id="banner"
          title={t('announcementBannerSection')}
          description={t('announcementBannerHelp')}
        >
          <ImageUploadField
            bucket={BANNER_BUCKET}
            shape="banner"
            value={form.image_url}
            savedUrl={savedBanner}
            onChange={(url) => set('image_url', url)}
            onUploadingChange={setUploading}
            uploadLabel={t('uploadBanner')}
            changeLabel={t('changeBanner')}
            removeLabel={t('announcementRemoveBanner')}
          />
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={announcement?.title}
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
