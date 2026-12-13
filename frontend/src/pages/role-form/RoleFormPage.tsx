import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { toast } from 'sonner'
import { Lock, ShieldCheck, Trash2 } from 'lucide-react'
import { permissionsApi } from '@/lib/api'
import { emptyGrid } from '@/lib/permissionModules'
import { roleDescription, roleName } from '@/lib/roleLabel'
import { useT } from '@/hooks/useT'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useDiscardGuard } from '@/hooks/useDiscardGuard'
import { DiscardDialog } from '@/components/ui/DiscardDialog'
import { DeleteDialog } from '@/components/ui/DeleteDialog'
import { EmptyState } from '@/components/ui/Skeletons'
import { inputClass } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { EntryPage } from '@/components/ui/entry/EntryPage'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RecordCard } from '@/components/ui/entry/RecordCard'
import type { PermissionMap, Role } from '@/types'
import { PermissionGrid } from './components/PermissionGrid'

const LIST_PATH = '/admin/permissions?tab=roles'

/** /admin/permissions/roles/new and /admin/permissions/roles/:id/edit (superadmin only) */
export function RoleFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  usePageTitle(isEdit ? 'Edit Role' : 'New Role')
  const t = useT()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [grid, setGrid] = useState<PermissionMap>(emptyGrid)
  const [nameError, setNameError] = useState<string>()
  const [showDelete, setShowDelete] = useState(false)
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

  const {
    data: role,
    isLoading,
    isError,
  } = useQuery<Role>({
    queryKey: ['permissions', 'role', id],
    queryFn: () => permissionsApi.getRole(id ?? ''),
    enabled: isEdit,
  })

  // Fill the form once per role, so a background refetch never wipes changes
  useEffect(() => {
    if (role && loadedFor.current !== role.id) {
      loadedFor.current = role.id
      setName(role.name)
      setDescription(role.description ?? '')
      setGrid(role.permissions)
      resetDirty()
    }
  }, [role]) // eslint-disable-line react-hooks/exhaustive-deps

  const isSuper = role?.key === 'superadmin'
  const isSystem = role?.is_system === true

  const save = useMutation({
    mutationFn: () => {
      const permissions = grid
      if (!id)
        return permissionsApi.createRole({ name, description: description || null, permissions })
      return permissionsApi.updateRole(
        id,
        isSystem ? { permissions } : { name, description: description || null, permissions }
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['permissions'] })
      queryClient.invalidateQueries({ queryKey: ['access'] })
      toast.success(isEdit ? 'Role updated' : 'Role created')
      resetDirty()
      leave()
    },
    onError: (err: unknown) => {
      if (isAxiosError(err) && err.response?.status === 409) {
        setNameError(t('permRoleNameTaken'))
        document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        toast.error('A role with this name already exists.')
      } else {
        toast.error('Failed to save role. Please try again.')
      }
    },
  })

  const remove = useMutation({
    mutationFn: () => permissionsApi.deleteRole(id ?? ''),
    onSuccess: () => {
      toast.success('Role deleted')
      resetDirty()
      leave()
    },
    onError: () => toast.error('Failed to delete role. Please try again.'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['permissions'] }),
  })

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isSuper) return leave()
    if (!isSystem && !name.trim()) {
      setNameError(t('required'))
      document.getElementById('details')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    save.mutate()
  }

  if (isEdit && isError) {
    return (
      <div className="p-4 md:p-8">
        <EmptyState icon={ShieldCheck} title={t('permRoleNotFound')} />
        <div className="text-center">
          <Link to={LIST_PATH} className="text-sm font-extrabold text-ink-peach">
            {t('permissions')}
          </Link>
        </div>
      </div>
    )
  }

  const title = isEdit ? (role ? roleName(t, role) : '...') : t('permNewRole')
  const staffCount = role?.staff_count ?? 0

  return (
    <>
      <EntryPage
        title={isEdit ? t('permRoleEditTitle') : t('permNewRole')}
        crumbs={[{ label: t('permissions'), to: LIST_PATH }, { label: title }]}
        onBack={requestClose}
        dirty={isDirty}
        saving={save.isPending}
        submitLabel={isSuper ? t('permDone') : isEdit ? t('entrySaveChanges') : t('permCreateRole')}
        onSubmit={handleSubmit}
        loading={isEdit && isLoading}
        sections={[
          { id: 'details', label: t('permDetails'), issues: nameError ? 1 : 0 },
          { id: 'access', label: t('permRoleAccess') },
        ]}
        aside={
          isEdit && role ? (
            <>
              <RecordCard
                createdAt={role.created_at}
                modifiedAt={role.modified_at}
                rows={[
                  {
                    label: t('status'),
                    value: (
                      <StatusChip tone={isSystem ? 'lavender' : 'sky'}>
                        {isSystem ? t('permBuiltIn') : t('permCustom')}
                      </StatusChip>
                    ),
                  },
                  { label: t('permColStaff'), value: staffCount },
                ]}
              />
              {!isSystem && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowDelete(true)}
                    disabled={remove.isPending || staffCount > 0}
                    className="w-full h-10 rounded-full border-2 border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-sm font-extrabold hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:pointer-events-none"
                  >
                    <Trash2 size={16} />
                    {t('permDeleteRole')}
                  </button>
                  {staffCount > 0 && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 px-1">
                      {t('permRoleInUse', { n: staffCount })}
                    </p>
                  )}
                </div>
              )}
            </>
          ) : undefined
        }
      >
        <FormSection
          id="details"
          title={t('permDetails')}
          description={
            isSuper ? t('permSuperadminLocked') : isSystem ? t('permBuiltInLocked') : undefined
          }
        >
          {isSystem && role ? (
            <div className="sm:col-span-2 flex items-start gap-3 rounded-2xl bg-wash-lavender p-4">
              <Lock size={16} className="mt-0.5 shrink-0 text-ink-lavender" />
              <div className="min-w-0">
                <p className="font-extrabold text-ink-lavender">{roleName(t, role)}</p>
                <p className="text-sm text-ink-lavender">{roleDescription(t, role)}</p>
              </div>
            </div>
          ) : (
            <>
              <FormField
                wide
                label={t('permRoleName')}
                htmlFor="role_name"
                required
                error={nameError}
              >
                <input
                  id="role_name"
                  type="text"
                  value={name}
                  maxLength={60}
                  onChange={(e) => {
                    setName(e.target.value)
                    setNameError(undefined)
                    markDirty()
                  }}
                  placeholder={t('permRoleNamePlaceholder')}
                  autoComplete="off"
                  className={inputClass(!!nameError)}
                />
              </FormField>
              <FormField wide label={t('permRoleDescription')} htmlFor="role_description">
                <textarea
                  id="role_description"
                  value={description}
                  maxLength={300}
                  rows={2}
                  onChange={(e) => {
                    setDescription(e.target.value)
                    markDirty()
                  }}
                  className={`${inputClass()} h-auto py-2.5 resize-none`}
                />
              </FormField>
            </>
          )}
        </FormSection>

        <FormSection
          id="access"
          title={t('permRoleAccess')}
          description={isSuper ? t('permSuperadminLocked') : t('permRoleAccessHint')}
        >
          <PermissionGrid
            value={grid}
            readOnly={isSuper}
            onChange={(next) => {
              setGrid(next)
              markDirty()
            }}
          />
        </FormSection>
      </EntryPage>

      <DiscardDialog show={showConfirm} onConfirm={confirmDiscard} onCancel={cancelDiscard} />
      <DeleteDialog
        show={showDelete}
        itemName={role?.name}
        onConfirm={() => {
          setShowDelete(false)
          remove.mutate()
        }}
        onCancel={() => setShowDelete(false)}
      />
    </>
  )
}
