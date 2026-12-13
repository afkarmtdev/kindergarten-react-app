import { ChevronDown, Loader, UserCheck, UserPlus } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { inputClass } from '@/components/ui/styles'
import { FormSection } from '@/components/ui/entry/FormSection'
import { FormField } from '@/components/ui/entry/FormField'
import { RELATIONSHIPS, RELATIONSHIP_LABEL } from '@/pages/parents/relationship'
import type { EnrolParentMatch } from '@/types'
import type { EnrolStepProps } from '../enrolForm'

interface ParentStepProps extends EnrolStepProps {
  /** The parent on file with this email; null when the email is new */
  match: EnrolParentMatch | null
  /** The email has been looked up (so no match means a new parent) */
  checked: boolean
  checking: boolean
  /** Look the email up; called when the field loses focus */
  onCheckEmail: (email: string) => void
}

export function ParentStep({
  form,
  errors,
  set,
  match,
  checked,
  checking,
  onCheckEmail,
}: ParentStepProps) {
  const t = useT()
  const err = (key: keyof typeof errors) => (errors[key] ? t(errors[key]) : undefined)

  return (
    <FormSection id="enrol-step" title={t('enrolStepParent')} description={t('enrolParentHelp')}>
      <FormField
        wide
        label={t('parentEmail')}
        htmlFor="parent_email"
        required
        error={err('parent_email')}
      >
        <div className="relative">
          <input
            id="parent_email"
            type="email"
            value={form.parent_email}
            onChange={(e) => set('parent_email', e.target.value)}
            onBlur={(e) => onCheckEmail(e.target.value)}
            placeholder="parent@email.com"
            autoComplete="off"
            className={`${inputClass(!!errors.parent_email)} pr-10`}
          />
          {checking && (
            <Loader
              size={16}
              aria-label={t('enrolCheckingEmail')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-gray-400 dark:text-gray-500"
            />
          )}
        </div>
      </FormField>

      {match ? (
        <div className="sm:col-span-2 flex gap-3 rounded-2xl bg-wash-mint p-4">
          <span className="w-9 h-9 shrink-0 rounded-xl bg-white/70 dark:bg-gray-900/40 inline-flex items-center justify-center text-ink-mint">
            <UserCheck size={18} />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-extrabold text-ink-mint">
              {t('enrolParentFound', { name: match.full_name })}
            </p>
            <p className="font-bold text-gray-700 dark:text-gray-200 mt-0.5">
              {match.children.length > 0
                ? t('enrolParentOf', { names: match.children.join(', ') })
                : t('enrolParentNoChildren')}
            </p>
            <p className="text-xs text-gray-600 dark:text-gray-300 mt-1.5 leading-relaxed">
              {t('enrolParentFoundHelp')}
            </p>
          </div>
        </div>
      ) : (
        checked &&
        !checking && (
          <p className="sm:col-span-2 -mt-2 flex items-center gap-2 text-xs font-bold text-gray-500 dark:text-gray-400">
            <UserPlus size={14} className="shrink-0" />
            {t('enrolParentNew')}
          </p>
        )
      )}

      <FormField label={t('parentName')} htmlFor="parent_name" required error={err('parent_name')}>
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
        error={err('parent_phone')}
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
      <FormField label={t('relationship')} htmlFor="relationship">
        <div className="relative">
          <select
            id="relationship"
            value={form.relationship}
            onChange={(e) => {
              const next = RELATIONSHIPS.find((r) => r === e.target.value)
              if (next) set('relationship', next)
            }}
            className={`${inputClass()} appearance-none pr-10 cursor-pointer`}
          >
            {RELATIONSHIPS.map((r) => (
              <option key={r} value={r}>
                {t(RELATIONSHIP_LABEL[r])}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400 dark:text-gray-500"
          />
        </div>
      </FormField>
    </FormSection>
  )
}
