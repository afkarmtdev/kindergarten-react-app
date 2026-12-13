import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertCircle, Check, Loader, Lock } from 'lucide-react'
import { AdminBearIcon } from '@/components/admin/AdminBearIcon'
import { inputClass, primaryButton, secondaryButton } from '@/components/ui/styles'
import { AUTH_LINK_HASH, supabase } from '@/lib/supabaseClient'
import { parseAuthLink } from '@/lib/authLink'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useT } from '@/hooks/useT'

const MIN_LENGTH = 8
const link = parseAuthLink(AUTH_LINK_HASH)

/** The link's own session. Set from its tokens every time, never from whatever is stored. */
async function linkSession() {
  if (!link.ok) return null
  const { data, error } = await supabase.auth.setSession({
    access_token: link.access_token,
    refresh_token: link.refresh_token,
  })
  return error ? null : data.session
}

/**
 * /admin/set-password: where an invite or "new sign-in link" from the Permissions page lands.
 * The new staff member picks a password, then signs in normally.
 */
export function SetPasswordPage() {
  usePageTitle('Set Password')
  const t = useT()
  const navigate = useNavigate()
  const [state, setState] = useState<'checking' | 'ready' | 'expired'>(
    link.ok ? 'checking' : 'expired'
  )
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!link.ok) return
    let live = true
    linkSession().then((session) => {
      if (!live) return
      if (session?.user.email) {
        setEmail(session.user.email)
        setState('ready')
      } else {
        setState('expired')
      }
    })
    return () => {
      live = false
    }
  }, [])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (password.length < MIN_LENGTH) return setError(t('setPasswordMin'))
    if (password !== confirm) return setError(t('setPasswordMismatch'))
    setError('')
    setSaving(true)
    try {
      const session = await linkSession()
      if (!session) {
        setState('expired')
        return
      }
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        toast.error('Failed to save password. Please try again.')
        return
      }
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
      toast.success('Password saved. Sign in with it now.')
      navigate('/admin/login', { replace: true })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-10 border-2 border-gray-200 dark:border-gray-800">
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-kinder-orange rounded-3xl flex items-center justify-center mx-auto mb-4">
            <AdminBearIcon size={40} eyeState={state === 'expired' ? 'half' : 'open'} />
          </div>
          <h1 className="text-2xl font-fun font-bold text-gray-900 dark:text-gray-100">
            {state === 'expired' ? t('setPasswordExpiredTitle') : t('setPasswordTitle')}
          </h1>
          {state === 'ready' && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('setPasswordIntro', { email })}
            </p>
          )}
        </div>

        {state === 'checking' && (
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-gray-500 dark:text-gray-400">
            <Loader size={16} className="animate-spin text-kinder-orange" />
            {t('setPasswordChecking')}
          </p>
        )}

        {state === 'expired' && (
          <div className="space-y-5 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {t('setPasswordExpiredBody')}
            </p>
            <Link to="/admin/login" className={`${secondaryButton} w-full`}>
              {t('setPasswordGoLogin')}
            </Link>
          </div>
        )}

        {state === 'ready' && (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <p
                role="alert"
                className="flex items-center gap-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-4 py-3 rounded-xl text-sm font-semibold"
              >
                <AlertCircle size={16} className="shrink-0" />
                {error}
              </p>
            )}
            <label className="block">
              <span className="block text-xs font-extrabold text-gray-600 dark:text-gray-300 mb-1.5">
                {t('setPasswordNew')}
              </span>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500"
                />
                <input
                  type="password"
                  value={password}
                  autoComplete="new-password"
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass()} pl-10`}
                />
              </div>
              <span className="block mt-1.5 text-xs text-gray-500 dark:text-gray-400">
                {t('setPasswordMin')}
              </span>
            </label>
            <label className="block">
              <span className="block text-xs font-extrabold text-gray-600 dark:text-gray-300 mb-1.5">
                {t('setPasswordConfirm')}
              </span>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500"
                />
                <input
                  type="password"
                  value={confirm}
                  autoComplete="new-password"
                  onChange={(e) => setConfirm(e.target.value)}
                  className={`${inputClass()} pl-10`}
                />
              </div>
            </label>
            <button type="submit" disabled={saving} className={`${primaryButton} w-full`}>
              {saving ? <Loader size={16} className="animate-spin" /> : <Check size={16} />}
              {t('setPasswordSave')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
