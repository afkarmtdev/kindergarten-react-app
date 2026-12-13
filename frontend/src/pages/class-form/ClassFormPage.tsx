import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, School, Trash2 } from 'lucide-react'
import { classesApi, type ClassBatchInput } from '@/lib/api'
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
import { CLASS_STATUS } from '@/pages/classes/classStatus'
import type { ClassLevel, ClassRoom } from '@/types'

/** teacher_id value for a teacher who has no staff login: the name is typed instead */
const OTHER_TEACHER = 'other'
const LEVELS: ClassLevel[] = [4, 5, 6]
const CALENDAR_YEAR = String(new Date().getFullYear())

const empty = {
  name: '',
  academic_year: CALENDAR_YEAR,
  level: '',
  teacher_id: '',
  teacher_name: '',
  capacity: '25',
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  details: ['name', 'academic_year', 'level'],
  teacher: ['teacher_id', 'teacher_name', 'capacity'],
}

function fromClass(c: ClassRoom): FormState {
  return {
    name: c.name,
    academic_year: c.academic_year ?? CALENDAR_YEAR,
    level: c.level ? String(c.level) : '',
    teacher_id: c.teacher_id ?? OTHER_TEACHER,
    teacher_name: c.teacher_name,
    capacity: String(c.capacity),
  }
}

/** /admin/classes/new and /admin/classes/:id/edit */
export function ClassFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Class' : 'New Class')
  const t = useT()
  const can = useCan('classes')
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/classes'

  const [form, setForm] = useState<FormState>({ ...empty })
  const [errors, setErrors] = useState<Errors>({})
  const [showDelete, setShowDelete] = useState(false)
  const addAnother = useRef(false)
  const loadedFor = useRef<string | null>(null)
  const yearTouched = useRef(false)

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
    data: classroom,
    isLoading,
    isError,
  } = useQuery<ClassRoom>({
    queryKey: ['class', id],
    queryFn: () => classesApi.getById(id ?? ''),
    enabled: isEdit,
  })
  const { data: yearsData } = useQuery({
    queryKey: ['classes', 'years'],
    queryFn: classesApi.getYears,
    staleTime: 60_000,
  })
  const { data: teachersData } = useQuery({
    queryKey: ['classes', 'teachers'],
    queryFn: classesApi.getTeachers,
    staleTime: 60_000,
  })
  const teachers = teachersData?.data ?? []
  const currentYear = yearsData?.current

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (classroom && loadedFor.current !== classroom.id) {
      loadedFor.current = classroom.id
      setForm(fromClass(classroom))
      resetDirty()
    }
  }, [classroom]) // eslint-disable-line react-hooks/exhaustive-deps

  // A new class starts in the school's current year, which arrives after the page opens
  useEffect(() => {
    if (!isEdit && currentYear && !yearTouched.current) {
      setForm((f) => ({ ...f, academic_year: currentYear }))
    }
  }, [isEdit, currentYear])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    if (key === 'academic_year') yearTouched.current = true
    setForm((f) => ({ ...f, [key]: value }))
    if (errors[key])
      setErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    markDirty()
  }

  // A class already tied to a login keeps it even if the list has not loaded or lost that login
  const linkedTeacher = form.teacher_id !== '' && form.teacher_id !== OTHER_TEACHER
  const showTeacherSelect = teachers.length > 0 || linkedTeacher
  // With no staff logins to pick from, the teacher is a typed name
  const typedTeacher = !linkedTeacher && (!showTeacherSelect || form.teacher_id === OTHER_TEACHER)

  const validate = (): Errors => {
    const e: Errors = {}
    if (!form.name.trim()) e.name = t('required')
    if (!/^\d{4}$/.test(form.academic_year)) e.academic_year = t('required')
    if (typedTeacher) {
      if (!form.teacher_name.trim()) e.teacher_name = t('required')
    } else if (!form.teacher_id) e.teacher_id = t('required')
    const cap = parseInt(form.capacity, 10)
    if (Number.isNaN(cap) || cap < 1) e.capacity = t('required')
    return e
  }

  const scrollToFirstError = (e: Errors) => {
    const section = Object.keys(SECTION_FIELDS).find((s) => SECTION_FIELDS[s].some((f) => e[f]))
    if (section)
      document.getElementById(section)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mutation = useMutation({
    mutationFn: (data: ClassBatchInput & { academic_year: string }) =>
      id ? classesApi.update(id, data) : classesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['class', id] })
      // Students show their class name and teacher
      queryClient.invalidateQueries({ queryKey: ['students'] })
      toast.success(isEdit ? 'Class updated' : 'Class created')
      resetDirty()
      if (addAnother.current) {
        // The next class is usually for the same year
        setForm((f) => ({ ...empty, academic_year: f.academic_year }))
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
        toast.error('Failed to save class. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => classesApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Class removed')
      resetDirty()
      navigate('/admin/classes')
    },
    onError: () => {
      toast.error('Failed to remove class. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['classes'] })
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
    mutation.mutate({
      name: form.name.trim(),
      academic_year: form.academic_year,
      level: LEVELS.find((l) => String(l) === form.level) ?? null,
      // The API copies the name from the staff login when one is picked
      ...(typedTeacher
        ? { teacher_id: null, teacher_name: form.teacher_name.trim() }
        : { teacher_id: form.teacher_id }),
      capacity: parseInt(form.capacity, 10),
    })
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    submit(false)
  }

  if (isEdit && isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={School} title={t('classNotFound')} />
        <div className="text-center">
          <Link to="/admin/classes" className="text-sm font-extrabold text-ink-peach">
            {t('rolloverBack')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  const status = classroom ? CLASS_STATUS[classroom.status] : null
  const chevron = (
    <ChevronDown
      size={16}
      className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
    />
  )

  return (
    <>
      <EntryPage
        title={isEdit ? t('editClass') : t('newClass')}
        crumbs={[
          { label: t('classes'), to: '/admin/classes' },
          { label: isEdit ? (classroom?.name ?? '...') : t('newClass') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('createClass')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'details', label: t('classDetailsSection'), issues: issues('details') },
          { id: 'teacher', label: t('classTeacherSection'), issues: issues('teacher') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={classroom?.created_at}
              modifiedAt={classroom?.modified_at}
              rows={
                status && classroom
                  ? [
                      {
                        label: t('status'),
                        value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                      },
                      {
                        label: t('colSeats'),
                        value: t('classSeatsOf', {
                          n: classroom.students?.length ?? classroom.student_count ?? 0,
                          cap: classroom.capacity,
                        }),
                      },
                    ]
                  : []
              }
            />
            {isEdit && can.delete && classroom?.status === 'active' && (
              <button
                type="button"
                onClick={() => setShowDelete(true)}
                disabled={deleteMutation.isPending}
                className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 size={16} />
                {t('deleteClass')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="details"
          title={t('classDetailsSection')}
          description={t('classDetailsHelp')}
        >
          <FormField wide label={t('className')} htmlFor="name" required error={errors.name}>
            <input
              id="name"
              type="text"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="Sunflower"
              autoComplete="off"
              className={inputClass(!!errors.name)}
            />
          </FormField>
          <FormField
            label={t('academicYear')}
            htmlFor="academic_year"
            required
            error={errors.academic_year}
          >
            <input
              id="academic_year"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={form.academic_year}
              onChange={(e) => set('academic_year', e.target.value.replace(/\D/g, ''))}
              placeholder={CALENDAR_YEAR}
              className={`${inputClass(!!errors.academic_year)} tabular-nums`}
            />
          </FormField>
          <FormField label={t('classLevel')} htmlFor="level" help={t('classLevelHelp')}>
            <div className="relative">
              <select
                id="level"
                value={form.level}
                onChange={(e) => set('level', e.target.value)}
                className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
              >
                <option value="">{t('classLevelNone')}</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {t('classLevelYears', { n: l })}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </FormField>
        </FormSection>

        <FormSection
          id="teacher"
          title={t('classTeacherSection')}
          description={t('classTeacherHelp')}
        >
          {showTeacherSelect && (
            <FormField
              wide={!typedTeacher}
              label={t('teacher')}
              htmlFor="teacher_id"
              required
              error={errors.teacher_id}
            >
              <div className="relative">
                <select
                  id="teacher_id"
                  value={form.teacher_id}
                  onChange={(e) => set('teacher_id', e.target.value)}
                  className={`${inputClass(!!errors.teacher_id)} appearance-none pr-10 cursor-pointer`}
                >
                  <option value="">{t('classTeacherPick')}</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name} ({teacher.role_name})
                    </option>
                  ))}
                  {/* A login that was removed or lost its role still shows on the class */}
                  {linkedTeacher && !teachers.some((teacher) => teacher.id === form.teacher_id) && (
                    <option value={form.teacher_id}>{form.teacher_name}</option>
                  )}
                  <option value={OTHER_TEACHER}>{t('classTeacherOther')}</option>
                </select>
                {chevron}
              </div>
            </FormField>
          )}
          {typedTeacher && (
            <FormField
              wide={!showTeacherSelect}
              label={t('teacherName')}
              htmlFor="teacher_name"
              required
              error={errors.teacher_name}
            >
              <input
                id="teacher_name"
                type="text"
                value={form.teacher_name}
                onChange={(e) => set('teacher_name', e.target.value)}
                placeholder="Cik Aishah binti Razak"
                autoComplete="off"
                className={inputClass(!!errors.teacher_name)}
              />
            </FormField>
          )}
          <FormField label={t('capacityLabel')} htmlFor="capacity" required error={errors.capacity}>
            <input
              id="capacity"
              type="number"
              min={1}
              max={100}
              value={form.capacity}
              onChange={(e) => set('capacity', e.target.value)}
              className={`${inputClass(!!errors.capacity)} tabular-nums`}
            />
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={classroom?.name}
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
