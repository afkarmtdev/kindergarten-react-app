import { Fragment, useEffect, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Loader } from 'lucide-react'
import { useT } from '@/hooks/useT'
import { Bone } from '@/components/ui/Skeletons'
import { primaryButton, secondaryButton } from '@/components/ui/styles'
import { SectionNav, type NavSection } from './SectionNav'

export interface Crumb {
  label: string
  to?: string
}

interface EntryPageProps {
  title: string
  crumbs: Crumb[]
  /** Back arrow and Cancel. Pass the discard guard's requestClose */
  onBack: () => void
  dirty: boolean
  saving: boolean
  submitLabel: string
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  /** Optional middle button, e.g. Save and add another */
  secondaryAction?: { label: string; onClick: () => void }
  /** Phones show secondaryAction in place of Cancel, e.g. Back on a step-by-step form */
  phoneSecondary?: boolean
  /** Trailing icon in place of the leading check, e.g. an arrow for Next */
  submitIcon?: ReactNode
  /** The "On this page" list; empty hides it */
  sections: NavSection[]
  /** Side panel content under the section list: record card, delete button */
  aside?: ReactNode
  /** Record still loading: show placeholder sections */
  loading?: boolean
  children: ReactNode
}

/** Full-page add/edit form shell shared by every admin module */
export function EntryPage({
  title,
  crumbs,
  onBack,
  dirty,
  saving,
  submitLabel,
  onSubmit,
  secondaryAction,
  phoneSecondary = false,
  submitIcon,
  sections,
  aside,
  loading = false,
  children,
}: EntryPageProps) {
  const t = useT()

  // Closing the tab or reloading with unsaved changes asks first
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const submitContent = saving ? (
    <>
      <Loader size={16} className="animate-spin" />
      {t('saving2')}
    </>
  ) : submitIcon ? (
    <>
      {submitLabel}
      {submitIcon}
    </>
  ) : (
    <>
      <Check size={16} />
      {submitLabel}
    </>
  )
  const phoneBack = phoneSecondary ? secondaryAction : undefined

  return (
    <form onSubmit={onSubmit} noValidate className="min-h-full flex flex-col">
      <div className="sticky top-0 z-20 bg-gray-50/90 dark:bg-gray-950/90 backdrop-blur border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-4 flex items-center gap-3 md:gap-4">
          <button
            type="button"
            onClick={onBack}
            aria-label={t('entryBack')}
            title={t('entryBack')}
            className="w-10 h-10 shrink-0 rounded-xl border-2 border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 transition-colors"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="min-w-0 flex-1">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-bold text-gray-400 dark:text-gray-500 min-w-0"
            >
              {crumbs.map((c, i) => (
                <Fragment key={`${c.label}-${i}`}>
                  {i > 0 && <ChevronRight size={12} className="shrink-0" />}
                  {c.to ? (
                    <Link
                      to={c.to}
                      className="hover:text-gray-700 dark:hover:text-gray-200 transition-colors shrink-0"
                    >
                      {c.label}
                    </Link>
                  ) : (
                    <span className="text-gray-600 dark:text-gray-300 truncate">{c.label}</span>
                  )}
                </Fragment>
              ))}
            </nav>
            <h1 className="font-fun font-bold text-xl md:text-2xl text-gray-900 dark:text-white truncate">
              {title}
            </h1>
          </div>
          {dirty && (
            <span className="hidden lg:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-wash-butter text-ink-butter text-xs font-extrabold whitespace-nowrap">
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {t('entryUnsaved')}
            </span>
          )}
          <div className="hidden md:flex items-center gap-2">
            <button type="button" onClick={onBack} className={secondaryButton}>
              {t('cancel')}
            </button>
            {secondaryAction && (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                disabled={saving || loading}
                className={secondaryButton}
              >
                {secondaryAction.label}
              </button>
            )}
            <button type="submit" disabled={saving || loading} className={primaryButton}>
              {submitContent}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl w-full mx-auto px-4 md:px-8 py-6 md:py-8 grid xl:grid-cols-[minmax(0,1fr)_260px] gap-6 items-start flex-1">
        <div className="space-y-5 min-w-0">
          {loading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-gray-900 rounded-2xl border-2 border-gray-200 dark:border-gray-800 p-6 grid md:grid-cols-[220px_minmax(0,1fr)] gap-8"
                >
                  <div className="space-y-2">
                    <Bone className="h-5 w-32" />
                    <Bone className="h-3 w-40" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Bone className="h-10 sm:col-span-2" />
                    <Bone className="h-10" />
                    <Bone className="h-10" />
                  </div>
                </div>
              ))
            : children}
          <p className="text-xs text-gray-400 dark:text-gray-500 px-1">
            <span className="text-kinder-orange">*</span> {t('entryRequired')}
          </p>
          {aside && <div className="xl:hidden space-y-4">{aside}</div>}
        </div>
        <aside className="hidden xl:block space-y-4 sticky top-28">
          {!loading && sections.length > 0 && <SectionNav sections={sections} />}
          {aside}
        </aside>
      </div>

      <div className="md:hidden sticky bottom-0 z-20 bg-white dark:bg-gray-900 border-t-2 border-gray-200 dark:border-gray-800 p-3 flex gap-2">
        <button
          type="button"
          onClick={phoneBack ? phoneBack.onClick : onBack}
          disabled={phoneBack ? saving : false}
          className={`${secondaryButton} flex-1`}
        >
          {phoneBack ? phoneBack.label : t('cancel')}
        </button>
        <button type="submit" disabled={saving || loading} className={`${primaryButton} flex-1`}>
          {submitContent}
        </button>
      </div>
    </form>
  )
}
