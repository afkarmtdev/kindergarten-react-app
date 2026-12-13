import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { ChevronDown, KeyRound, Plus, UserRound } from 'lucide-react'
import { permissionsApi } from '@/lib/api'
import { roleName } from '@/lib/roleLabel'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAuth } from '@/hooks/useAuth'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass, primaryButton, secondaryButton } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import { STAFF_STATUS } from '@/pages/permissions/staffStatus'
import type { StaffAccount } from '@/types'
import { SignInLinkCard } from './components/SignInLinkCard'

const LIST_PATH = '/admin/permissions'
const NO_ACCESS = ''

type Errors = Partial<Record<'full_name' | 'email' | 'role_id', string>>

/** /admin/permissions/staff/new (invite) and /admin/permissions/staff/:id/edit (superadmin only) */
export function StaffFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Staff Login' : 'Invite Staff')
  const t = useT()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const isSelf = isEdit && id === user?.id

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [roleId, setRoleId] = useState(NO_ACCESS)
  const [errors, setErrors] = useState<Errors>({})
  const [invite, setInvite] = useState<{ link: string; name: string } | null>(null)
  const [freshLink, setFreshLink] = useState<string | null>(null)
  const loadedFor = useRef<string | null>(null)

  const leave = () => navigate(LIST_PATH)
  const {
    isDirty,
    markDirty,
    resetDirty,
    requestClose,
    showConfirm,
    confirmDiscard,
    cancelDiscard,
  } = useDiscardGuard(leave)

  const { data: rolesData } = useQuery({
    queryKey: ['permissions', 'roles'],
    queryFn: permissionsApi.getRoles,
    staleTime: 60_000,
  })
  const roles = rolesData?.data ?? []

  const {
    data: account,
    isLoading,
    isError,
  } = useQuery<StaffAccount>({
    queryKey: ['permissions', 'staff', id],
    queryFn: () => permissionsApi.getStaffMember(id ?? ''),
    enabled: isEdit,
  })

  useEffect(() => {
    if (account && loadedFor.current !== account.id) {
      loadedFor.current = account.id
      setFullName(account.full_name ?? '')
      setEmail(account.email)
      setRoleId(account.role_id ?? NO_ACCESS)
      resetDirty()
    }
  }, [account]) // eslint-disable-line react-hooks/exhaustive-deps

  const clearError = (key: keyof Errors) =>
    setErrors((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })

  const save = useMutation({
    mutationFn: async (): Promise<{ id: string; link?: string }> => {
      if (!id) {
        return permissionsApi.invite({
          email: email.trim(),
          full_name: fullName.trim(),
          role_id: roleId,
        })
      }
      return permissionsApi.updateStaff(id, {
        full_name: fullName.trim(),
        ...(isSelf ? {} : { role_id: roleId || null }),
      })
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] })
      resetDirty()
      if (result.link) {
        toast.success('Staff login created')
        setInvite({ link: result.link, name: fullName.trim() })
      } else {
        toast.success('Staff login updated')
        leave()
      }
    },
    onError: (err: unknown) => {
      if (isAxiosError(err) && err.response?.status === 409) {
        setErrors((e) => ({ ...e, email: t('permEmailTaken') }))
        toast.error('A login with this email already exists.')
      } else {
        toast.error('Failed to save staff login. Please try again.')
      }
    },
  })

  const linkMutation = useMutation({
    mutationFn: () => permissionsApi.signInLink(id ?? ''),
    onSuccess: (r) => setFreshLink(r.link),
    onError: () => toast.error('Failed to make a sign-in link. Please try again.'),
  })

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const next: Errors = {}
    if (!fullName.trim()) next.full_name = t('required')
    if (!isEdit) {
      if (!email.trim()) next.email = t('required')
      else if (!/\S+@\S+\.\S+/.test(email)) next.email = t('invalidEmail')
      if (!roleId) next.role_id = t('required')
    }
    setErrors(next)
    if (Object.keys(next).length > 0) return
    save.mutate()
  }

  // After an invite: hand over the link, then invite another or go back to the list
  if (invite) {
    return (
      <div className="p-4 md:p-8 max-w-xl mx-auto space-y-4">
        <SignInLinkCard title={t('permInviteReadyTitle')} link={invite.link} name={invite.name} />
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => {
              setInvite(null)
              setFullName('')
              setEmail('')
              setRoleId(NO_ACCESS)
              setErrors({})
            }}
            className={`${secondaryButton} flex-1`}
          >
            <Plus size={16} />
            {t('permInviteAnother')}
          </button>
          <Link to={LIST_PATH} className={`${primaryButton} flex-1`}>
            {t('permDone')}
          </Link>
        </div>
      </div>
    )
  }

  if (isEdit && isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={UserRound} title={t('permStaffNotFound')} />
        <div className="text-center">
          <Link to={LIST_PATH} className="text-sm font-extrabold text-ink-peach">
            {t('permissions')}
          </Link>
        </div>
      </div>
    )
  }

  const status = account ? STAFF_STATUS[account.status] : null
  const displayName = account?.full_name || account?.email || '...'

  return (
    <>
      <EntryPage
        title={isEdit ? t('permEditStaffTitle') : t('permInviteStaff')}
        crumbs={[
          { label: t('permissions'), to: LIST_PATH },
          { label: isEdit ? displayName : t('permInviteStaff') },
        ]}
        onBack={requestClose}
        dirty={isDirty}
        saving={save.isPending}
        submitLabel={isEdit ? t('entrySaveChanges') : t('permCreateInvite')}
        onSubmit={handleSubmit}
        loading={isEdit && isLoading}
        sections={[
          {
            id: 'details',
            label: t('permDetails'),
            issues: [errors.full_name, errors.email].filter(Boolean).length,
          },
          { id: 'role', label: t('permRole'), issues: errors.role_id ? 1 : 0 },
        ]}
        aside={
          isEdit && account ? (
            <>
              <RecordCard
                createdAt={account.created_at}
                rows={[
                  ...(status
                    ? [
                        {
                          label: t('status'),
                          value: <StatusChip tone={status.tone}>{t(status.label)}</StatusChip>,
                        },
                      ]
                    : []),
                  {
                    label: t('permColLastSignIn'),
                    value: account.last_sign_in_at
                      ? new Date(account.last_sign_in_at).toLocaleDateString()
                      : t('permNever'),
                  },
                ]}
              />
              {freshLink ? (
                <SignInLinkCard
                  title={t('permLinkReadyTitle')}
                  link={freshLink}
                  name={displayName}
                />
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => linkMutation.mutate()}
                    disabled={linkMutation.isPending}
                    className={`${secondaryButton} w-full`}
                  >
                    <KeyRound size={16} />
                    {t('permNewLink')}
                  </button>
                  <p className="text-xs text-gray-500 dark:text-gray-400 px-1">
                    {t('permNewLinkHint')}
                  </p>
                </div>
              )}
            </>
          ) : undefined
        }
      >
        <FormSection id="details" title={t('permDetails')}>
          <FormField
            wide
            label={t('permFullName')}
            htmlFor="full_name"
            required
            error={errors.full_name}
          >
            <input
              id="full_name"
              type="text"
              value={fullName}
              maxLength={100}
              onChange={(e) => {
                setFullName(e.target.value)
                clearError('full_name')
                markDirty()
              }}
              autoComplete="off"
              className={inputClass(!!errors.full_name)}
            />
          </FormField>
          <FormField
            wide
            label={t('permEmail')}
            htmlFor="email"
            required={!isEdit}
            error={errors.email}
          >
            <input
              id="email"
              type="email"
              value={email}
              readOnly={isEdit}
              disabled={isEdit}
              onChange={(e) => {
                setEmail(e.target.value)
                clearError('email')
                markDirty()
              }}
              autoComplete="off"
              className={inputClass(!!errors.email)}
            />
          </FormField>
        </FormSection>

        <FormSection
          id="role"
          title={t('permRole')}
          description={
            isSelf ? t('permOwnRoleLocked') : isEdit ? t('permRemoveAccessHint') : undefined
          }
        >
          <FormField
            wide
            label={t('permRole')}
            htmlFor="role_id"
            required={!isEdit}
            error={errors.role_id}
          >
            <div className="relative">
              <select
                id="role_id"
                value={roleId}
                disabled={isSelf}
                onChange={(e) => {
                  setRoleId(e.target.value)
                  clearError('role_id')
                  markDirty()
                }}
                className={`${inputClass(!!errors.role_id)} appearance-none pr-9`}
              >
                <option value={NO_ACCESS} disabled={!isEdit}>
                  {isEdit ? t('permStatusNoAccess') : '-'}
                </option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {roleName(t, r)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
              />
            </div>
          </FormField>
        </FormSection>
      </EntryPage>

      <DiscardDialog show={showConfirm} onConfirm={confirmDiscard} onCancel={cancelDiscard} />
    </>
  )
}
