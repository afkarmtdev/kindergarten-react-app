import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Copy, MessageCircle } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { useSchoolInfo } from '@/hooks/useSchoolInfo'
import { primaryButton, secondaryButton } from '@/components/ui/styles'

interface SignInLinkCardProps {
  title: string
  link: string
  /** Who the link is for, named in the hint */
  name: string
}

/**
 * A one-time set-password link to hand over by WhatsApp or email. The API returns it instead
 * of emailing it, because Supabase's built-in mailer only reaches the project's own team.
 */
export function SignInLinkCard({ title, link, name }: SignInLinkCardProps) {
  const t = useT()
  const { schoolName } = useSchoolInfo()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      toast.success('Link copied')
    } catch {
      toast.error('Could not copy. Select the link and copy it instead.')
    }
  }

  const whatsapp = `https://wa.me/?text=${encodeURIComponent(
    t('permWhatsAppText', { app: schoolName, link })
  )}`

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-5 space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-8 h-8 rounded-xl bg-wash-mint text-ink-mint flex items-center justify-center shrink-0">
          <Check size={16} />
        </span>
        <p className="font-fun font-bold text-lg text-gray-900 dark:text-white">{title}</p>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400">{t('permLinkHint', { name })}</p>
      <input
        readOnly
        value={link}
        onFocus={(e) => e.target.select()}
        aria-label={title}
        className="w-full h-10 px-3 rounded-xl border-2 border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-700 dark:text-gray-300"
      />
      <div className="flex flex-col sm:flex-row gap-2">
        <button type="button" onClick={copy} className={`${primaryButton} flex-1`}>
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? t('permCopied') : t('permCopyLink')}
        </button>
        <a href={whatsapp} target="_blank" rel="noreferrer" className={`${secondaryButton} flex-1`}>
          <MessageCircle size={16} />
          {t('permShareWhatsApp')}
        </a>
      </div>
    </div>
  )
}
