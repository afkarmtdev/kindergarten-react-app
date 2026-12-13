import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, Trash2, User } from 'lucide-react'
import { classesApi, studentsApi } from '@/lib/api'
import { parseFieldErrors } from '@/lib/parseFieldErrors'
import { ageInYears } from '@/lib/utils'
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
import { STUDENT_STATUS, STUDENT_STATUSES } from '@/pages/students/studentStatus'
import type { Student, StudentStatus } from '@/types'
import { StudentPhotoField } from './components/StudentPhotoField'

const empty = {
  full_name: '',
  date_of_birth: '',
  gender: '' as 'male' | 'female' | '',
  class_id: '',
  parent_name: '',
  parent_email: '',
  parent_phone: '',
  photo_url: '',
  status: 'active' as StudentStatus,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  details: ['full_name', 'date_of_birth', 'gender'],
  class: ['class_id', 'status'],
  parent: ['parent_email', 'parent_name', 'parent_phone'],
  photo: ['photo_url'],
}

function fromStudent(s: Student): FormState {
  return {
    full_name: s.full_name,
    date_of_birth: s.date_of_birth,
    gender: s.gender,
    class_id: s.class_id ?? '',
    parent_name: s.parent?.full_name ?? '',
    parent_email: s.parent?.email ?? '',
    parent_phone: s.parent?.phone ?? '',
    photo_url: s.photo_url ?? '',
    status: s.status ?? 'active',
  }
}

/** /admin/students/new and /admin/students/:id/edit */
export function StudentFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Student' : 'New Student')
  const t = useT()
  const can = useCan('students')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/students'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [errors, setErrors] = useState<Errors>({})
  const [uploading, setUploading] = useState(false)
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
    data: student,
    isLoading,
    isError,
  } = useQuery<Student>({
    queryKey: ['student', id],
    queryFn: () => studentsApi.getById(id ?? ''),
    enabled: isEdit,
  })

  const { data: classesData } = useQuery({
    queryKey: ['classes', { page: 1, search: '', status: 'active' }],
    queryFn: () => classesApi.getAll({ limit: 100, status: 'active' }),
    staleTime: 60_000,
  })
  const { data: yearsData } = useQuery({
    queryKey: ['classes', 'years'],
    queryFn: classesApi.getYears,
    staleTime: 60_000,
  })
  // Open batches of the running year and any later one (early intake), grouped by year
  const currentYear = yearsData?.current ?? ''
  const classes = (classesData?.data ?? [])
    .filter((c) => c.academic_year >= currentYear)
    .sort((a, b) => a.academic_year.localeCompare(b.academic_year) || a.name.localeCompare(b.name))
  const classYears = [...new Set(classes.map((c) => c.academic_year))]

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (student && loadedFor.current !== student.id) {
      loadedFor.current = student.id
      setForm(fromStudent(student))
      resetDirty()
    }
  }, [student]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.date_of_birth) e.date_of_birth = t('required')
    if (!form.gender) e.gender = t('required')
    if (!form.class_id) e.class_id = t('required')
    if (!form.parent_name.trim()) e.parent_name = t('required')
    if (!form.parent_email.trim()) e.parent_email = t('required')
    else if (!/\S+@\S+\.\S+/.test(form.parent_email)) e.parent_email = t('invalidEmail')
    if (!form.parent_phone.trim()) e.parent_phone = t('required')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: (data: FormState) => (id ? studentsApi.update(id, data) : studentsApi.create(data)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['student', id] })
      toast.success(isEdit ? 'Student updated' : 'Student added')
      resetDirty()
      if (addAnother.current) {
        setForm({ ...empty })
        setErrors({})
        document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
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
        toast.error('Failed to save student. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => studentsApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Student removed')
      resetDirty()
      navigate('/admin/students')
    },
    onError: () => {
      toast.error('Failed to remove student. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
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
    mutation.mutate(form)
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    submit(false)
  }

  if (isEdit && isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={User} title={t('studentNotFound')} />
        <div className="text-center">
          <Link to="/admin/students" className="text-sm font-extrabold text-ink-peach">
            {t('backToStudents')}
          </Link>
        </div>
      </div>
    )
  }

  const age = ageInYears(form.date_of_birth)
  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  // An edited student can sit in a class that is no longer active; keep it selectable
  const currentClassMissing = student?.class_id && !classes.some((c) => c.id === student.class_id)
  const status = student ? STUDENT_STATUS[student.status] : null

  return (
    <>
      <EntryPage
        title={isEdit ? t('editStudent') : t('newStudent')}
        crumbs={[
          { label: t('students'), to: '/admin/students' },
          { label: isEdit ? (student?.full_name ?? '...') : t('newStudent') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending || uploading}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createStudent')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'details', label: t('studentDetailsSection'), issues: issues('details') },
          { id: 'class', label: t('classStatusSection'), issues: issues('class') },
          { id: 'parent', label: t('parentSection'), issues: issues('parent') },
          { id: 'photo', label: t('photo') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={student?.created_at}
              modifiedAt={student?.modified_at}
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
            {isEdit && can.delete && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteStudent')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="details"
          title={t('studentDetailsSection')}
          description={t('studentDetailsHelp')}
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
              placeholder="Ahmad bin Abdullah"
              autoComplete="off"
              className={inputClass(!!errors.full_name)}
            />
          </FormField>
          <FormField
            label={t('dateOfBirth')}
            htmlFor="date_of_birth"
            required
            error={errors.date_of_birth}
            help={age !== null ? t('ageYearsOld', { n: age }) : undefined}
          >
            <input
              id="date_of_birth"
              type="date"
              value={form.date_of_birth}
              max={new Date().toLocaleDateString('en-CA')}
              onChange={(e) => set('date_of_birth', e.target.value)}
              className={`${inputClass(!!errors.date_of_birth)} dark:[color-scheme:dark]`}
            />
          </FormField>
          <FormField label={t('gender')} required error={errors.gender}>
            <SegmentedControl
              label={t('gender')}
              options={[
                { value: 'female', label: t('girl') },
                { value: 'male', label: t('boy') },
              ]}
              value={form.gender}
              onChange={(v) => set('gender', v === 'male' ? 'male' : 'female')}
              invalid={!!errors.gender}
            />
          </FormField>
        </FormSection>

        <FormSection id="class" title={t('classStatusSection')} description={t('classStatusHelp')}>
          <FormField
            wide={!isEdit}
            label={t('class')}
            htmlFor="class_id"
            required
            error={errors.class_id}
          >
            <div className="relative">
              <select
                id="class_id"
                value={form.class_id}
                onChange={(e) => set('class_id', e.target.value)}
                className={`${inputClass(!!errors.class_id)} appearance-none pr-10 cursor-pointer`}
              >
                <option value="">{t('selectClass')}</option>
                {currentClassMissing && student?.class_id && (
                  <option value={student.class_id}>{student.class_name}</option>
                )}
                {classYears.map((year) => (
                  <optgroup key={year} label={t('classYearGroup', { year })}>
                    {classes
                      .filter((c) => c.academic_year === year)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.academic_year})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown
                size={16}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
          {isEdit && (
            <FormField label={t('status')} help={t('statusHiddenHelp')}>
              <SegmentedControl
                label={t('status')}
                options={STUDENT_STATUSES.map((s) => ({
                  value: s,
                  label: t(STUDENT_STATUS[s].label),
                }))}
                value={form.status}
                onChange={(v) => {
                  const next = STUDENT_STATUSES.find((s) => s === v)
                  if (next) set('status', next)
                }}
              />
            </FormField>
          )}
        </FormSection>

        <FormSection id="parent" title={t('parentSection')} description={t('parentSectionHelp')}>
          <FormField
            wide
            label={t('parentEmail')}
            htmlFor="parent_email"
            required
            error={errors.parent_email}
          >
            <input
              id="parent_email"
              type="email"
              value={form.parent_email}
              onChange={(e) => set('parent_email', e.target.value)}
              placeholder="parent@email.com"
              autoComplete="off"
              className={inputClass(!!errors.parent_email)}
            />
          </FormField>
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
              placeholder="Abdullah bin Ibrahim"
              autoComplete="off"
              className={inputClass(!!errors.parent_name)}
            />
          </FormField>
          <FormField
            label={t('parentPhone')}
            htmlFor="parent_phone"
            required
            error={errors.parent_phone}
          >
            <input
              id="parent_phone"
              type="tel"
              value={form.parent_phone}
              onChange={(e) => set('parent_phone', e.target.value)}
              placeholder="+60 12-345 6789"
              autoComplete="off"
              className={`${inputClass(!!errors.parent_phone)} tabular-nums`}
            />
          </FormField>
        </FormSection>

        <FormSection id="photo" title={t('photo')} description={t('photoSectionHelp')}>
          <StudentPhotoField
            value={form.photo_url}
            onChange={(url) => set('photo_url', url)}
            onUploadingChange={setUploading}
          />
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={student?.full_name}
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
