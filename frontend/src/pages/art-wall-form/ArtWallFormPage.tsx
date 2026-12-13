import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Palette, Trash2 } from 'lucide-react'
import { artWallApi, studentsApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { removeStorageFile } from '@/lib/storageFiles'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { useCan } from '@/hooks/useAccess'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { eyebrow, inputClass } from '@/components/ui/styles'
import { AvatarCell } from '@/components/ui/data-table/AvatarCell'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { ImageUploadField } from '@/components/ui/entry/ImageUploadField'
import { StudentSearchPicker } from '@/components/ui/entry/StudentSearchPicker'
import type { ArtWallItem, Student } from '@/types'
import { ArtworkWallPreview } from './components/ArtworkWallPreview'

/** Public bucket for artwork photos (square crop) */
const ARTWORK_BUCKET = 'artwork-photos'

const today = () => new Date().toLocaleDateString('en-CA')

const empty = {
  photo_url: '',
  caption: '',
  student_id: '',
  artwork_date: '',
  display_order: '0',
  is_visible: true,
  tilt_mode: 'auto' as 'auto' | 'manual',
  tilt: 0,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** The artist as the form shows it */
type Artist = { name: string; photoUrl?: string | null; subtitle?: string }

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  artwork: ['photo_url'],
  about: ['caption', 'student_id', 'artwork_date'],
  wall: ['is_visible', 'display_order', 'tilt_mode', 'tilt'],
}

function fromItem(r: ArtWallItem): FormState {
  return {
    photo_url: r.photo_url,
    caption: r.caption ?? '',
    student_id: r.student_id ?? '',
    artwork_date: r.artwork_date ?? '',
    display_order: String(r.display_order ?? 0),
    is_visible: r.is_visible,
    tilt_mode: r.tilt_angle === null ? 'auto' : 'manual',
    tilt: r.tilt_angle ?? 0,
  }
}

function fromStudent(s: Pick<Student, 'full_name' | 'photo_url' | 'class_name'>): Artist {
  return { name: s.full_name, photoUrl: s.photo_url, subtitle: s.class_name ?? undefined }
}

/** /admin/art-wall/new (optionally ?student=<id>) and /admin/art-wall/:id/edit */
export function ArtWallFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Artwork' : 'New Artwork')
  const t = useT()
  const can = useCan('art_wall')
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/art-wall'
  // Artwork added from a student profile arrives with the artist chosen
  const presetStudentId = isEdit ? null : params.get('student')
  const startForm = { ...empty, student_id: presetStudentId ?? '' }

  const [form, setForm] = useState<FormState>(startForm)
  const [errors, setErrors] = useState<Errors>({})
  const [uploading, setUploading] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  // The artist picked on this visit; artistTouched once the stored or preset one is changed
  const [picked, setPicked] = useState<Artist | null>(null)
  const [artistTouched, setArtistTouched] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)

  const {
    data: item,
    isLoading,
    isError,
  } = useQuery<ArtWallItem>({
    queryKey: ['art-wall-item', id],
    queryFn: () => artWallApi.getById(id ?? ''),
    enabled: isEdit,
  })
  const savedPhoto = item?.photo_url ?? ''

  const { data: presetStudent } = useQuery<Student>({
    queryKey: ['student', presetStudentId],
    queryFn: () => studentsApi.getById(presetStudentId ?? ''),
    enabled: !!presetStudentId,
  })

  const leave = () => navigate(returnTo)
  // Discarding drops a photo uploaded on this visit; the saved one stays with the record
  const discard = () => {
    if (form.photo_url && form.photo_url !== savedPhoto) {
      void removeStorageFile(ARTWORK_BUCKET, form.photo_url)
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
    if (!form.photo_url) e.photo_url = t('artPhotoRequired')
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
      const body: Record<string, unknown> = {
        photo_url: form.photo_url,
        // null clears a caption, a date or a hand-set tilt that was there before
        caption: form.caption.trim() || null,
        artwork_date: form.artwork_date || null,
        display_order: Number(form.display_order.trim()),
        is_visible: form.is_visible,
        tilt_angle: form.tilt_mode === 'auto' ? null : form.tilt,
      }
      // The artist is sent only when chosen here, so an edit keeps a stored name whose
      // student record has gone. The API copies the name from the student
      if (isEdit ? artistTouched : form.student_id) body.student_id = form.student_id || null
      if (id) await artWallApi.update(id, body)
      else await artWallApi.create(body)
      // The photo the record had before, now replaced
      return savedPhoto && savedPhoto !== form.photo_url ? savedPhoto : ''
    },
    onSuccess: (replaced) => {
      if (replaced) void removeStorageFile(ARTWORK_BUCKET, replaced)
      queryClient.invalidateQueries({ queryKey: ['art-wall'] })
      queryClient.invalidateQueries({ queryKey: ['art-wall-public'] })
      queryClient.invalidateQueries({ queryKey: ['art-wall-student'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['art-wall-item', id] })
      toast.success(isEdit ? 'Artwork updated' : 'Artwork added')
      resetDirty()
      if (addAnother.current) {
        setForm(startForm)
        setPicked(null)
        setArtistTouched(false)
        setErrors({})
        document.getElementById('artwork')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save artwork. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => artWallApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Artwork removed')
      resetDirty()
      navigate(returnTo)
    },
    onError: () => {
      toast.error('Failed to remove artwork. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['art-wall'] })
      queryClient.invalidateQueries({ queryKey: ['art-wall-public'] })
      queryClient.invalidateQueries({ queryKey: ['art-wall-student'] })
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
        <EmptyState icon={Palette} title={t('artNotFound')} />
        <div className="text-center">
          <Link to="/admin/art-wall" className="text-sm font-extrabold text-ink-peach">
            {t('backToArtWall')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length

  // Picked here, else the one the profile sent along, else the one stored on the record
  const storedArtist: Artist | null = item?.student_name
    ? {
        name: item.student_name,
        subtitle: item.student_id ? undefined : t('artFormerStudent'),
      }
    : null
  const presetArtist =
    presetStudent && form.student_id === presetStudent.id ? fromStudent(presetStudent) : null
  const artist = artistTouched ? picked : (presetArtist ?? storedArtist)

  const tilt = form.tilt_mode === 'auto' ? null : form.tilt
  const previewItem: ArtWallItem = {
    id: item?.id ?? 'new-artwork',
    photo_url: form.photo_url,
    caption: form.caption.trim() || null,
    student_id: null,
    student_name: artist?.name ?? null,
    artwork_date: form.artwork_date || null,
    display_order: 0,
    is_visible: form.is_visible,
    tilt_angle: tilt,
    created_at: item?.created_at ?? new Date().toISOString(),
  }

  return (
    <>
      <EntryPage
        title={isEdit ? t('editArtwork') : t('newArtwork')}
        crumbs={[
          { label: t('artWall'), to: '/admin/art-wall' },
          { label: isEdit ? item?.caption || t('artColumn') : t('newArtwork') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={isEdit ? t('entrySaveChanges') : t('addArtwork')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'artwork', label: t('artColumn'), issues: issues('artwork') },
          { id: 'about', label: t('artAboutSection'), issues: issues('about') },
          { id: 'wall', label: t('artWallSection'), issues: issues('wall') },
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
                {t('artDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection id="artwork" title={t('artColumn')} description={t('artPhotoHelp')}>
          <FormField wide label={t('photo')} required error={errors.photo_url}>
            <ImageUploadField
              bucket={ARTWORK_BUCKET}
              shape="square"
              value={form.photo_url}
              savedUrl={savedPhoto}
              onChange={(url) => set('photo_url', url)}
              onUploadingChange={setUploading}
              removable={false}
              invalid={!!errors.photo_url}
            />
          </FormField>
        </FormSection>

        <FormSection id="about" title={t('artAboutSection')} description={t('artAboutHelp')}>
          <FormField wide label={t('artCaption')} htmlFor="caption" error={errors.caption}>
            <textarea
              id="caption"
              rows={2}
              maxLength={500}
              value={form.caption}
              onChange={(e) => set('caption', e.target.value)}
              placeholder="Rainbow butterfly"
              className={`${inputClass(!!errors.caption)} h-auto py-2.5 resize-y`}
            />
          </FormField>
          <div className="sm:col-span-2">
            {artist ? (
              <div>
                <p className="block text-xs font-extrabold text-gray-600 dark:text-gray-300 mb-1.5">
                  {t('artistName')}
                </p>
                <div className="flex items-center gap-3 rounded-xl border-2 border-gray-200 dark:border-gray-800 px-3.5 py-3">
                  <div className="flex-1 min-w-0">
                    <AvatarCell
                      name={artist.name}
                      photoUrl={artist.photoUrl}
                      subtitle={artist.subtitle}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPicked(null)
                      setArtistTouched(true)
                      set('student_id', '')
                    }}
                    className="shrink-0 text-xs font-extrabold text-ink-peach hover:underline"
                  >
                    {t('artChangeArtist')}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <StudentSearchPicker
                  label={t('artistName')}
                  error={errors.student_id}
                  onPick={(s) => {
                    setPicked(fromStudent(s))
                    setArtistTouched(true)
                    set('student_id', s.id)
                  }}
                />
                <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                  {t('artArtistHelp')}
                </p>
              </>
            )}
          </div>
          <FormField label={t('artDrawnOn')} htmlFor="artwork_date" error={errors.artwork_date}>
            <input
              id="artwork_date"
              type="date"
              value={form.artwork_date}
              max={today()}
              onChange={(e) => set('artwork_date', e.target.value)}
              className={inputClass(!!errors.artwork_date)}
            />
          </FormField>
        </FormSection>

        <FormSection id="wall" title={t('artWallSection')} description={t('artWallHelp')}>
          <FormField label={t('artVisible')}>
            <SegmentedControl
              label={t('artVisible')}
              options={[
                { value: 'shown', label: t('visibilityShown') },
                { value: 'hidden', label: t('visibilityHidden') },
              ]}
              value={form.is_visible ? 'shown' : 'hidden'}
              onChange={(v) => set('is_visible', v === 'shown')}
            />
          </FormField>
          <FormField label={t('artOrder')} htmlFor="display_order" error={errors.display_order}>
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
          <FormField label={t('artTilt')} help={t('artTiltHelp')}>
            <SegmentedControl
              label={t('artTilt')}
              options={[
                { value: 'auto', label: t('artTiltAuto') },
                { value: 'manual', label: t('artTiltManual') },
              ]}
              value={form.tilt_mode}
              onChange={(v) => set('tilt_mode', v === 'manual' ? 'manual' : 'auto')}
            />
          </FormField>
          {form.tilt_mode === 'manual' && (
            <FormField label={`${t('artTiltAngle')}: ${form.tilt}°`} htmlFor="tilt">
              <input
                id="tilt"
                type="range"
                min={-15}
                max={15}
                step={1}
                value={form.tilt}
                onChange={(e) => set('tilt', Number(e.target.value))}
                className="w-full h-11 accent-kinder-orange"
              />
            </FormField>
          )}
          <div className="sm:col-span-2 space-y-2">
            <p className={eyebrow}>{t('artPreview')}</p>
            <ArtworkWallPreview item={previewItem} />
          </div>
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
