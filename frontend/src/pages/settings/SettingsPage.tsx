import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useT } from '@/hooks/useT'
import { useCan } from '@/hooks/useAccess'
import type { TranslationKey } from '@/lib/translations'
import { SchoolInfoSection } from './components/SchoolInfoSection'
import { DocumentNumberingSection } from './components/DocumentNumberingSection'
import { AppearanceSection } from './components/AppearanceSection'
import { WebsiteHeroSection } from './components/WebsiteHeroSection'
import { WebsiteStorySection } from './components/WebsiteStorySection'
import { WebsiteStatsSection } from './components/WebsiteStatsSection'
import { WebsiteProgrammesSection } from './components/WebsiteProgrammesSection'
import { WebsiteTeamSection } from './components/WebsiteTeamSection'
import { WebsiteRegistrationSection } from './components/WebsiteRegistrationSection'
import { SettingsReadOnly } from './components/SettingsReadOnly'

type NavSection = {
  labelKey: TranslationKey
  /** School settings need the settings grant; Appearance is each person's own and always shows */
  school: boolean
  items: { key: string; labelKey: TranslationKey }[]
}

const NAV_SECTIONS: NavSection[] = [
  {
    labelKey: 'settingsSchoolInfo',
    school: true,
    items: [{ key: 'school-info', labelKey: 'settingsNavSchoolInfo' }],
  },
  {
    labelKey: 'settingsWebsite',
    school: true,
    items: [
      { key: 'website-hero', labelKey: 'settingsNavHero' },
      { key: 'website-story', labelKey: 'settingsNavStory' },
      { key: 'website-programmes', labelKey: 'settingsNavProgrammes' },
      { key: 'website-team', labelKey: 'settingsNavTeam' },
      { key: 'website-stats', labelKey: 'settingsNavStats' },
      { key: 'website-registration', labelKey: 'settingsNavRegistration' },
    ],
  },
  {
    labelKey: 'settingsDocumentNumbering',
    school: true,
    items: [{ key: 'receipt', labelKey: 'settingsNavReceipt' }],
  },
  {
    labelKey: 'settingsAppearance',
    school: false,
    items: [{ key: 'theme', labelKey: 'settingsNavTheme' }],
  },
]

function renderContent(key: string) {
  if (key === 'school-info') return <SchoolInfoSection />
  if (key === 'website-hero') return <WebsiteHeroSection />
  if (key === 'website-story') return <WebsiteStorySection />
  if (key === 'website-stats') return <WebsiteStatsSection />
  if (key === 'website-programmes') return <WebsiteProgrammesSection />
  if (key === 'website-team') return <WebsiteTeamSection />
  if (key === 'website-registration') return <WebsiteRegistrationSection />
  if (key === 'receipt') return <DocumentNumberingSection documentType="receipt" />
  if (key === 'theme') return <AppearanceSection />
  return null
}

export function SettingsPage() {
  usePageTitle('Settings')
  const t = useT()
  const [activeKey, setActiveKey] = useState<string>('school-info')
  const [mobileSection, setMobileSection] = useState<string | null>(null)
  const can = useCan('settings')

  const sections = NAV_SECTIONS.filter((s) => can.view || !s.school)
  const allowed = (key: string) => sections.some((s) => s.items.some((i) => i.key === key))
  // A role without settings view (or before access loads) lands on Appearance
  const currentKey = allowed(activeKey) ? activeKey : 'theme'

  const renderSection = (key: string) => {
    if (!allowed(key)) return null
    if (key === 'theme') return renderContent(key)
    return <SettingsReadOnly readOnly={!can.edit}>{renderContent(key)}</SettingsReadOnly>
  }

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      <h1 className="text-2xl md:text-3xl font-fun font-bold text-gray-900 dark:text-gray-100 mb-8">
        {t('settingsPage')}
      </h1>

      {/* Mobile: drill-down hub */}
      <div className="lg:hidden">
        {mobileSection === null ? (
          <div className="rounded-3xl border-2 border-gray-200 dark:border-gray-800 overflow-hidden shadow-sm">
            {sections.map((section, sectionIdx) => (
              <div
                key={section.labelKey}
                className={sectionIdx > 0 ? 'border-t border-gray-200 dark:border-gray-800' : ''}
              >
                <div className="px-4 pt-3 pb-2 bg-gray-50 dark:bg-gray-800/50">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500">
                    {t(section.labelKey)}
                  </p>
                </div>
                {section.items.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setMobileSection(item.key)}
                    className="w-full flex items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors border-t border-gray-200 dark:border-gray-800"
                  >
                    {t(item.labelKey)}
                    <ChevronRight className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div>
            <button
              type="button"
              onClick={() => setMobileSection(null)}
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-500 dark:text-gray-400 hover:text-kinder-orange dark:hover:text-kinder-orange transition-colors mb-4"
            >
              <ChevronLeft className="w-4 h-4" />
              {t('settingsPage')}
            </button>
            {renderSection(mobileSection)}
          </div>
        )}
      </div>

      {/* Desktop: sidebar + panel */}
      <div className="hidden lg:flex gap-6">
        <nav className="w-52 flex-shrink-0">
          <div className="flex flex-col gap-4">
            {sections.map((section) => (
              <div key={section.labelKey}>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 px-3 mb-1">
                  {t(section.labelKey)}
                </p>
                <div className="flex flex-col gap-1">
                  {section.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveKey(item.key)}
                      className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                        currentKey === item.key
                          ? 'bg-kinder-orange text-white shadow-sm'
                          : 'text-gray-600 dark:text-gray-400 hover:bg-orange-50 dark:hover:bg-orange-950/20 hover:text-kinder-orange'
                      }`}
                    >
                      {t(item.labelKey)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </nav>

        <div className="flex-1 min-w-0">{renderSection(currentKey)}</div>
      </div>
    </div>
  )
}
