import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Check, Copy, KeyRound, Monitor, Smartphone, Trash2 } from 'lucide-react'
import { parentsApi } from '@/lib/api'
import { useT } from '@/hooks/useT'
import { eyebrow, rowDeleteButton, secondaryButton } from '@/components/ui/styles'
import { StatusChip } from '@/components/ui/data-table/StatusChip'
import { Bone } from '@/components/ui/Skeletons'

interface ParentPortalSectionProps {
  parentId: string
  accessCode: string | null
  /** Opens the access code and PIN dialog */
  onManage: () => void
}

/** Portal access of a saved parent: code, the manage button and the devices signed in */
export function ParentPortalSection({ parentId, accessCode, onManage }: ParentPortalSectionProps) {
  const t = useT()
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState(false)

  const sessions = useQuery({
    queryKey: ['parent-sessions', parentId],
    queryFn: () => parentsApi.getSessions(parentId),
  })

  const revoke = useMutation({
    mutationFn: (sessionId: string) => parentsApi.revokeSession(parentId, sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent-sessions', parentId] })
      toast.success('Session revoked')
    },
    onError: () => toast.error('Failed to revoke session. Please try again.'),
  })

  const copy = (code: string) => {
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      toast.success('Access code copied')
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const timeLeft = (expiresAt: string) => {
    const diff = new Date(expiresAt).getTime() - Date.now()
    if (diff <= 0) return t('expired')
    const days = Math.floor(diff / 86_400_000)
    const hours = Math.floor((diff % 86_400_000) / 3_600_000)
    if (days > 0) return `${t('expiresIn')} ${days}d ${hours}h`
    if (hours > 0) return `${t('expiresIn')} ${hours}h`
    return t('expiresSoon')
  }

  const devices = sessions.data?.data ?? []

  return (
    <div className="sm:col-span-2 space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-gray-200 dark:border-gray-800 px-3.5 py-3">
        <StatusChip tone={accessCode ? 'mint' : 'gray'}>
          {t(accessCode ? 'portalIssued' : 'portalNone')}
        </StatusChip>
        {accessCode && (
          <button
            type="button"
            onClick={() => copy(accessCode)}
            title={t('copyAccessCode')}
            className="inline-flex items-center gap-2 font-mono text-sm font-bold tracking-wider text-gray-900 dark:text-white hover:text-ink-peach transition-colors"
          >
            {accessCode}
            {copied ? (
              <Check size={14} className="text-ink-mint" />
            ) : (
              <Copy size={14} className="text-gray-400 dark:text-gray-500" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onManage}
          className={`${secondaryButton} h-9 w-full sm:w-auto sm:ml-auto`}
        >
          <KeyRound size={16} />
          {t('managePortalAccess')}
        </button>
      </div>

      <div>
        <p className={`${eyebrow} pb-2`}>{t('activeSessions')}</p>
        {sessions.isLoading ? (
          <Bone className="h-12 rounded-xl" />
        ) : devices.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('noActiveSessions')}</p>
        ) : (
          <ul className="rounded-xl border-2 border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
            {devices.map((session) => {
              const Icon = /Android|iOS|iPhone|iPad/i.test(session.device_label)
                ? Smartphone
                : Monitor
              return (
                <li key={session.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <span className="w-9 h-9 shrink-0 rounded-xl bg-wash-sky text-ink-sky flex items-center justify-center">
                    <Icon size={16} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">
                      {session.device_label}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {timeLeft(session.expires_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => revoke.mutate(session.id)}
                    disabled={revoke.isPending}
                    title={t('removeDevice')}
                    aria-label={`${t('removeDevice')}: ${session.device_label}`}
                    className={`${rowDeleteButton} disabled:opacity-50`}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
