import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, ShieldAlert, Trash2 } from 'lucide-react'
import { incidentsApi, studentsApi } from '@/lib/api'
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
import { SegmentedControl } from '@/components/ui/entry/SegmentedControl'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { StudentSearchPicker } from '@/components/ui/entry/StudentSearchPicker'
import {
  INCIDENT_SEVERITIES,
  INCIDENT_SEVERITY,
  INCIDENT_STATUS,
  INCIDENT_STATUSES,
  INCIDENT_TYPE,
  INCIDENT_TYPES,
} from '@/pages/incidents/incidentMeta'
import type { Incident, IncidentSeverity, IncidentStatus, IncidentType, Student } from '@/types'

const today = () => new Date().toLocaleDateString('en-CA')

const empty = {
  student_id: '',
  incident_date: '',
  incident_time: '',
  type: 'injury' as IncidentType,
  severity: 'minor' as IncidentSeverity,
  location: '',
  description: '',
  action_taken: '',
  witnessed_by: '',
  parent_notified: false,
  follow_up_notes: '',
  photo_url: '',
  status: 'open' as IncidentStatus,
}
type FormState = typeof empty
type Errors = Partial<Record<keyof FormState, string>>

/** The student a report is about, as shown on the student card */
interface PickedStudent {
  full_name: string
  class_name?: string | null
  photo_url?: string | null
}

// Which section each field lives in, for the "On this page" issue counts
const SECTION_FIELDS: Record<string, (keyof FormState)[]> = {
  student: ['student_id'],
  when: ['incident_date', 'incident_time', 'type', 'severity', 'location'],
  what: ['description', 'action_taken', 'witnessed_by'],
  followup: ['parent_notified', 'follow_up_notes', 'photo_url', 'status'],
}

function fromIncident(i: Incident): FormState {
  return {
    student_id: i.student_id,
    incident_date: i.incident_date,
    incident_time: i.incident_time?.slice(0, 5) ?? '',
    type: i.type,
    severity: i.severity,
    location: i.location ?? '',
    description: i.description,
    action_taken: i.action_taken,
    witnessed_by: i.witnessed_by ?? '',
    parent_notified: i.parent_notified,
    follow_up_notes: i.follow_up_notes ?? '',
    photo_url: i.photo_url ?? '',
    status: i.status,
  }
}

function isUrl(value: string) {
  try {
    return Boolean(new URL(value))
  } catch {
    return false
  }
}

/** /admin/incidents/new (optionally ?student=<id>) and /admin/incidents/:id/edit */
export function IncidentFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Incident' : 'New Incident')
  const t = useT()
  const can = useCan('incidents')
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const queryClient = useQueryClient()
  const returnTo = (location.state as { from?: string } | null)?.from ?? '/admin/incidents'
  // A report started from a student profile arrives with the student chosen
  const presetStudentId = isEdit ? null : params.get('student')

  const [form, setForm] = useState<FormState>({
    ...empty,
    incident_date: today(),
    student_id: presetStudentId ?? '',
  })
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
    data: incident,
    isLoading,
    isError,
  } = useQuery<Incident>({
    queryKey: ['incident', id],
    queryFn: () => incidentsApi.getById(id ?? ''),
    enabled: isEdit,
  })

  const { data: presetStudent } = useQuery<Student>({
    queryKey: ['student', presetStudentId],
    queryFn: () => studentsApi.getById(presetStudentId ?? ''),
    enabled: !!presetStudentId,
  })

  // Fill the form once per record, so a background refetch never wipes typing
  useEffect(() => {
    if (incident && loadedFor.current !== incident.id) {
      loadedFor.current = incident.id
      setForm(fromIncident(incident))
      resetDirty()
    }
  }, [incident]) // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!form.student_id) e.student_id = t('required')
    if (!form.incident_date) e.incident_date = t('required')
    if (!form.description.trim()) e.description = t('required')
    if (!form.action_taken.trim()) e.action_taken = t('required')
    if (form.photo_url.trim() && !isUrl(form.photo_url.trim())) e.photo_url = t('incidentBadUrl')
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
        student_id: form.student_id,
        incident_date: form.incident_date,
        incident_time: form.incident_time || null,
        type: form.type,
        severity: form.severity,
        location: form.location.trim() || null,
        description: form.description.trim(),
        action_taken: form.action_taken.trim(),
        witnessed_by: form.witnessed_by.trim() || null,
        parent_notified: form.parent_notified,
        photo_url: form.photo_url.trim() || null,
        follow_up_notes: form.follow_up_notes.trim() || null,
        status: form.status,
      }
      return id ? incidentsApi.update(id, body) : incidentsApi.create(body)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['incidents-student'] })
      if (id) queryClient.invalidateQueries({ queryKey: ['incident', id] })
      toast.success('Incident report saved')
      resetDirty()
      if (addAnother.current) {
        // Another child in the same event: keep when and where, clear who and what
        setForm((f) => ({
          ...empty,
          incident_date: f.incident_date,
          incident_time: f.incident_time,
          location: f.location,
        }))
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
        toast.error('Failed to save incident report. Please try again.')
      }
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => incidentsApi.delete(id ?? ''),
    onSuccess: () => {
      toast.success('Incident report removed')
      resetDirty()
      navigate(returnTo)
    },
    onError: () => {
      toast.error('Failed to remove incident report. Please try again.')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] })
      queryClient.invalidateQueries({ queryKey: ['incidents-student'] })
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
        <EmptyState icon={ShieldAlert} title={t('incidentNotFound')} />
        <div className="text-center">
          <Link to="/admin/incidents" className="text-sm font-extrabold text-ink-peach">
            {t('backToIncidents')}
          </Link>
        </div>
      </div>
    )
  }

  const issues = (section: string) => SECTION_FIELDS[section].filter((f) => errors[f]).length
  // Edit: the report's student. New: the one picked, or the one the profile sent along
  const student: PickedStudent | null = isEdit
    ? (incident?.students ?? null)
    : (picked ??
      (presetStudent && form.student_id === presetStudent.id
        ? {
            full_name: presetStudent.full_name,
            class_name: presetStudent.class_name,
            photo_url: presetStudent.photo_url,
          }
        : null))
  const status = incident ? INCIDENT_STATUS[incident.status] : null
  const chevron = (
    <ChevronDown
      size={16}
      className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
    />
  )
  const area = (invalid = false) => `${inputClass(invalid)} h-auto py-2.5 resize-y`

  return (
    <>
      <EntryPage
        title={isEdit ? t('editIncidentReport') : t('newIncidentReport')}
        crumbs={[
          { label: t('incidents'), to: '/admin/incidents' },
          {
            label: isEdit ? (incident?.students?.full_name ?? '...') : t('newIncidentReport'),
          },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={mutation.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('incidentCreate')}
        onSubmit={handleSubmit}
        secondaryAction={
          isEdit ? undefined : { label: t('entrySaveAndAdd'), onClick: () => submit(true) }
        }
        loading={isEdit && isLoading}
        sections={[
          { id: 'student', label: t('colStudent'), issues: issues('student') },
          { id: 'when', label: t('incidentWhenSection'), issues: issues('when') },
          { id: 'what', label: t('incidentWhatHappened'), issues: issues('what') },
          { id: 'followup', label: t('incidentFollowUpSection'), issues: issues('followup') },
        ]}
        aside={
          <>
            <RecordCard
              createdAt={incident?.created_at}
              modifiedAt={incident?.modified_at}
              rows={
                incident && status
                  ? [
                      {
                        label: t('status'),
                        value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                      },
                      ...(incident.recorded_by
                        ? [{ label: t('incidentRecordedBy'), value: incident.recorded_by }]
                        : []),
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
                {t('incidentDelete')}
              </button>
            )}
          </>
        }
      >
        <FormSection
          id="student"
          title={t('colStudent')}
          description={t(isEdit ? 'incidentStudentFixedHelp' : 'incidentStudentHelp')}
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

        <FormSection id="when" title={t('incidentWhenSection')} description={t('incidentWhenHelp')}>
          <FormField
            label={t('incidentDate')}
            htmlFor="incident_date"
            required
            error={errors.incident_date}
          >
            <input
              id="incident_date"
              type="date"
              value={form.incident_date}
              max={today()}
              onChange={(e) => set('incident_date', e.target.value)}
              className={`${inputClass(!!errors.incident_date)} dark:[color-scheme:dark]`}
            />
          </FormField>
          <FormField label={t('incidentTime')} htmlFor="incident_time">
            <input
              id="incident_time"
              type="time"
              value={form.incident_time}
              onChange={(e) => set('incident_time', e.target.value)}
              className={`${inputClass()} dark:[color-scheme:dark]`}
            />
          </FormField>
          <FormField label={t('incidentType')} htmlFor="type">
            <div className="relative">
              <select
                id="type"
                value={form.type}
                onChange={(e) => {
                  const next = INCIDENT_TYPES.find((it) => it === e.target.value)
                  if (next) set('type', next)
                }}
                className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
              >
                {INCIDENT_TYPES.map((it) => (
                  <option key={it} value={it}>
                    {t(INCIDENT_TYPE[it].label)}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </FormField>
          <FormField label={t('severity')}>
            <SegmentedControl
              label={t('severity')}
              options={INCIDENT_SEVERITIES.map((s) => ({
                value: s,
                label: t(INCIDENT_SEVERITY[s].label),
              }))}
              value={form.severity}
              onChange={(v) => {
                const next = INCIDENT_SEVERITIES.find((s) => s === v)
                if (next) set('severity', next)
              }}
            />
          </FormField>
          <FormField wide label={t('incidentLocation')} htmlFor="location">
            <input
              id="location"
              type="text"
              value={form.location}
              onChange={(e) => set('location', e.target.value)}
              placeholder="Playground"
              autoComplete="off"
              className={inputClass()}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="what"
          title={t('incidentWhatHappened')}
          description={t('incidentWhatHelp')}
        >
          <FormField
            wide
            label={t('incidentWhatHappened')}
            htmlFor="description"
            required
            error={errors.description}
          >
            <textarea
              id="description"
              rows={4}
              maxLength={5000}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              className={area(!!errors.description)}
            />
          </FormField>
          <FormField
            wide
            label={t('actionTaken')}
            htmlFor="action_taken"
            required
            error={errors.action_taken}
          >
            <textarea
              id="action_taken"
              rows={3}
              maxLength={5000}
              value={form.action_taken}
              onChange={(e) => set('action_taken', e.target.value)}
              className={area(!!errors.action_taken)}
            />
          </FormField>
          <FormField wide label={t('witnessedBy')} htmlFor="witnessed_by">
            <input
              id="witnessed_by"
              type="text"
              value={form.witnessed_by}
              onChange={(e) => set('witnessed_by', e.target.value)}
              placeholder="Cik Aishah"
              autoComplete="off"
              className={inputClass()}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="followup"
          title={t('incidentFollowUpSection')}
          description={t('incidentFollowUpHelp')}
        >
          <FormField label={t('parentNotified')}>
            <SegmentedControl
              label={t('parentNotified')}
              options={[
                { value: 'no', label: t('incidentNotYet') },
                { value: 'yes', label: t('yes') },
              ]}
              value={form.parent_notified ? 'yes' : 'no'}
              onChange={(v) => set('parent_notified', v === 'yes')}
            />
          </FormField>
          {isEdit && (
            <FormField label={t('status')}>
              <SegmentedControl
                label={t('status')}
                options={INCIDENT_STATUSES.map((s) => ({
                  value: s,
                  label: t(INCIDENT_STATUS[s].label),
                }))}
                value={form.status}
                onChange={(v) => {
                  const next = INCIDENT_STATUSES.find((s) => s === v)
                  if (next) set('status', next)
                }}
              />
            </FormField>
          )}
          <FormField wide label={t('followUpNotes')} htmlFor="follow_up_notes">
            <textarea
              id="follow_up_notes"
              rows={3}
              maxLength={5000}
              value={form.follow_up_notes}
              onChange={(e) => set('follow_up_notes', e.target.value)}
              className={area()}
            />
          </FormField>
          <FormField
            wide
            label={t('incidentPhotoLink')}
            htmlFor="photo_url"
            error={errors.photo_url}
            help={t('incidentPhotoLinkHelp')}
          >
            <input
              id="photo_url"
              type="url"
              value={form.photo_url}
              onChange={(e) => set('photo_url', e.target.value)}
              placeholder="https://"
              autoComplete="off"
              className={inputClass(!!errors.photo_url)}
            />
          </FormField>
        </FormSection>
      </EntryPage>

      <DeleteDialog
        show={showDelete}
        itemName={incident?.students?.full_name ?? t('incidentReports')}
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
